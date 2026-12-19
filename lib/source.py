"""Local adapter for dsh-better-wechat 0.6.0. Stdout is an internal NDJSON pipe."""
import gzip
import base64
import re
import io
try:
    import zstandard
except ImportError:
    zstandard = None
import shutil
import json
from pathlib import Path
import sys
from datetime import datetime, timedelta, timezone

def send(**data):
    print(json.dumps(data, ensure_ascii=False, separators=(",", ":")))

def indexed(store, scope):
    cursor = None
    while True:
        page = store.review(dict(scope, limit=100, **({"cursor": cursor} if cursor else {})))
        for m in page["messages"]:
            if m["message_type"] != "text" or m["unread_content"]:
                continue
            while m["next_text_offset"] is not None:
                piece = store.context(dict(scope, message_id=m["message_id"], before=0, after=0,
                                           version=m["version"], text_offset=m["next_text_offset"]))["messages"][0]
                if piece["text_offset"] != m["next_text_offset"] or not piece["text"]:
                    api.fail("invalid_source")
                m["text"] += piece["text"]
                m["next_text_offset"] = piece["next_text_offset"]
            yield m
        if not page["has_more"]:
            return
        if not page["next_cursor"] or cursor == page["next_cursor"]:
            api.fail("invalid_cursor")
        cursor = page["next_cursor"]

def recent_export(store, status):
    root = store.directory / "capture-output"
    if root.resolve() != root or status["source_mode"] != "native":
        return None
    # Only consider the newest complete native export. Never guess the account.
    paths = [p for p in root.glob("*/*/export/messages.jsonl.gz") if p.resolve() == p]
    if not paths:
        return None
    src = max(paths, key=lambda p: p.stat().st_mtime_ns)
    desc = api.source_descriptor(src.parents[1], require_complete=True)
    if desc["selection"] or not desc["snapshot_at"] or desc["source"] != src:
        return None
    if desc["snapshot_at"] < (status["scope_snapshot_at"] or ""):
        return None
    if not desc["account"] or store.opaque("account", desc["account"]) != store.meta("account"):
        api.fail("account_mismatch")
    return desc

def group_info(store, desc):
    """Reduce the upstream sidecar to local routing flags; never pass raw account IDs to JS."""
    path = desc["source"].parent / "contacts.json"
    pins, nick = set(), ""
    if not path.is_file() or path.resolve() != path:
        return pins, nick, False, set()
    contacts = api.private_json(path, max_bytes=api.MAX_CONTACT_BYTES)
    audible = {name for name, muted in api.mute_flags(contacts).items()
               if name.endswith("@chatroom") and muted is False}
    excluded = set(store.preferences())
    for entry in contacts:
        if entry.get("source_table") != "contact":
            continue
        record = entry.get("record") or {}
        user = record.get("username") or ""
        if user == desc["account"]:
            nick = record.get("nick_name") or ""
        flag = record.get("flag")
        if (user in audible and type(flag) is int and flag & 0x800
                and not record.get("delete_flag") and record.get("is_in_chat_room") != 0
                and store.opaque("conv", user) not in excluded):
            pins.add(user)
    return pins, nick, True, audible

def mentions(row, account, nick, text):
    target = set()
    try:
        raw = row.get("record", {}).get("source")
        if isinstance(raw, dict) and raw.get("encoding") == "base64":
            raw = base64.b64decode(raw["data"], validate=True)
        if isinstance(raw, bytes):
            if raw.startswith(bytes.fromhex('28b52ffd')) and zstandard:
                with zstandard.ZstdDecompressor().stream_reader(io.BytesIO(raw)) as stream:
                    raw = stream.read(262144)
            raw = raw.decode("utf-8")
        if isinstance(raw, str):
            match = re.search(r"<atuserlist>(.*?)</atuserlist>", raw, re.S)
            if match:
                names = match[1].replace("<![CDATA[", "").replace("]]>", "")
                target = {n.strip() for n in names.split(",") if n.strip()}
    except Exception:
        pass
    addressed = account in target
    if not target and nick:
        addressed = bool(re.search(r"[@＠]" + re.escape(nick) + r"(?=$|[\s,，。:：!！])", text))
    return dict(mention=addressed, everyone="notify@all" in target, directed=bool(target))

def windowed(store, desc, scope, pins, nick, audible):
    src, account, kinds, expected = api.source_info(desc["root"])
    if account != desc["account"] or src != desc["source"] or expected != desc["expected"]:
        api.fail("invalid_source")
    excluded = set(store.preferences())
    size = count = 0
    # Stream without building another full index. Enforce a line, row and total budget.
    with gzip.open(src, "rb") as stream:
        while True:
            line = stream.readline(api.MAX_LINE + 1)
            if not line:
                break
            count += 1
            size += len(line)
            if count > api.MAX_ROWS or size > 2 * 1024**3 or len(line) > api.MAX_LINE:
                api.fail("source_limit")
            row = json.loads(line)
            when = api.parse_time(row.get("time") or row.get("record", {}).get("create_time"))
            if not scope["start_time"] <= when < scope["end_time"]:
                continue
            item = api.normalize(row, account, kinds, count)
            conv = store.opaque("conv", item["conversation"])
            if (conv in excluded or item["message_type"] != "text" or item["content_unread"]
                    or item["kind"] not in scope["kinds"]):
                continue
            tags = mentions(row, account, nick, item["text"]) if item["kind"] == "group" else {}
            yield dict(**tags, muted=item["kind"] == "group" and item["conversation"] not in audible, pinned=item["conversation"] in pins,
                       message_id=store.opaque("msg", item["conversation"] + "\0" + item["source_key"]),
                       kind=item["kind"], time=when, conversation_id=conv,
                       conversation_label=item["conversation_name"] or item["conversation"],
                       sender_label="我" if item["self"] else item["sender_name"] or item["sender"],
                       text=api.structured_text(item["text"], "text"))
    if count != expected:
        api.fail("invalid_source")

def collect(store, cfg):
    error = None
    if cfg.get("refresh") and shutil.disk_usage(store.directory).free < 8 * 1024**3:
        error = "low_space"
    elif cfg.get("refresh"):
        try:
            store.refresh({})
        except api.SafeError as ex:
            error = ex.code
    end = datetime.now(api.TZ).replace(microsecond=0) + timedelta(seconds=1)
    scope = dict(start_time=(end - timedelta(days=7)).isoformat(), end_time=end.isoformat(),
                 kinds=(["friend","private"] if cfg["direct"] else []) +
                       (["group"] if cfg["groups"] or cfg["all"] or cfg["aliases"] or cfg.get("pinned") or cfg.get("mention") else []))
    status = store.status(scope)
    if not status["indexed"]:
        api.fail(error or "not_indexed")
    error = error or status["last_error_code"]
    overflow = error in ("source_limit","low_space")
    metadata = cfg.get("pinned") or cfg.get("mention")
    desc = recent_export(store, status) if (cfg.get("stream") if overflow else metadata) else None
    snapshot = desc["snapshot_at"] if desc else status["scope_snapshot_at"]
    if cfg.get("since") and cfg.get("account") == store.meta("account"):
        if snapshot and snapshot == cfg.get("since") and status["end_time"] == cfg.get("lastMessage"):
            send(unchanged=True, snapshot=snapshot, warning=error)
            return
        # A changed snapshot can also change mute flags for older messages.
    if not snapshot or snapshot < scope["start_time"]:
        send(failure=error or "stale", snapshot=snapshot)
        return
    pins, nick, has_contacts, audible = group_info(store, desc) if desc else (set(), "", False, set())
    rows = windowed(store, desc, scope, pins, nick, audible) if desc else indexed(store, scope)
    revision = status["preferences_revision"]
    mentioned = 0
    for row in rows:
        if row["sender_label"] != "我":
            mentioned += int(row.get("mention",False))
            send(message={k: row.get(k) for k in ("message_id","kind","conversation_id","conversation_label","sender_label","time","text","mention","everyone","directed","pinned","muted")})
    if store.get_preferences({})["preferences_revision"] != revision:
        api.fail("invalid_cursor")
    captured=None
    if (cfg.get("refresh") and store.created and 0 <= (end-datetime.fromisoformat(snapshot)).total_seconds() <= 900
            and ((not error and status["scope_snapshot_at"]==store.created["snapshot_at"])
                 or (error=="source_limit" and desc and desc["root"]==store.created["root"]))):
        captured=store.created["root"].name
    send(result=True, snapshot=snapshot, streamed=bool(desc and overflow), warning=error, captured=captured,
         pins=len(pins) if has_contacts else None, mentions=mentioned, has_tags=bool(desc and zstandard),
         stale=(end - datetime.fromisoformat(snapshot)).total_seconds() > 900,
         account=store.meta("account"), lastMessage=status["end_time"])

if __name__ == "__main__":
    try:
        opts = json.load(sys.stdin)
        sys.path.insert(0, str(Path(opts["package"]) / "python"))
        import backend as api
        class TrackedStore(api.Store):
            created=None
            def select_source(self,config):
                if config.get("mode")!="native":
                    return super().select_source(config)
                # The upstream refresh lock is held here, including during the native capture.
                root=self.directory/"capture-output"
                before={p.name for p in root.glob("*/*")}
                selected=super().select_source(config)
                if selected["root"].name not in before and selected["root"].parent.parent==root:
                    self.created=selected
                return selected
        store = TrackedStore(opts["state"])
        try:
            if opts.get("storageAction") in ("preview","clean","register","removeSnapshot"):
                sys.path.insert(0,str(Path(__file__).resolve().parent))
                import storage
                send(storage=storage.manage(store,api,opts))
            else:
                collect(store, opts)
        finally:
            store.close()
    except Exception as exc:
        send(failure=getattr(exc, "code", "source_error"))
