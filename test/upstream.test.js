import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {execFileSync} from 'node:child_process'
import {readWeek,storageJob} from '../lib/reader.js'
import {defaults,day} from '../lib/core.js'

test('上游 0.6.0 临时索引，跨页、长消息、忽略名单、七天窗口', {skip:!process.env.LOOPBACK_WECHAT_PLUGIN}, async t=>{
  const dir=mkdtempSync(join(tmpdir(),'loopback-fixture-'))
  const old=process.env.DSH_WECHAT_STATE_DIR
  process.env.DSH_WECHAT_STATE_DIR=join(dir,'state')
  t.after(()=>{
    if(old) process.env.DSH_WECHAT_STATE_DIR=old
    else delete process.env.DSH_WECHAT_STATE_DIR
    rmSync(dir,{recursive:true,force:true})
  })
  const rows=Array.from({length:155},(_,i)=>({
    message_id:'test-'+i,account_id:'demo',conversation_id:i===0?'ignored':'friend1',
    sender_id:'other',kind:'friend',time:new Date(Date.now()-(i===1?8*day:60000)).toISOString(),
    text:(i===150?'一'.repeat(3900)+'\n':'')+'明天16:00提交材料'+i
  }))
  writeFileSync(join(dir,'messages.jsonl'),rows.map(x=>JSON.stringify(x)).join('\n')+'\n')
  writeFileSync(join(dir,'export_summary.json'),JSON.stringify({status:'complete',messages:rows.length,account_id:'demo',completed_at:new Date().toISOString()}))
  const script=`import sys,os
sys.path.insert(0,os.path.join(os.environ["LOOPBACK_WECHAT_PLUGIN"],"python"))
from backend import Store
s=Store(os.environ["DSH_WECHAT_STATE_DIR"])
from pathlib import Path
s.import_source(Path(sys.argv[1]))
s.set_preferences({"exclude_conversation_ids":[s.opaque("conv","ignored")]})
s.close()`
  execFileSync(process.env.LOOPBACK_PYTHON || (process.platform==='win32'?'python':'python3'),['-I','-B','-X','utf8','-c',script,dir])
  const {summary,entries}=await readWeek({...defaults,enabled:true,refresh:false})
  assert.equal(summary.result,true)
  assert.equal(entries.length,153)
  assert.ok(entries.some(t=>t.title.endsWith('材料150')))
})

test('上游真实锁和临时索引，手动删除只影响选中的虚构历史快照', {
  skip:process.platform!=='win32'||!process.env.LOOPBACK_WECHAT_PLUGIN
},async t=>{
  const dir=mkdtempSync(join(tmpdir(),'loopback-history-'))
  const old=process.env.DSH_WECHAT_STATE_DIR
  process.env.DSH_WECHAT_STATE_DIR=join(dir,'state')
  t.after(()=>{
    if(old) process.env.DSH_WECHAT_STATE_DIR=old
    else delete process.env.DSH_WECHAT_STATE_DIR
    rmSync(dir,{recursive:true,force:true})
  })
  const script=`import sys,os,json
from pathlib import Path
sys.path.insert(0,os.path.join(os.environ["LOOPBACK_WECHAT_PLUGIN"],"python"))
sys.path.insert(0,str(Path('test').resolve()))
from retention import Retention,put
from backend import Store
s=Store(os.environ["DSH_WECHAT_STATE_DIR"])
account=s.opaque("account","synthetic")
with s.db:
    s.db.execute("INSERT OR REPLACE INTO private_meta(key,value) VALUES ('account',?)",(account,))
t=Retention()
t.state=s.directory
t.root=s.directory/"capture-output"
t.root.mkdir(exist_ok=True)
(t.root/".daily-export.lock").write_bytes(b"0")
from datetime import datetime,timezone
t.now=datetime.now(timezone.utc).replace(microsecond=0)
latest,indexed,old=[t.create(n) for n in [0,1,2]]
with s.db:
    s.db.execute("INSERT INTO private_sources(source_path,sha256,rows,trust,imported_at) VALUES (?,?,?,?,?)",(str(indexed), 'fake', 1, 'fake', t.now.isoformat()))
put(t.state/"last-refresh.json",error_code=None)
put(t.state/"source-config.json",schema_version=1,mode="native")
s.close()
print(account)`
  const account=execFileSync(process.env.LOOPBACK_PYTHON||'python',['-I','-B','-X','utf8','-c',script],{encoding:'utf8'}).trim()
  const run=(op,extra)=>storageJob(join(dir,'ledger'),account,defaults,op,undefined,extra)
  const {rows,preview}=await run('preview')
  assert.deepEqual(rows.map(x=>x.reason),['active','active','other'])
  assert.ok(rows[2].key)
  const result=await run('removeSnapshot',{key:rows[2].key,preview})
  assert.equal(result.deleted,1)
  assert.deepEqual((await run('preview')).rows.map(x=>x.reason),['active','active'])
})
