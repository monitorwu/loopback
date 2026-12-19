"""Native snapshot retention and individually confirmed history removal."""
from contextlib import contextmanager
from datetime import datetime
from pathlib import Path
import hashlib
import json
import os
import re
import stat
import time

DAY = 86400
RUN = re.compile(r"\d{4}-\d\d-\d\d_\d\d-\d\d-\d\d_[0-9a-f]{6}")
GOOD = {"complete", "complete_with_warnings"}

def require(condition):
    if not condition:
        raise ValueError("unsafe_snapshot")

def safe(path):
    info = path.lstat()
    require(not stat.S_ISLNK(info.st_mode) and not (getattr(info, "st_file_attributes", 0) & 1024))
    require(stat.S_ISDIR(info.st_mode) or (stat.S_ISREG(info.st_mode) and info.st_nlink == 1))
    return info

def document(path):
    info = safe(path)
    require(info.st_size <= 8*1024*1024)
    result = json.loads(path.read_text(encoding="utf-8-sig"))
    require(isinstance(result, dict))
    return result

def hash_json(value):
    return hashlib.sha256(json.dumps(value, sort_keys=True, separators=(",", ":")).encode()).hexdigest()

def tree(folder):
    """Only traverse ordinary directories. Fingerprint names, identities, size and write times."""
    safe(folder)
    total, files, manifest = 0, [], []
    def visit(base, depth):
        nonlocal total
        require(depth < 16)
        for path in sorted(base.iterdir()):
            info = safe(path)
            require(len(manifest) < 200000)
            manifest.append((path.relative_to(folder).as_posix(), info.st_ino, info.st_size, info.st_mtime_ns))
            if stat.S_ISDIR(info.st_mode):
                visit(path, depth+1)
            else:
                total += info.st_size
            files.append((path, info))
    visit(folder, 0)
    return total, hash_json(manifest), files

def verify_root(root, folder):
    require(root.is_absolute() and root.name == "capture-output" and root.resolve(strict=True) == root)
    require(folder.parent.parent == root and RUN.fullmatch(folder.name) and folder.parent.name == folder.name[:10])
    for p in (root, folder.parent, folder):
        require(stat.S_ISDIR(safe(p).st_mode))
    require(folder.resolve(strict=True) == folder)

def inspect(root, folder, matches):
    verify_root(root, folder)
    size, digest, _ = tree(folder)
    result = dict(id=folder.name, bytes=size, digest=digest, at=0, valid=False)
    try:
        run = document(folder/"run_report.json")
        cap = document(folder/"capture_report.json")
        summary = document(folder/"export"/"export_summary.json")
        require(run["run_id"] == folder.name and Path(run["output_dir"]) == folder)
        require(run["status"] in GOOD and summary["status"] in GOOD)
        require(cap["status"] == "verified" and cap["keys_persisted"] is False)
        require(cap["verified_databases"] == cap["total_databases"] > 0)
        require(summary["databases_verified"] == summary["decrypted_hashes_verified"] == cap["verified_databases"])
        require(not summary.get("selection") and not summary.get("filtered_out_rows"))
        require(summary["messages"] == summary["source_total_rows"] > 0 and matches(summary["account_id"]))
        require(summary["jsonl_bytes"] == safe(folder/"export"/"messages.jsonl.gz").st_size > 0)
        require({p.name for p in folder.iterdir()} == {"run_report.json","capture_report.json","encrypted_snapshot","decrypted","export"})
        end = datetime.fromisoformat(run["completed_at"])
        require(end.tzinfo and end.timestamp() <= time.time()+60)
        result.update(at=int(end.timestamp()),valid=True,messages=summary["messages"],
                      digest=hash_json([digest,run,cap,summary]))
    except (KeyError,ValueError,TypeError,OSError):
        pass
    return result

def inventory(root, matches):
    require(root.resolve(strict=True) == root)
    safe(root)
    rows, skipped = [], 0
    for date in root.iterdir():
        if not re.fullmatch(r"\d{4}-\d\d-\d\d", date.name):
            continue
        try:
            safe(date)
            folders = list(date.iterdir())
        except (OSError,ValueError):
            skipped += 1
            continue
        for folder in folders:
            try:
                rows.append(inspect(root, folder, matches))
            except (OSError,ValueError):
                skipped += 1
    return sorted(rows,key=lambda r:(r["at"],r["id"]),reverse=True), skipped

def pointer_ids(value):
    if isinstance(value,dict):
        for k,v in value.items():
            if k=="run_id" and isinstance(v,str):
                yield v
            yield from pointer_ids(v)
    elif isinstance(value,list):
        for entry in value:
            yield from pointer_ids(entry)
    elif isinstance(value,str):
        yield from RUN.findall(value)

def plan(rows, owned, protected, now, days, minimum, ready):
    reserve = {x["id"] for x in [r for r in rows if r["valid"]][:minimum]}
    for row in rows:
        key = row["id"]
        if not row["valid"]:
            reason="invalid"
        elif key in protected:
            reason="active"
        elif key not in owned:
            reason="other"
        elif owned[key] != row["digest"]:
            reason="changed"
        elif key in reserve:
            reason="reserve"
        elif row["at"] >= now-days*DAY:
            reason="recent"
        elif not ready:
            reason="blocked"
        else:
            reason="eligible"
        row["reason"] = reason
    return [r for r in rows if r["reason"]=="eligible"]

def check_in_use(entries):
    if os.name!="nt":
        return
    import ctypes
    from ctypes import wintypes
    kernel=ctypes.WinDLL("kernel32",use_last_error=True)
    create=kernel.CreateFileW
    create.argtypes=[wintypes.LPCWSTR,wintypes.DWORD,wintypes.DWORD,ctypes.c_void_p,
                     wintypes.DWORD,wintypes.DWORD,wintypes.HANDLE]
    create.restype=wintypes.HANDLE
    kernel.CloseHandle.argtypes=[wintypes.HANDLE]
    for path,info in entries:
        if not stat.S_ISREG(info.st_mode):
            continue
        # OPEN_EXISTING, read + delete access, no sharing. No writes or deletion on close.
        handle=create(str(path),0x80010000,0,None,3,0x00200000,None)
        if handle in (None,wintypes.HANDLE(-1).value):
            raise OSError("snapshot_in_use")
        kernel.CloseHandle(handle)

def remove_run(root, row, matches):
    # Never consume a file path supplied by the browser. Recheck the full tree immediately before removal.
    require(row["reason"]=="eligible" and RUN.fullmatch(row["id"]))
    folder=root/row["id"][:10]/row["id"]
    verify_root(root,folder)
    size,digest,entries=tree(folder)
    current=inspect(root,folder,matches)
    require(current["valid"] and current["digest"]==row["digest"] and size==row["bytes"])
    check_in_use(entries)
    require(digest==tree(folder)[1])
    for path,old in entries:
        require(path.resolve(strict=True)==path and path.is_relative_to(folder))
        info=safe(path)
        require(os.path.samestat(info,old))
        if stat.S_ISDIR(info.st_mode):
            path.rmdir()
        else:
            require((info.st_size,info.st_mtime_ns)==(old.st_size,old.st_mtime_ns))
            path.unlink()
    folder.rmdir()

@contextmanager
def output_lock(root):
    import msvcrt
    path=root/".daily-export.lock"
    safe(path)
    with path.open("r+b") as lock:
        msvcrt.locking(lock.fileno(),msvcrt.LK_NBLCK,1)
        try:
            yield
        finally:
            lock.seek(0)
            msvcrt.locking(lock.fileno(),msvcrt.LK_UNLCK,1)

def save_ledger(path, data):
    path.parent.mkdir(parents=True,exist_ok=True,mode=0o700)
    tmp=path.with_name("retention-"+os.urandom(8).hex()+".tmp")
    with tmp.open("x",encoding="utf8") as f:
        json.dump(data,f,separators=(",",":"))
    os.replace(tmp,path)

def active_sources(store, root):
    pointer=document(root/"latest.json")
    config=store.read_source_config() or {}
    protected=set(pointer_ids(pointer))
    protected.update(pointer_ids(config))
    protected.update(pointer_ids(store.meta("prepared_source_v2") or ""))
    active=store.db.execute("SELECT source_path FROM private_sources ORDER BY id DESC LIMIT 1").fetchone()
    if active:
        protected.update(pointer_ids(active[0]))
    # The streaming reader can choose a different export by modification time.
    streams=[p for p in root.glob("*/*/export/messages.jsonl.gz") if p.resolve()==p]
    if streams:
        newest=max(streams, key=lambda p:p.stat().st_mtime_ns)
        protected.add(newest.parents[1].name)
    return pointer,config,protected

def manage(store, api, opts):
    root=store.directory/"capture-output"
    ledger=Path(opts["ledger"])/"retention.json"
    if not root.exists():
        return dict(rows=[],total=0,count=0,eligible=0,bytes=0,logs=[],skipped=0,ready=False)
    require(root.resolve(strict=True)==root)
    safe(root)
    quota=opts["retention"]
    days,minimum=quota["days"],quota["minimum"]
    require(type(days) is int and 1<=days<=90 and type(minimum) is int and 2<=minimum<=10)
    account=store.meta("account")
    require(account and account==opts.get("account"))
    matches=lambda raw: isinstance(raw,str) and store.opaque("account",raw)==account
    action=opts["storageAction"]
    require(action in ("preview","register","clean","removeSnapshot"))
    single=action=="removeSnapshot"
    now=int(time.time())
    with api.exclusive_refresh(store.directory):
        data=document(ledger) if ledger.exists() else {"owned":{},"logs":[]}
        owned=data["owned"]
        logs=[x for x in data["logs"] if now-x["at"]<30*DAY]
        rows,skipped=inventory(root,matches)
        pointer,config,protected=active_sources(store,root)
        latest=next((r for r in rows if r["valid"]),None)
        last=document(store.directory/"last-refresh.json")
        if action=="register":
            # Issued only for a freshly captured, successfully consumed snapshot, never an old fallback.
            if not latest or opts.get("captured")!=latest["id"] or pointer.get("run_id")!=latest["id"] or now-latest["at"]>3600:
                raise ValueError("capture_changed")
            owned[latest["id"]]=latest["digest"]
            data["validated"]=latest["digest"]
            save_ledger(ledger,data)
        can_select=bool(os.name=="nt" and not skipped and config.get("mode")=="native" and latest
                   and latest["id"]==pointer.get("run_id") and latest["messages"]==pointer.get("messages")
                   and pointer.get("status") in GOOD)
        ready=bool(can_select and last.get("error_code") in (None,"source_limit")
                   and data.get("validated")==latest["digest"] and now-latest["at"]<=DAY*2)
        eligible=plan(rows,owned,protected,now,days,minimum,ready)
        # Only explicit single selection may override the automatic age/ownership/reserve policy.
        # The client never supplies a directory, only a key bound to this inventory.
        fingerprint=hash_json([account,quota,rows,sorted(protected),can_select])
        selectable={}
        if can_select:
            for row in rows:
                if row["valid"] and row["id"] not in protected and row["reason"]!="changed":
                    key=hash_json([fingerprint,row["id"]])
                    row["key"]=key
                    selectable[key]=row
        targets=eligible
        if single:
            require(opts.get("preview")==fingerprint and opts.get("key") in selectable)
            targets=[selectable[opts["key"]]]
        automatic=action=="register" and quota["auto"] and now-data.get("lastAuto",0)>=DAY
        manual=action=="clean"
        if manual:
            require(ready and fingerprint==opts.get("preview") and eligible)
        deleted,freed,failed=0,0,0
        if single or ((automatic or manual) and ready):
            if targets:
                import collector
                with collector._lock(store.directory),output_lock(root):
                    for item in targets:
                        try:
                            # Re-read every active reference while holding all three upstream locks.
                            current,source,in_use=active_sources(store,root)
                            require(current==pointer and source==config and item["id"] not in in_use)
                            require(store.meta("account")==account)
                            if not single:
                                require(item["digest"]==owned.get(item["id"]))
                            remove_run(root,{**item,"reason":"eligible"},matches)
                        except (OSError,ValueError):
                            failed+=1
                            break
                        rows.remove(item)
                        owned.pop(item["id"],None)
                        deleted+=1
                        freed+=item["bytes"]
            if automatic:
                data["lastAuto"]=now
            logs.append(dict(at=now,mode="single" if single else "auto" if automatic else "manual",deleted=deleted,bytes=freed,failed=failed))
        if action!="preview":
            data["logs"]=logs
            save_ledger(ledger,data)
        public=[{k:r[k] for k in ("at","bytes","reason","key") if k in r} for r in rows]
        if single:
            eligible=[r for r in rows if r["reason"]=="eligible"]
        public.sort(key=lambda r:r["reason"]!="eligible")
        return dict(rows=public,count=len(rows),total=sum(r["bytes"] for r in rows),skipped=skipped,
                    ready=ready,eligible=sum(r["reason"]=="eligible" for r in rows),
                    bytes=sum(r["bytes"] for r in rows if r["reason"]=="eligible"),
                    preview=fingerprint if action=="preview" else None,logs=logs[-30:][::-1],deleted=deleted,freed=freed,failed=failed)
