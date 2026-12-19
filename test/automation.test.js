import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {defaults,settings,extract,day,hash} from '../lib/core.js'
import {candidate,applyReview,review,requestModel} from '../lib/review.js'
import {createService} from '../lib/index.js'

const cfg=settings({...defaults,enabled:true})
const msg=(id,text,extra={})=>({message_id:String(id),conversation_label:'小组',conversation_id:'a',
  sender_label:'张三',kind:'group',pinned:true,muted:false,text,time:'2026-12-'+(14+id)+'T10:00:00+08:00',...extra})
const event=(m,c=cfg)=>candidate(m,c,extract(m,c))
const message=msg(0,'周五下午五点前提交实验报告')
test('免打扰群排除普通消息，保留 @我、@所有人，未知状态同样过滤',()=>{
  const muted={...message,muted:true}
  assert.equal(extract(muted,cfg).length,0)
  assert.equal(extract({...message,muted:null},cfg).length,0)
  assert.equal(extract({...muted,mention:true,directed:true},cfg)[0].tag,'@我')
  assert.equal(extract({...muted,everyone:true,directed:true},cfg)[0].tag,'@所有人')
  assert.equal(extract({...muted,text:'@所有人 本周场地有变'},cfg)[0].notice,true)
  assert.equal(extract({...muted,text:'@别人 请明天提交'},cfg).length,0)
})
test('忽略优先于同步和提醒，重启后能恢复，免打扰状态变化会移除旧待办',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'loopback-ignore-'))
  let allowed=true
  const reader=async()=>({summary:{result:true,account:'a'},eligible:new Set(allowed?['abc']:[]),
    entries:allowed?[{id:'test',origin:'abc',sent:Date.now(),due:Date.now()+350000}]:[]})
  let svc=createService(dir,reader)
  t.after(()=>{svc.stop();rmSync(dir,{force:true,recursive:true})})
  svc.change({op:'settings',config:{...cfg,refresh:false}})
  const wait=()=>new Promise(r=>setImmediate(r))
  await wait()
  assert.equal(svc.view().alarms.length,1)
  svc.change({op:'ignore',id:'test',ignored:true})
  svc.change({op:'sync'})
  await wait()
  svc.stop()
  svc=createService(dir,reader)
  assert.equal(svc.view().alarms.length,0)
  assert.equal(svc.view().items[0].ignored,true)
  svc.change({op:'ignore',id:'test',ignored:false})
  assert.equal(svc.view().alarms.length,1)
  allowed=false
  svc.change({op:'sync'})
  await wait()
  assert.equal(svc.view().items.length,0)
})
test('置顶群与任意群 @我 自动合并，拒绝仅点名他人',()=>{
  assert.equal(extract(message,cfg).length,1)
  assert.equal(extract({...message,pinned:false},cfg).length,0)
  assert.equal(extract({...message,pinned:false,mention:true,directed:true},cfg).length,1)
  assert.equal(extract({...message,pinned:false,everyone:true,directed:true},cfg).length,1)
  assert.equal(extract({...message,directed:true},cfg).length,0)
  assert.equal(extract({...message,sender_label:'我'},cfg).length,0)
})
test('同群延期并建议完成，保留手动修订和已忽略的建议',()=>{
  const events=[event(msg(2,'你的实验报告已经收到')),event(msg(1,'实验报告延期至下周一'))]
  const [t]=applyReview(extract(message,cfg),events,[])
  assert.equal(t.due,Date.parse('2026-12-21T23:59:00+08:00'))
  assert.ok(t.suggestion)
  assert.equal(t.done,false)
  delete t.suggestion
  assert.equal(applyReview([t],events,[])[0].suggestion,undefined)
  const [original]=extract(message,cfg)
  const manual={...original,manual:true}
  assert.equal(applyReview([manual],events,[])[0].due,original.due)
  const other={...original,thread:'another'}
  assert.deepEqual(applyReview([other],events,[])[0],other)
  assert.equal(other.suggestion,undefined)
})
test('云端白名单、脱敏、跨会话隔离、关闭后零请求',async()=>{
  const cloud={...cfg,ai:'deepseek',aiGroups:['小组']}
  const events=[event(msg(1,'能否协助核验材料 00000000000'),cloud),event(msg(2,'记得回复秘密',{conversation_label:'其他群'}),cloud)]
  assert.equal(events[1],undefined)
  const signal=new AbortController().signal
  const spy=async data=>{
    assert.ok(!JSON.stringify(data).match(/张三|00000000000|小组/))
    assert.equal(data.tasks.length,0)
    return [{message:0,kind:'new',title:'核验材料',due:'2026-12-20T10:00+08:00'},
      {message:1,kind:'done',target:0}]
  }
  const r=await review([{thread:hash('b')}],events.filter(Boolean),cloud,signal,spy)
  assert.equal(r.decisions.length,1)
  assert.equal(r.decisions[0].add.title,'核验材料')
  assert.equal((await review([],events.filter(Boolean),cfg,signal,spy)).calls,0)
  assert.throws(()=>settings({...cfg,ai:'deepseek'}),/ai_scope/)
})
test('本地模型使用回环地址，无云端密钥，模型失败回退',async()=>{
  const signal=new AbortController().signal
  const result=await requestModel({},'local',signal,async(url,req)=>{
    assert.ok(url.startsWith('http://127.0.0.1:'))
    assert.equal(req.headers.authorization,undefined)
    assert.equal(req.redirect,'error')
    return {ok:true,json:async()=>({choices:[{message:{content:'{"events":[]}'}}]})}
  })
  assert.deepEqual(result,[])
  const cfgLocal={...cfg,ai:'local'}
  const failed=await review([],[event(message,cfgLocal)],cfgLocal,signal,async()=>{throw Error()})
  assert.ok(failed.warning)
})
test('30 分钟检查已有数据，24 小时全量，5 分钟检查运行状态',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'loopback-schedule-'))
  const real=Date.now
  let clock=real(),probes=0
  Date.now=()=>clock
  const calls=[]
  const service=createService(dir,async c=>{
    calls.push(c.refresh)
    return {summary:{result:true,account:'fake',snapshot:new Date(clock).toISOString()},entries:[]}
  },{probe:async()=>{probes++;return 'running'}})
  t.after(()=>{Date.now=real;service.stop();rmSync(dir,{recursive:true,force:true})})
  const wait=()=>new Promise(resolve=>setImmediate(resolve))
  service.change({op:'settings',config:cfg})
  await wait()
  clock+=300000;service.tick();await wait()
  assert.equal(probes,2)
  clock+=1500000;service.tick();await wait()
  clock+=day-1800000;service.tick();await wait()
  assert.deepEqual(calls,[true,false,true])
  assert.equal(service.view().config.ai,'off')
})
