import { createHash } from 'node:crypto'

export const hour = 3600000, day = 24 * hour
export const defaults = {
  enabled: false, direct: true, all: true, pinned:true, mention:true, groups: [], aliases: [],
  refresh: true, stream: true, mode: 'web', size: 64,
  startup:false, checkMinutes:30, ai:'off', aiDirect:false, aiGroups:[], aiAll:false,
  autoClean:true, keepDays:7, keepCount:2, warnGiB:5
}
export function settings(input) {
  const c = {...defaults}
  c.autoClean=input.autoClean!==false
  for(const [key,max,min] of [['keepDays',90,1],['keepCount',10,2],['warnGiB',100,1]]) {
    if(Number.isInteger(+input[key])) c[key]=Math.min(max,Math.max(min,+input[key]))
  }
  for (const key of ['enabled','direct','all','refresh','stream']) c[key] = input[key] === true
  c.startup = process.platform==='win32' && c.enabled && input.startup===true
  c.pinned=input.pinned!==false
  c.mention=input.mention!==false
  c.checkMinutes = [0,15,30,60,120].includes(+input.checkMinutes) ? +input.checkMinutes : 30
  if(['local','deepseek'].includes(input.ai)) c.ai=input.ai
  c.aiDirect=c.direct && input.aiDirect===true
  c.aiAll=c.all && input.aiAll===true
  for (const key of ['groups','aliases','aiGroups']) {
    c[key] = [...new Set(String(input[key] ?? '').split(/[,，、\n]/).map(x => x.trim().replace(/^@/, '')).filter(Boolean))].slice(0,100)
  }
  c.mode = input.mode === 'desktop' && process.platform === 'win32' ? 'desktop' : 'web'
  c.size = Math.min(120, Math.max(40, Math.round(+input.size || 64)))
  if(c.ai==='deepseek' && (!c.aiDirect && !c.aiGroups.length && !c.aiAll)) throw Error('ai_scope')
  if (c.enabled && !(c.direct || c.all || c.pinned || c.mention || c.groups.length || c.aliases.length)) throw Error('empty_scope')
  return c
}
export function scopeKey(c) {
  return JSON.stringify([c.direct,c.all,c.groups,c.aliases,c.pinned,c.mention])
}
const cn = '零一二三四五六七八九'
function number(x) {
  if (/^\d+$/.test(x)) return +x
  if (x === '两') return 2
  if (!x.includes('十')) return cn.indexOf(x)
  const [a,b] = x.split('十')
  return (a ? cn.indexOf(a) : 1)*10 + (b ? cn.indexOf(b) : 0)
}

// Calendar calculations stay in UTC+8 even on a computer set to another zone.
export function deadline(text, sent) {
  const base = Date.parse(sent), date = new Date(base + 8*hour)
  const after = text.match(/(\d{1,3})\s*(小时|分钟|天)(?:之?内|后)/)
  if (after) return {due:base + +after[1]*({小时:hour,分钟:60000,天:day}[after[2]])}
  let y=date.getUTCFullYear(), m=date.getUTCMonth(), d=date.getUTCDate()
  const absolute = text.match(/(?<!\d)(?:(20\d\d)[年./-])?(\d{1,2})[月/-](\d{1,2})(?:日|号)?(?!\d)/)
    || text.match(/(?<!\d)(?:(20\d\d)\.)?(\d{1,2})\.(\d{1,2})(?:日|号|前|截止)/)
  const relative = text.match(/大后天|后天|后晚|明天|明早|明晚|明日|今天|今日|今晚|今早/)
  const week = text.match(/(下下|下|本|这)?(?:周|星期|礼拜)([一二三四五六日天])/)
  const dom = text.match(/(?<!\d)(\d{1,2})[日号]/)
  let offset = 0
  if (absolute) {
    m=+absolute[2]-1
    y=absolute[1] ? +absolute[1] : y + (date.getUTCMonth()===11 && m===0 ? 1:0)
    d=+absolute[3]
  } else if (relative) {
    offset = relative[0].startsWith('大') ? 3 : relative[0].startsWith('后') ? 2 : relative[0].startsWith('明') ? 1 : 0
  } else if (week) {
    offset = '一二三四五六日天'.indexOf(week[2].replace('天','日')) - (date.getUTCDay()+6)%7
    offset += week[1]==='下下' ? 14 : week[1]==='下' || (!week[1] && offset<0) ? 7 : 0
  } else if (dom) d=+dom[1]
  const clock = text.match(/(?<!\d)(\d{1,2}|[零一二两三四五六七八九十]{1,3})(?:[:：](\d{2})|[点时](半|一刻|三刻|\d{1,2}|[一二三四五六七八九十]{1,3})?分?)(?!\d)/)
  const midnight = Date.UTC(y,m,d)
  if (new Date(midnight).getUTCMonth()!==m || m<0 || m>11 || !d) return {}
  if (!clock && !(absolute || relative || week || dom)) return {}
  if (!clock && /上午|下午|傍晚|中午|早上|明早|今早|下班|放学|凌晨/.test(text)) return {}
  let h=clock ? number(clock[1]) : 23
  const mins=clock ? (clock[2] ? +clock[2] : ({半:30,一刻:15,三刻:45}[clock[3]] ?? number(clock[3] || '0'))) : 59
  if (clock && h<12 && /下午|晚上|傍晚|今晚|明晚|后晚|晚间|中午|晚\s*\d/.test(text)) h+=12
  if (clock && h===12 && /凌晨|午夜/.test(text)) h=0
  if (h>24 || h<0 || mins>59 || mins<0 || h===24 && mins!==0) return {}
  const due = midnight + offset*day + (h-8)*hour + mins*60000
  return {due, guessed: !clock || (!absolute && !relative && !week && !dom)}
}

export function tagOf(m,c) {
  if(m.kind!=='group' || m.sender_label==='我') return ''
  if(c.mention && m.mention) return '@我'
  if(c.all && m.everyone) return '@所有人'
  if(m.directed || !/[@＠]/.test(m.text)) return ''
  const text=m.text.normalize('NFKC')
  const at = x => text.includes('@'+x.normalize('NFKC')) && text.split('@'+x.normalize('NFKC')).slice(1).some(s=>!s || /^(?:[\s,.:;!?、。@]|请|麻烦|记得|今天|明天|后天|本周|下周)/.test(s))
  if(c.mention && c.aliases.some(at)) return '@我'
  return c.all && ['所有人','全体成员','全体','all'].some(at) ? '@所有人' : ''
}
export function relevant(m, c) {
  if (m.sender_label==='我') return false
  if (m.kind!=='group') return c.direct && ['private','friend'].includes(m.kind)
  if(tagOf(m,c)) return true
  if(m.directed || m.muted!==false) return false
  if (!(c.pinned && m.pinned) && !c.groups.includes(m.conversation_label) && !c.groups.includes(m.conversation_id)) return false
  return !/(?:^|\s)[@＠][^\s@]+/.test(m.text)
}
const action = /提交|交齐|交上|上交|交作业|交表|交给|交费|报送|报备|汇报|上传|发[给我到下群一]|发送|转发|发来|提供|整理|收集|准备|完成|处理|跟进|落实|确认|回复|反馈|答复|检查|核对|核实|修改|更新|补充|补交|补齐|审核|审批|签字|签收|签[到退]|打卡|填[写好表报一下]|登记|缴[费纳]|支付|报名|参加|出席|到场|开会|参会|集合|带上|记得|别忘|务必|麻烦|请你|请大家|帮我|需要你|请于|请在|截止|截至|ddl\b|deadline|due by|please (?:send|submit|review)/i
const closed = /无需|不用|不必|取消了?|已(?:经)?(?:交|提交|完成|处理|发送|收到|填|确认|结束|截止|解决)|搞定了|发完了|完成了|我来|我负责|我会|我明天|我今天/
export const hash = value=>createHash('sha256').update(value).digest('hex').slice(0,24)
export function extract(m,c) {
  if (!relevant(m,c)) return []
  const results=[]
  const parts=m.text.normalize('NFKC').split(/[；;。\n]+/).map(s=>s.trim()).filter(Boolean)
  const shared = parts.length>1 && parts.filter(s=>deadline(s,m.time).due).length===1 ? deadline(m.text,m.time) : {}
  for (const [i,line] of parts.entries()) {
    if (closed.test(line) || !action.test(line) || /^(?:好的?|收到|确认|已阅|谢谢)[!！.～~]*$/.test(line)) continue
    if (parts.length>1 && /^(?:截止(?:时间)?|截至|ddl)\s*[:为]/i.test(line) && parts.some(s=>s!==line && action.test(s))) continue
    const plain=line.replace(/^(?:@[^\s,，。:]+?\s+)+/,'').replace(/\s+/g,' ')
    const compact=plain.replace(/^(?:(?:请)?[于在]?)?(?:20\d\d[年\/-])?\d{1,2}[月\/-]\d{1,2}[日号]?\s*\d{1,2}:\d{2}\s*(?:之?前|截止)[,，:\s]*/,'')
    const title=(compact.length>=3 ? compact:plain).slice(0,320)
    if (title.length<3) continue
    const parsed=deadline(line,m.time)
    const {due=null,guessed=false}=parsed.due ? parsed : shared
    const id=hash(m.message_id+':'+i)
    results.push({id,title,due,guessed,thread:hash(m.conversation_id||m.conversation_label),origin:hash(m.message_id),source:m.conversation_label,sender:m.sender_label,
      kind:m.kind,sent:Date.parse(m.time),done:false,ack:0})
  }
  const tag=tagOf(m,c)
  if(tag) {
    for(const t of results) t.tag=tag
    if(!results.length) results.push({id:hash('notice:'+m.message_id),origin:hash(m.message_id),tag,notice:true,
      thread:hash(m.conversation_id||m.conversation_label),title:m.text.trim().slice(0,600),source:m.conversation_label,
      sender:m.sender_label,kind:m.kind,sent:Date.parse(m.time),due:null,done:false,ack:0})
  }
  return results
}
export function byline(t) {
  const name=value=>String(value??'').replace(/\s+/g,' ').trim()
  const direct=t.kind==='friend'||t.kind==='private'
  const source=name(t.source)
  const sender=name(t.sender)||(direct&&source)||'未知'
  const who='发信人 '+sender
  if(direct) return who+' · 私聊'
  if(t.kind==='group'||t.tag) return who+' · 群聊 '+(source||'群名未知')
  // Older records have no conversation kind. Keep the label without guessing.
  return source&&source!==sender ? who+' · 来自 '+source : who
}
export function recent(t,now) {
  return t.sent>now-7*day && t.sent<=now
}
export function visibleAt(t,now) {
  return recent(t,now) && (!t.due || t.due>now-48*hour)
}
// Deadlines use UTC+8 throughout the plugin. Monday at any time -> Wednesday 00:00.
export function midnightAfter(now, days=1) {
  return (Math.floor((now+8*hour)/day)+days)*day-8*hour
}

// Keep only IDs and dates for deduplication until the message leaves the weekly window.
// An @ entry can also be a live task. Expiring that tab must never cancel the task.
export function pruneTasks(state,now) {
  const expiredIds={}, history={}, ignoredIds={}, items=[]
  let changed=false
  for(const [id,sent] of Object.entries(state.expiredIds||{})) {
    if(recent({sent},now)) expiredIds[id]=sent
    else changed=true
  }
  for(const [id,record] of Object.entries(state.history||{})) {
    if(recent(record,now)) history[id]=record
    else changed=true
  }
  for(const [id,sent] of Object.entries(state.ignoredIds||{})) {
    if(recent({sent},now)) ignoredIds[id]=sent
    else changed=true
  }
  for(const t of state.items) {
    const id=t.id
    if(!recent(t,now) || Object.hasOwn(expiredIds,id)) {changed=true;continue}
    const previous=history[id]||{}
    const status=t.ignored?'ignored':t.done?'done':undefined
    const clearAt=status ? (previous.status===status ? previous.clearAt : midnightAfter(now,2)) : undefined
    // Legacy records have no entry timestamp. Give them the full grace period on upgrade.
    const mentionUntil=previous.mentionUntil ?? (t.tag ? midnightAfter(now,2) : undefined)
    if(status!==previous.status || mentionUntil!==previous.mentionUntil) {
      if(status || mentionUntil) history[id]={sent:t.sent,status,clearAt,mentionUntil}
      else delete history[id]
      changed=true
    }
    items.push(t)
  }
  // Also expire temporarily filtered items so that a later sync cannot revive them.
  for(const [id,h] of Object.entries(history)) {
    if(h.clearAt<=now) {
      expiredIds[id]=h.sent
      delete ignoredIds[id]
      delete history[id]
      changed=true
    }
  }
  const kept=[]
  for(const t of items) {
    const id=t.id
    const hideMention=history[id]?.mentionUntil<=now
    if(Object.hasOwn(expiredIds,id) || !visibleAt(t,now) ||
        (hideMention && t.notice && !t.done && !t.ignored)) {
      expiredIds[id]=t.sent
      delete ignoredIds[id]
      delete history[id]
      changed=true
      continue
    }
    if(hideMention && t.tag) {
      const {tag,...task}=t
      kept.push(task)
      changed=true
    } else kept.push(t)
  }
  return changed ? {...state,items:kept,expiredIds,ignoredIds,history} : state
}
export function merge(previous, found, now) {
  const entries = new Map(previous.map(t=>[t.id,t]))
  for(const t of found) {
    const old=entries.get(t.id)
    if(!old) entries.set(t.id,t)
    else Object.assign(old,{thread:t.thread,origin:t.origin,tag:t.tag,
      kind:t.kind||old.kind,sender:t.sender||old.sender,source:t.source||old.source})
  }
  return [...entries.values()].filter(t=>recent(t,now))
    .sort((a,b)=>(a.due||Infinity)-(b.due||Infinity) || b.sent-a.sent)
}
export function stage(t, now) {
  if(t.done || t.ignored || !recent(t,now) || !t.due || t.due<=now) return 0
  return [1,12,24].find(h=>t.due-now<=h*hour) || 0
}
export function alerts(items, now) {
  return items.flatMap(t=>{
    const level=stage(t,now)
    return level && (!t.ack || level<t.ack) ? [{...t,level}] : []
  })
}
export function acknowledge(items, ids, now) {
  for (const t of items) if (ids[t.id] && ids[t.id]===stage(t,now)) t.ack=ids[t.id]
}
