import { readFileSync, mkdirSync, writeFileSync, renameSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawn } from 'node:child_process'
import { createInterface } from 'node:readline'
import { readWeek,home,storageJob } from './reader.js'
import { defaults,settings,scopeKey,day,alerts,acknowledge,merge,midnightAfter,visibleAt,pruneTasks,hash,byline } from './core.js'
import { review,applyReview } from './review.js'
import { startup,probe } from './windows.js'

export const name='dsh-loopback-wechat'
export const inject=['webServer','connection']
const pluginVersion=JSON.parse(readFileSync(new URL('../package.json',import.meta.url),'utf8')).version
const icon=new URL('../assets/loop.png',import.meta.url)
const errors={
  storage_account:'请先完成一次微信同步，再查看存储。',
  storage_unavailable:'快照或使用状态已变化，未继续清理。请重新预览。',
  preview_expired:'预览已失效，请重新预览后确认。',
  busy:'正在同步或检查存储，请稍后再试。',
  low_space:'数据盘剩余空间不足 8 GiB，已暂停全量采集。',
  startup:'无法设置登录启动，请检查 DSH 桌面版安装路径与启动文件夹。',
  ai_scope:'请选择至少一类允许发给 DeepSeek 的消息。',
  ai_consent:'请确认云端分析范围。',
  missing:'未找到 dsh-better-wechat，请先安装并完成首次导入。',
  version:'需要 dsh-better-wechat 0.6.0，请核对版本。',
  python:'找不到 Python 3.10+，请设置 LOOPBACK_PYTHON。',
  stale:'快照未覆盖近七天，请先刷新微信索引。',
  source_limit:'上游导入超限。可开启「分段读取」，或在上游更新数据源。',
  not_indexed:'请先在 dsh-better-wechat 完成首次索引。',
  account_mismatch:'微信账号与原索引不一致，已停止合并。请检查账号并清空旧记录。',
  empty_scope:'请至少选择一种消息来源。',
  interrupted:'读取中断或超时，请检查上游及 Python 环境。',
  disk:'无法保存本地状态。请检查 DSH 数据目录。',
  source_error:'上游数据读取失败，请检查导出完整性。'
}
const describe=code=>errors[code] || ('同步未完成，请检查上游状态。'+(/^[a-z_]{1,60}$/i.test(code)?code:''))
export function createService(dir,reader=readWeek,os={startup,probe}) {
  const file=join(dir,'state.json')
  mkdirSync(dir,{recursive:true,mode:0o700})
  let state={config:{...defaults},items:[]}, busy=false, closed=false, job, desktop, desktopError='',lastFrame=''
  try { state=JSON.parse(readFileSync(file,'utf8')) }
  catch(e) { if(e.code!=='ENOENT') throw Error('Loopback: 本地状态文件损坏，请备份后检查。') }
  state.config={...defaults,...state.config}
  if(state.config.ai!=='deepseek' && state.config.ai!=='local') state.config.ai='off'
  let clientStatus='unknown',checked=0,probing=false
  let version=Date.now()
  let inspecting=false,preview=null
  async function storage(action) {
    if(closed || inspecting || busy) throw Error('busy')
    const single=action.op==='removeSnapshot'
    const clean=action.op==='clean'||single
    if(clean && (!preview || !preview.token || preview.until<=Date.now() ||
        preview.token!==action.preview || action.confirm!==true ||
        (single ? !preview.keys.has(action.key) : !preview.eligible))) throw Error('preview_expired')
    const extra=clean?{preview:preview.token}:{}
    if(single) extra.key=action.key
    preview=null
    inspecting=true
    try {
      const info=await (os.storageJob||storageJob)(dir,state.account,state.config,clean?action.op:'preview',undefined,extra)
      if(!closed) {
        if(!clean) preview={token:info.preview,eligible:info.eligible,
          keys:new Set((info.rows||[]).map(row=>row.key).filter(Boolean)),until:Date.now()+300000}
        save({...state,space:{total:info.total,count:info.count,checked:Date.now()}})
      }
      return info
    } finally {inspecting=false}
  }
  const visible=(now=Date.now())=>state.policy===1 ? state.items.filter(t=>visibleAt(t,now)) : []
  const dueCheck=()=>state.config.checkMinutes && state.attempt
    ? (state.checkAt||state.attempt)+state.config.checkMinutes*60000 : null
  async function health() {
    if(probing || !state.config.refresh || Date.now()-checked<300000) return
    probing=true
    try {
      const status=await os.probe()
      if(closed || !state.config.enabled) return
      clientStatus=status
      checked=Date.now()
      if(state.retryAt && ['running','ready'].includes(status) && checked>=state.retryAt && !busy) void sync()
    } finally {probing=false}
  }
  function save(next) {
    try {
      next=pruneTasks(next,Date.now())
      const temp=file+'.'+process.pid+'.tmp'
      writeFileSync(temp,JSON.stringify(next),{mode:0o600})
      renameSync(temp,file)
      state=next
      version++
    } catch { throw Error('disk') }
  }
  function view(previous) {
    catchUp()
    const {account,ignoredIds,expiredIds,history,...rest}=state
    const now=Date.now(), rows=visible(now)
    const alarms=state.config.enabled ? alerts(rows,now).map(t=>({id:t.id,level:t.level})) : []
    const revision=hash([version,clientStatus,busy,!!desktopError,rows.map(t=>t.id).join('.'),alarms.map(a=>a.id+a.level).join('.')].join('-'))
    if(previous===revision) return null
    const items=rows.map(t=>({...t,byline:byline(t)}))
    return {...rest,items,revision,alarms,clientStatus,checked,nextCheck:dueCheck(),busy,desktopError,desktopAvailable:process.platform==='win32'}
  }
  function frame() {
    if(!desktop || !desktop.stdin.writable) return
    const data=JSON.stringify({size:state.config.size,items:alerts(visible(),Date.now()).map(
      t=>({id:t.id,level:t.level,title:t.title,due:t.due,byline:byline(t)}))})
    if(lastFrame!==data) {desktop.stdin.write(data+'\n');lastFrame=data}
  }
  function manageDesktop() {
    if(!state.config.enabled || state.config.mode!=='desktop' || closed) {
      const old=desktop
      desktop=null
      desktopError=''
      old?.kill()
      return
    }
    if(desktop) return frame()
    lastFrame=''
    desktopError=''
    const ps=join(process.env.SystemRoot||'C:\\Windows','System32','WindowsPowerShell','v1.0','powershell.exe')
    const child=desktop=spawn(ps,['-NoProfile','-NonInteractive','-STA','-File',fileURLToPath(new URL('desktop.ps1',import.meta.url)),String(process.pid)],{windowsHide:true,stdio:['pipe','pipe','ignore']})
    child.stdin.on('error',()=>{})
    function failed() {
      if(desktop!==child) return
      desktop=null
      desktopError='桌面悬浮球未能运行，已切换至网页提醒。可保存设置重试。'
    }
    child.on('error',failed)
    child.on('exit',failed)
    createInterface({input:child.stdout}).on('line',line=>{
      if(desktop!==child) return
      if(/^IGNORE [a-f0-9]{24}$/.test(line)) {
        try {change({op:'ignore',id:line.slice(7),ignored:true})} catch {}
        return
      }
      if(!line.startsWith('ACK ')) return
      try { change({op:'ack',ids:JSON.parse(line.slice(4))}) } catch {}
    })
    frame()
  }
  async function sync(light=false) {
    if(closed || busy || inspecting || !state.config.enabled) return
    preview=null
    busy=true
    const controller=job=new AbortController()
    const started=Date.now()
    const plan=light ? {checkAt:started} : {checkAt:started,attempt:started}
    try {
      const config={...state.config}
      const offline=config.refresh && ['offline','login'].includes(clientStatus)
      if(light || offline) config.refresh=false
      if(light && state.policy===1) Object.assign(config,{since:state.snapshot,lastMessage:state.lastMessage,account:state.account})
      const {summary:s,entries,messages=[],eligible}=await reader(config,controller.signal)
      if(closed || controller.signal.aborted) return
      if(s.unchanged) {save({...state,...plan});return}
      if(!light) {
        const failed=/^collector_(failed|not_running|login_required|wechat_not_running)$/.test(s.failure||s.warning||'')
        plan.retries=failed?(state.retries||0)+1:0
        plan.retryAt=offline ? started+300000 : failed && plan.retries<=3 ? started+300000*plan.retries : null
      }
      if(!s.result) {
        save({...state,...plan,warning:describe(s.failure),snapshot:s.snapshot || state.snapshot})
        return
      }
      if(state.account && state.account!==s.account) throw Error('account_mismatch')
      const warnings=[]
      if(offline) warnings.push('微信未启动或等待登录，先读取已有快照。')
      if(s.streamed) warnings.push((s.warning==='low_space'?errors.low_space:'上游索引超限，')+'已分段读取完整导出。')
      else if(s.warning) warnings.push(describe(s.warning))
      if(s.stale) warnings.push('快照已过期，后续消息尚未覆盖。')
      if(config.pinned && s.pins===null) warnings.push('缺少置顶标记，无法判断置顶群。')
      if(config.mention && s.has_tags===false) warnings.push('缺少完整提及信息，仅按可用昵称匹配。')
      const foundIds=new Set(entries.map(e=>e.id))
      function current() {
        const old=state.items.filter(t=>!eligible || eligible.has(t.origin) || foundIds.has(t.id))
        const rows=merge(structuredClone(old),structuredClone(entries.filter(t=>!Object.hasOwn(state.expiredIds||{},t.id))),Date.now())
        for(const t of rows) if(state.ignoredIds?.[t.id]) t.ignored=true
        return rows
      }
      const prior=current()
      const blocked=new Set(prior.filter(t=>t.ignored).map(t=>t.origin))
      const toReview=messages.filter(m=>!blocked.has(m.origin) && !state.expiredIds?.[hash('ai'+m.origin)] && (!config.since || m.at>Date.parse(config.since)))
      const ai=await review(prior,toReview,config,controller.signal)
      if(closed || controller.signal.aborted) return
      if(ai.warning) warnings.push(ai.warning)
      const items=applyReview(current(),messages,ai.decisions)
      save({...state,...plan,policy:1,items:merge(items,[],Date.now()),account:s.account,
        last:Date.now(),lastMessage:s.lastMessage,snapshot:s.snapshot,pins:s.pins,
        mentions:s.mentions,warning:warnings.join(' '),aiCalls:ai.calls})
      if(!light && config.refresh && s.captured && !s.stale && (!s.warning || s.streamed && s.warning==='source_limit')) {
        try {
          const info=await (os.storageJob||storageJob)(dir,state.account,state.config,'register',controller.signal,{captured:s.captured})
          if(!closed && !controller.signal.aborted)
            save({...state,space:{total:info.total,count:info.count,checked:Date.now(),failed:!!info.failed}})
        } catch {
          if(!closed && !controller.signal.aborted) save({...state,space:{...state.space,failed:true}})
        }
      }
    } catch(e) {
      if(!controller.signal.aborted) {
        try {save({...state,...plan,warning:describe(e.message)})}
        catch {state.warning=errors.disk}
      }
    } finally {
      if(job===controller) { busy=false; frame() }
    }
  }
  function change(action) {
    catchUp()
    if(inspecting && ['sync','clear','settings','retention'].includes(action.op)) throw Error('busy')
    const next=structuredClone(state)
    let scan=false
    switch(action.op) {
      case 'retention': {
        if(busy) throw Error('busy')
        preview=null
        const {autoClean,keepDays,keepCount,warnGiB}=settings({
          autoClean:action.autoClean,keepDays:action.keepDays,keepCount:action.keepCount,warnGiB:action.warnGiB})
        Object.assign(next.config,{autoClean,keepDays,keepCount,warnGiB})
        break
      }
      case 'settings': {
        const {autoClean,keepDays,keepCount,warnGiB}=state.config
        const c=settings({...action.config,autoClean,keepDays,keepCount,warnGiB})
        const privacy=x=>JSON.stringify([x.ai,x.aiGroups,x.aiDirect,x.aiAll])
        const newPolicy=privacy(c)!==privacy(state.config)
        if(c.enabled && c.ai==='deepseek' && (newPolicy || !state.config.enabled) && action.consent!==true) throw Error('ai_consent')
        if(c.startup!==state.config.startup) os.startup(c.startup)
        const changed=scopeKey(c)!==scopeKey(state.config)
        scan=c.enabled && (changed || !state.config.enabled || newPolicy || c.refresh!==state.config.refresh || c.stream!==state.config.stream)
        if(scan || !c.enabled) {job?.abort();job=null;busy=false}
        if(changed) {
          next.items=[];next.snapshot=null;next.last=null;next.attempt=null;next.warning=''
        }
        next.config=c
        break
      }
      case 'clear':
        preview=null
        if(state.config.startup) os.startup(false)
        job?.abort();job=null;busy=false
        save({config:{...defaults},items:[]})
        manageDesktop()
        return
      case 'sync': void sync(); return
      case 'ack': acknowledge(next.items,action.ids,Date.now());break
      case 'ignore': {
        const t=next.items.find(t=>t.id===action.id)
        if(!t || typeof action.ignored!=='boolean') throw Error('invalid_request')
        t.ignored=action.ignored
        next.ignoredIds??={}
        if(t.ignored) next.ignoredIds[t.id]=t.sent
        else delete next.ignoredIds[t.id]
        break
      }
      case 'edit': {
        const item=next.items.find(t=>t.id===action.id)
        if(!item) throw Error('unknown_item')
        if(typeof action.done==='boolean') {item.done=action.done;delete item.suggestion}
        if(action.dismiss===true) delete item.suggestion
        if(typeof action.title==='string' && action.title.trim()) item.title=action.title.trim().slice(0,320)
        if(action.due===null || Number.isSafeInteger(action.due) && action.due>0 && action.due<4102444800000) {
          item.due=action.due;item.guessed=false;item.ack=0;item.manual=true
          if(item.due) item.notice=false
          delete item.rescheduled
        }
        next.items=merge(next.items,[],Date.now())
        break
      }
      default: throw Error('invalid_request')
    }
    save(next)
    manageDesktop()
    if(scan) { void health(); void sync() }
  }
  let midnightTimer,nextMidnight=0
  function maintain(now) {
    const kept=pruneTasks(state,now)
    if(kept!==state) {
      try {save(kept)} catch {state.warning=errors.disk}
    }
  }
  function catchUp() {
    const now=Date.now()
    if(closed || now<nextMidnight) return
    maintain(now)
    nextMidnight=midnightAfter(now)
    clearTimeout(midnightTimer)
    midnightTimer=setTimeout(catchUp,Math.max(1,nextMidnight-Date.now()))
    midnightTimer.unref()
  }
  function tick() {
    if(closed) return
    catchUp()
    if(!state.config.enabled) return
    maintain(Date.now())
    void health()
    if(!state.attempt || Date.now()-state.attempt>=day) void sync()
    else if(dueCheck() && Date.now()>=dueCheck()) void sync(true)
    frame()
  }
  catchUp()
  manageDesktop()
  if(state.config.enabled && !state.policy && state.snapshot) void sync(true)
  tick()
  const timer=setInterval(tick,10000)
  timer.unref()
  return {view,change,storage,tick,stop() {closed=true;clearInterval(timer);clearTimeout(midnightTimer);job?.abort();manageDesktop()}}
}

export function apply(ctx) {
  let service
  ctx.effect(()=>{
    service=createService(join(home,name))
    try {
      writeFileSync(join(home,name,'runtime.json'),JSON.stringify({
        version:pluginVersion,pid:process.pid,loadedAt:new Date().toISOString()
      }),{mode:0o600})
    } catch {}
    return ()=>service.stop()
  },name)
  for(const path of ['/loopback-wechat/api','/loopback-wechat/icon.png']) {
    ctx.effect(()=>ctx.webServer.register({kind:'exact',path,async handler(req,res) {
      res.setHeader('cache-control','no-store')
      res.setHeader('x-content-type-options','nosniff')
      const deny=code=>{res.statusCode=code;res.end()}
      try {
        const reject=ctx.connection.requestRejection(req)
        if(reject) return deny(403)
        if(path.endsWith('.png')) {
          res.setHeader('cache-control','private, max-age=3600')
          res.setHeader('content-type','image/png')
          return res.end(readFileSync(icon))
        }
        if(!/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(req.headers.host) ||
          req.headers['x-loopback']!=='1' || (req.headers.origin && new URL(req.headers.origin).host!==req.headers.host))
          return deny(403)
        res.setHeader('content-type','application/json; charset=utf-8')
        if(req.method==='POST') {
          if(!req.headers['content-type']?.startsWith('application/json')) return deny(415)
          let body=''
          req.setEncoding('utf8')
          for await(const chunk of req) {
            body+=chunk
            if(body.length>256000) return deny(413)
          }
          const command=JSON.parse(body)
          if(['preview','clean','removeSnapshot'].includes(command.op)) {
            const info=await service.storage(command)
            return res.end(JSON.stringify({...service.view(),storage:info}))
          }
          service.change(command)
        } else if(req.method!=='GET') return deny(405)
        const view=service.view(req.method==='GET'?req.headers['x-loopback-revision']:undefined)
        if(!view) {
          res.statusCode=204;res.end()
        } else res.end(JSON.stringify(view))
      } catch(e) {
        res.statusCode=400
        res.end(JSON.stringify({error:describe(e.message)}))
      }
    }}),name+path)
  }
}
