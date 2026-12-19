import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {execFileSync} from 'node:child_process'
import {readWeek} from '../lib/reader.js'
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
