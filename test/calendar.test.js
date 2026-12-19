import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,readFileSync,writeFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {createService} from '../lib/index.js'
import {defaults,day,hour,midnightAfter,pruneTasks} from '../lib/core.js'

const monday=Date.parse('2026-12-28T00:00:00+08:00')
const wednesday=monday+2*day
const wait=()=>new Promise(r=>setImmediate(r))
const config={...defaults,enabled:true,refresh:false,checkMinutes:0}
const row={sent:monday-day,title:'测试任务'}
const items=[
  {...row,id:'finished'}, {...row,id:'ignored'}, {...row,id:'notice',tag:'@我',notice:true},
  {...row,id:'task',tag:'@所有人',due:wednesday+hour}, {...row,id:'later',tag:'@我',notice:true},
  {...row,id:'converted',tag:'@我',notice:true}
]

test('使用北京时间，跨年、闰日和临近午夜进入时都保留完整的下一天',()=>{
  for(const [start,end] of [['2026-12-31','2027-01-02'],['2024-02-28','2024-03-01'],['2026-12-28','2026-12-30']]) {
    for(const time of ['00:00:00','23:59:59.999']) {
      assert.equal(midnightAfter(Date.parse(start+'T'+time+'+08:00'),2),Date.parse(end+'T00:00:00+08:00'))
    }
  }
})

function fixture(t,legacy) {
  const dir=mkdtempSync(join(tmpdir(),'loopback-calendar-'))
  const file=join(dir,'state.json')
  if(legacy) writeFileSync(file,JSON.stringify(legacy))
  const original=Date.now
  let now=monday+day-1,service
  Date.now=()=>now
  t.after(()=>{service?.stop();Date.now=original;rmSync(dir,{recursive:true,force:true})})
  return {
    start() {
      service?.stop()
      service=createService(dir,async()=>({summary:{result:true,account:'sample'},entries:items}))
      return service
    },
    at(n){now=n},
    disk(){return JSON.parse(readFileSync(file,'utf8'))}
  }
}

test('隔日清除完成、忽略和纯通知，保留待办及其提醒，重复同步和重启不复现',async t=>{
  const f=fixture(t)
  let s=f.start()
  s.change({op:'settings',config})
  await wait()
  s.change({op:'edit',id:'finished',done:true})
  s.change({op:'ignore',id:'ignored',ignored:true})
  s.change({op:'edit',id:'converted',due:wednesday+hour})
  f.at(monday+day)
  s.tick()
  assert.equal(s.view().items.length,6)
  s.change({op:'ignore',id:'later',ignored:true})
  s.change({op:'sync'})
  await wait()
  f.at(wednesday-1)
  assert.equal(s.view().items.length,6)
  const revision=s.view().revision
  f.at(wednesday)
  s.tick()
  await wait()
  const view=s.view(revision)
  assert.equal(view.history,undefined)
  assert.deepEqual(view.items.map(x=>x.id).sort(),['converted','later','task'])
  assert.ok(view.items.every(x=>!x.tag))
  assert.deepEqual(view.alarms.map(x=>x.id).sort(),['converted','task'])
  assert.deepEqual(Object.keys(f.disk().expiredIds).sort(),['finished','ignored','notice'])
  s=f.start()
  s.change({op:'sync'})
  await wait()
  assert.deepEqual(s.view().items,view.items)
  f.at(wednesday+day)
  assert.deepEqual(s.view().items.map(x=>x.id).sort(),['converted','task'])
  f.at(row.sent+7*day)
  s.tick()
  assert.deepEqual(f.disk().history,{})
  assert.deepEqual(f.disk().expiredIds,{})
})

test('恢复后重新完成从新操作日计，错过午夜在下次启动补清',async t=>{
  const f=fixture(t)
  let s=f.start()
  s.change({op:'settings',config})
  await wait()
  s.change({op:'edit',id:'finished',done:true})
  s.change({op:'ignore',id:'ignored',ignored:true})
  f.at(monday+day)
  s.change({op:'edit',id:'finished',done:false})
  s.change({op:'ignore',id:'ignored',ignored:false})
  s.change({op:'edit',id:'finished',done:true})
  f.at(wednesday+hour)
  s=f.start()
  await wait()
  assert.ok(s.view().items.find(x=>x.id==='finished').done)
  assert.ok(!s.view().items.some(x=>x.id==='notice'))
  f.at(wednesday+day+hour)
  s=f.start()
  await wait()
  assert.ok(!s.view().items.some(x=>x.id==='finished'))
  assert.equal(s.view().items.find(x=>x.id==='ignored').ignored,false)
})

test('升级时旧记录从首次打开起计，停用读取也能补清，原有七天和逾期规则继续有效',t=>{
  const f=fixture(t,{items:[{...row,id:'done',done:true},{...row,id:'n',tag:'@我',notice:true}],config:defaults,policy:1})
  const s=f.start()
  assert.equal(s.view().items.length,2)
  f.at(wednesday)
  s.tick()
  assert.equal(f.disk().items.length,0)
  const old={items:[{...row,id:'stale',sent:monday-7*day,done:true},{...row,id:'due',due:monday-48*hour,ignored:true}]}
  assert.deepEqual(pruneTasks(old,monday).items,[])
})
