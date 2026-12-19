import test from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {mkdtempSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {createService} from '../lib/index.js'
import {settings,defaults} from '../lib/core.js'

test('文件范围、完整性、保底、历史目录、自动与手动清理',()=>{
  const exe=process.env.LOOPBACK_PYTHON||(process.platform==='win32'?'python':'python3')
  execFileSync(exe,['-I','-B',fileURLToPath(new URL('retention.py',import.meta.url))])
})
test('只对新的已验证快照执行维护，手动清理需有效预览和确认',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'loopback-storage-'))
  const calls=[]
  const os={probe:async()=>'running',storageJob:async(dir,account,config,op)=>{
    calls.push(op)
    return {total:123,eligible:1,count:3,preview:'synthetic'}
  }}
  let stale=true
  const reader=async()=>({summary:{result:true,captured:'synthetic',account:'fixture',stale},entries:[]})
  const s=createService(dir,reader,os)
  t.after(()=>{s.stop();rmSync(dir,{recursive:true,force:true})})
  s.change({op:'settings',config:{...defaults,enabled:true}})
  await new Promise(r=>setImmediate(r))
  assert.deepEqual(calls,[])
  stale=false
  s.change({op:'sync'})
  await new Promise(r=>setImmediate(r))
  assert.deepEqual(calls,['register'])
  await assert.rejects(s.storage({op:'clean',confirm:true}),/preview_expired/)
  await s.storage({op:'preview'})
  await assert.rejects(s.storage({op:'clean',preview:'synthetic'}),/preview_expired/)
  s.change({op:'retention',autoClean:false,keepDays:7,keepCount:1,warnGiB:10})
  assert.equal(s.view().config.keepCount,2)
  assert.equal(s.view().config.autoClean,false)
  await assert.rejects(s.storage({op:'clean',preview:'synthetic',confirm:true}),/preview_expired/)
  await s.storage({op:'preview'})
  await s.storage({op:'clean',preview:'synthetic',confirm:true})
  assert.equal(calls.filter(x=>x==='clean').length,1)
  await assert.rejects(s.storage({op:'clean',preview:'synthetic',confirm:true}),/preview_expired/)
  assert.equal(settings({keepDays:0}).keepDays,1)
})
