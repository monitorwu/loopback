"""All file operations in these tests are confined to synthetic captures."""
import json
import os
from pathlib import Path
import sys
import tempfile
import unittest
from datetime import datetime, timezone, timedelta
from contextlib import nullcontext
from types import SimpleNamespace

sys.path.insert(0, str(Path(__file__).resolve().parents[1]/"lib"))
import storage as mod

def put(path, **obj):
    path.write_text(json.dumps(obj), encoding="utf8")

class Retention(unittest.TestCase):
    def setUp(self):
        tmp=tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.state=Path(tmp.name).resolve()
        self.root=self.state/"capture-output"
        self.root.mkdir()
        (self.root/".daily-export.lock").write_bytes(b"0")
        self.now=datetime.now(timezone.utc).replace(microsecond=0)
        self.matches=lambda raw:raw=="synthetic"
        self.rows=[]
        self.store=SimpleNamespace(directory=self.state,meta=lambda k:"test" if k=="account" else None,
            opaque=lambda k,v:"test" if self.matches(v) else "bad",read_source_config=lambda:{"mode":"native"},
            db=SimpleNamespace(execute=lambda sql: SimpleNamespace(fetchone=lambda:None)))
        self.api=SimpleNamespace(exclusive_refresh=lambda path:nullcontext())
        self.opts=dict(ledger=str(self.state/"logs"),account="test",storageAction="preview",
                       retention={"auto":True,"days":7,"minimum":2})
        put(self.state/"last-refresh.json",error_code=None)

    def create(self,age):
        dt=self.now-timedelta(days=age)
        rid=dt.strftime("%Y-%m-%d_%H-%M-%S")+"_abc123"
        folder=self.root/rid[:10]/rid
        for sub in ["export","encrypted_snapshot","decrypted"]:
            (folder/sub).mkdir(parents=True)
        put(folder/"run_report.json",run_id=rid,completed_at=dt.isoformat(),status="complete",output_dir=str(folder))
        put(folder/"capture_report.json",status="verified",keys_persisted=False,total_databases=1,verified_databases=1)
        put(folder/"export"/"export_summary.json",status="complete",account_id="synthetic",databases_verified=1,
            decrypted_hashes_verified=1,messages=1,source_total_rows=1,jsonl_bytes=4)
        (folder/"export"/"messages.jsonl.gz").write_bytes(b"fake")
        os.utime(folder/"export"/"messages.jsonl.gz",(dt.timestamp(),dt.timestamp()))
        if not age:
            put(self.root/"latest.json",run_id=rid,status="complete",messages=1)
        return folder

    def test_full(self):
        folders=[self.create(n) for n in [0,1,6,7,8,9,10,11]]
        rows,skipped=mod.inventory(self.root,self.matches)
        self.assertEqual(skipped,0)
        owned={r["id"]:r["digest"] for r in rows[:-1]}
        owned[folders[5].name]="changed"
        eligible=mod.plan(rows,owned,{folders[6].name},self.now.timestamp(),7,2,True)
        self.assertEqual([r["id"] for r in eligible],[folders[4].name])
        self.assertFalse(mod.plan(rows,owned,set(),self.now.timestamp(),7,2,False))
        self.assertFalse(mod.plan(rows,owned,set(),self.now.timestamp(),1,10,True))
        self.assertEqual(len(mod.plan(rows,owned,set(),self.now.timestamp(),7,2,True)),2)
        mod.remove_run(self.root,rows[4],self.matches)
        self.assertFalse(folders[4].exists())
        self.assertTrue(all(d.exists() for i,d in enumerate(folders) if i!=4))

    def test_changed_or_unsafe(self):
        folder=self.create(12)
        r=mod.inspect(self.root,folder,self.matches)
        r["reason"]="eligible"
        (folder/"personal.txt").write_text("unrelated", encoding="utf8")
        with self.assertRaises(ValueError):
            mod.remove_run(self.root,r,self.matches)
        self.assertTrue((folder/"personal.txt").exists())
        with self.assertRaises(ValueError):
            mod.remove_run(self.root,{**r,"id":"../../other"},self.matches)
        self.assertFalse(mod.inspect(self.root,folder,lambda x:False)["valid"])
        outside=self.state/"private.txt"
        outside.write_bytes(b"protected")
        os.link(outside,folder/"export"/"other")
        with self.assertRaises(ValueError):
            mod.remove_run(self.root,r,self.matches)
        self.assertEqual(outside.read_bytes(),b"protected")

    def test_unowned_and_missing_pointer(self):
        self.create(0)
        self.create(9)
        r=mod.manage(self.store,self.api,self.opts)
        self.assertEqual(r["eligible"],0)
        self.assertFalse((self.state/"logs").exists())
        with self.assertRaises(ValueError):
            mod.manage(self.store,self.api,{**self.opts,"storageAction":"register","captured":"wrong"})

    @unittest.skipUnless(sys.platform=="win32","Windows upstream lock")
    def test_open_capture_is_not_removed(self):
        folder=self.create(12)
        row=mod.inspect(self.root,folder,self.matches)
        row["reason"]="eligible"
        with (folder/"run_report.json").open("rb"):
            with self.assertRaises(OSError):
                mod.remove_run(self.root,row,self.matches)
        self.assertTrue((folder/"export"/"messages.jsonl.gz").exists())
        self.assertEqual(row["digest"],mod.inspect(self.root,folder,self.matches)["digest"])

    @unittest.skipUnless(sys.platform=="win32","Windows upstream lock")
    def test_windows_auto_and_manual(self):
        from unittest.mock import patch
        with patch.dict(sys.modules,{"collector":SimpleNamespace(_lock=lambda root:nullcontext())}):
            latest,second,old,historical=[self.create(n) for n in [0,8,10,12]]
            before=mod.inventory(self.root,self.matches)[0]
            log=self.state/"logs"/"retention.json"
            mod.save_ledger(log,{"owned":{r["id"]:r["digest"] for r in before[1:3]},"logs":[]})
            register={**self.opts,"storageAction":"register","captured":latest.name}
            r=mod.manage(self.store,self.api,register)
            self.assertEqual(r["deleted"],1)
            self.assertFalse(old.exists())
            self.assertTrue(second.exists() and historical.exists())
            extra=self.create(11)
            data=mod.document(log)
            data["owned"][extra.name]=mod.inspect(self.root,extra,self.matches)["digest"]
            mod.save_ledger(log,data)
            self.assertEqual(mod.manage(self.store,self.api,register)["deleted"],0)
            r=mod.manage(self.store,self.api,self.opts)
            self.assertEqual(r["eligible"],1)
            clean={**self.opts,"storageAction":"clean","preview":r["preview"]}
            put(self.state/"last-refresh.json",error_code="collector_failed")
            with self.assertRaises(ValueError):
                mod.manage(self.store,self.api,clean)
            self.assertTrue(extra.exists())
            put(self.state/"last-refresh.json",error_code=None)
            r=mod.manage(self.store,self.api,clean)
            self.assertEqual(r["deleted"],1)
            self.assertTrue(second.exists() and historical.exists() and latest.exists())
            self.assertEqual(len(r["logs"]),2)

    @unittest.skipUnless(sys.platform=="win32","Windows upstream lock")
    def test_select_single_history(self):
        from unittest.mock import patch
        latest,old,other=[self.create(n) for n in [0,1,2]]
        result=mod.manage(self.store,self.api,self.opts)
        self.assertEqual(result["eligible"],0)
        self.assertEqual(result["rows"][0]["reason"],"active")
        self.assertNotIn("key",result["rows"][0])
        remove={**self.opts,"storageAction":"removeSnapshot","preview":result["preview"],"key":result["rows"][1]["key"]}
        with self.assertRaises(ValueError):
            mod.manage(self.store,self.api,{**remove,"key":latest.name})
        with patch.dict(sys.modules,{"collector":SimpleNamespace(_lock=lambda root:nullcontext())}):
            with (old/"capture_report.json").open("rb"):
                r=mod.manage(self.store,self.api,remove)
                self.assertEqual((r["deleted"],r["failed"]),(0,1))
                self.assertTrue(mod.inspect(self.root,old,self.matches)["valid"])
            r=mod.manage(self.store,self.api,remove)
            self.assertEqual(r["deleted"],1)
            self.assertEqual(r["logs"][0]["mode"],"single")
            self.assertFalse(old.exists())
            self.assertTrue(latest.exists() and other.exists())
            with self.assertRaises(ValueError):
                mod.manage(self.store,self.api,remove)

    @unittest.skipUnless(sys.platform=="win32","Windows upstream lock")
    def test_active_sources_and_changes(self):
        from unittest.mock import patch
        from contextlib import contextmanager
        latest,indexed,prepared,selected,wrong=[self.create(n) for n in [0,1,2,3,4]]
        put(wrong/"export"/"export_summary.json",account_id="other")
        active=[str(indexed)]
        self.store.db.execute=lambda sql:SimpleNamespace(fetchone=lambda:(active[0],))
        self.store.meta=lambda k:"test" if k=="account" else str(prepared)
        result=mod.manage(self.store,self.api,self.opts)
        self.assertEqual([r["reason"] for r in result["rows"]],["active","active","active","other","invalid"])
        self.assertEqual(sum("key" in r for r in result["rows"]),1)
        opts={**self.opts,"storageAction":"removeSnapshot","preview":result["preview"],"key":result["rows"][3]["key"]}
        active[0]=str(selected)
        with self.assertRaises(ValueError):
            mod.manage(self.store,self.api,opts)
        active[0]=str(indexed)
        @contextmanager
        def changing_lock(root):
            active[0]=str(selected)
            yield
        with patch.dict(sys.modules,{"collector":SimpleNamespace(_lock=changing_lock)}):
            self.assertEqual(mod.manage(self.store,self.api,opts)["failed"],1)
        active[0]=str(indexed)
        (selected/"export"/"extra").write_bytes(b"changed")
        with self.assertRaises(ValueError):
            mod.manage(self.store,self.api,opts)
        self.assertTrue(all(p.exists() for p in [latest,indexed,prepared,selected,wrong]))

if __name__=="__main__":
    unittest.main()
