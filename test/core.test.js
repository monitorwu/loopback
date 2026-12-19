import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {defaults,settings,day,hour,deadline,extract,alerts,acknowledge,merge,byline,visibleAt} from '../lib/core.js'
import {createService} from '../lib/index.js'

const time='2026-12-17T16:12:00+08:00'
const now=Date.parse(time)
const cfg=settings({...defaults,groups:'项目一组，学习群',aliases:'@小林, Lam',enabled:true,refresh:false})
const msg={sender_label:'同学',conversation_label:'别的群',kind:'group',message_id:'abc',time,muted:false}
const find=(text,extra={})=>extract({...msg,...extra,text},cfg)
test('发信人区分群聊、私聊和旧记录，重新同步仅补全来源',()=>{
  const [group]=find('请提交作业',{conversation_label:'学习群'})
  assert.equal(byline(group),'发信人 同学 · 群聊 学习群')
  const [notice]=find('@小林 在吗')
  assert.ok(notice.notice)
  assert.equal(byline(notice),'发信人 同学 · 群聊 别的群')
  assert.equal(byline({...group,sender:null}),'发信人 未知 · 群聊 学习群')
  const [direct]=find('请提交作业',{kind:'friend',conversation_label:'同学'})
  assert.equal(byline(direct),'发信人 同学 · 私聊')
  assert.equal(byline({kind:'private',source:'陈宁'}),'发信人 陈宁 · 私聊')
  assert.equal(byline({source:'小王',sender:'小王'}),'发信人 小王')
  const old={...group,kind:undefined,sender:'旧名',title:'已编辑',ignored:true}
  assert.equal(byline(old),'发信人 旧名 · 来自 学习群')
  const [updated]=merge([old],[group],now)
  assert.equal(byline(updated),byline(group))
  assert.equal(updated.title,'已编辑')
  assert.equal(updated.ignored,true)
})
test('北京时间以消息发送时间为基准，支持绝对日期、跨年、周次、相对时间',()=>{
  for(const [s,iso] of [
    ['明天下午三点半','2026-12-18T15:30'],['下周二 9:00','2026-12-22T09:00'],
    ['周五晚上8点','2026-12-18T20:00'],['明晚九点','2026-12-18T21:00'],
    ['12月31日','2026-12-31T23:59'],['1月2日 08:30','2027-01-02T08:30'],
    ['2027-03-20 17:00','2027-03-20T17:00'],['后天中午12点','2026-12-19T12:00']
  ]) assert.equal(deadline(s,time).due, Date.parse(iso+':00+08:00'),s)
  assert.equal(deadline('2小时内',time).due,now+2*hour)
  assert.equal(deadline('明天下午',time).due,undefined)
  assert.equal(deadline('2月30日',time).due,undefined)
  assert.equal(deadline('25:80',time).due,undefined)
})
test('私信、指定群、群昵称、全体提醒以及排除项',()=>{
  const t='明天18:00前提交材料'
  for(const kind of ['private','friend']) assert.equal(find(t,{kind}).length,1)
  for(const kind of ['system','official','group']) assert.equal(find(t,{kind}).length,0)
  for(const prefix of ['@小林\u2005','@Lam ','＠所有人 ','@全体成员 ']) assert.equal(find(prefix+t).length,1)
  assert.equal(find('@小林同学 '+t).length,0)
  assert.equal(find(t,{conversation_label:'学习群'}).length,1)
  assert.equal(find('@阿杰 '+t,{conversation_label:'学习群'}).length,0)
  assert.equal(find(t,{sender_label:'我',kind:'friend'}).length,0)
  assert.equal(find('我已经提交材料',{kind:'friend'}).length,0)
  assert.equal(find('记得确认报名信息',{kind:'friend'})[0].due,null)
  assert.equal(find('提交作业；登记信息；截止：明天18:00',{kind:'friend'}).length,2)
})
test('24/12/1 小时区间、补提醒、跨档确认、多项、过期、完成',()=>{
  const tasks=[1,2].map(id=>({id,sent:now,due:now+24*hour}))
  const levels=t=>alerts(tasks,t).map(a=>a.level)
  assert.deepEqual(levels(now-1),[])
  assert.deepEqual(levels(now),[24,24])
  acknowledge(tasks,{1:24,2:24},now)
  assert.deepEqual(levels(now+hour),[])
  assert.deepEqual(levels(now+12*hour),[12,12])
  acknowledge(tasks,{1:12,2:24},now+13*hour)
  assert.deepEqual(levels(now+13*hour),[12])
  tasks[1].done=true
  assert.deepEqual(levels(now+23*hour),[1])
  assert.deepEqual(levels(now+24*hour),[])
})
test('一周内保留修改，超过七天即使远期截止也移出',()=>{
  const [t]=find('提交作业',{kind:'friend'})
  const old={...t,title:'自定义',due:now+20*day,done:true}
  assert.equal(merge([old],[t],now+6*day)[0].title,'自定义')
  assert.deepEqual(merge([old],[t],now+7*day),[])
})
test('满 48 小时清除，重启与重新同步都不重复创建，保留无截止时间的记录',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'loopback-expiry-'))
  const real=Date.now
  let clock=real()
  const row={sent:clock-3*day,due:clock-48*hour+1,tag:'@我'}
  const entries=[{...row,id:'active'},{...row,id:'done',done:true},{...row,id:'ignored',ignored:true},
    {...row,id:'notice',due:null,notice:true},{...row,id:'pending',due:null}]
  Date.now=()=>clock
  const svc=createService(dir,async()=>({summary:{result:true,account:'fake'},entries}))
  t.after(()=>{Date.now=real;svc.stop();rmSync(dir,{recursive:true,force:true})})
  svc.change({op:'settings',config:{...cfg,checkMinutes:0}})
  await new Promise(resolve=>setImmediate(resolve))
  const before=svc.view()
  assert.equal(before.items.length,5)
  assert.equal(svc.view(before.revision),null)
  clock++
  svc.tick()
  const after=svc.view(before.revision)
  assert.deepEqual(after.items.map(t=>t.id),['notice','pending'])
  assert.equal(after.alarms.length,0)
  assert.equal(after.expiredIds,undefined)
  const disk=()=>JSON.parse(readFileSync(join(dir,'state.json'),'utf8'))
  assert.deepEqual(disk().items.map(t=>t.id),['notice','pending'])
  assert.equal(disk().expiredIds.active,row.sent)
  svc.stop()
  const restarted=createService(dir,async()=>({summary:{result:true,account:'fake'},entries:entries.map(t=>({...t,due:null}))}))
  t.after(()=>restarted.stop())
  restarted.change({op:'sync'})
  await new Promise(resolve=>setImmediate(resolve))
  assert.deepEqual(restarted.view().items.map(t=>t.id),['notice','pending'])
  clock+=4*day
  restarted.tick()
  assert.deepEqual(disk().expiredIds,{})
})
test('逾期满 48 小时清除，差 1 毫秒时保留',()=>{
  const base={sent:now-3*day,due:now-48*hour}
  assert.equal(visibleAt(base,now-1),true)
  assert.equal(visibleAt(base,now),false)
  assert.equal(visibleAt(base,now+1),false)
  assert.equal(visibleAt({...base,due:null},now+day),true)
  assert.equal(visibleAt({...base,sent:now-7*day},now),false)
})
test('每日调度、重启、清空、同步失败保留已有清单', async t=>{
  const dir=mkdtempSync(join(tmpdir(),'loopback-test-'))
  let n=0,service
  const read=async()=>{
    if(n++) throw Error('interrupted')
    return {entries:[{id:'test',kind:'group',source:'学习群',sender:'同学',sent:Date.now(),due:Date.now()+hour}],summary:{result:true,account:'fake'}}
  }
  const wait=()=>new Promise(resolve=>setImmediate(resolve))
  const real=Date.now
  let clock=real()
  Date.now=()=>clock
  t.after(()=>{Date.now=real;service?.stop();rmSync(dir,{recursive:true,force:true})})
  service=createService(dir,read)
  assert.equal(n,0)
  service.change({op:'settings',config:{...cfg,checkMinutes:0}})
  await wait()
  assert.equal(n,1)
  service.change({op:'edit',id:'test',done:true})
  service.stop()
  service=createService(dir,read)
  clock+=day-1
  service.tick()
  assert.equal(n,1)
  clock++
  service.tick()
  await wait()
  assert.equal(n,2)
  assert.equal(service.view().items[0].done,true)
  assert.equal(service.view().items[0].byline,'发信人 同学 · 群聊 学习群')
  assert.ok(service.view().warning)
  service.change({op:'clear'})
  assert.equal(service.view().items.length,0)
})
