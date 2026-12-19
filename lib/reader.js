import { existsSync,readFileSync } from 'node:fs'
import { join,dirname,resolve } from 'node:path'
import { fileURLToPath,pathToFileURL } from 'node:url'
import { homedir } from 'node:os'
import { createRequire } from 'node:module'
import { spawn } from 'node:child_process'
import { setPriority,constants as osConstants } from 'node:os'
import { createInterface } from 'node:readline'
import { extract,relevant,hash } from './core.js'
import { candidate } from './review.js'

export const home=process.env.DSH_HOME || join(homedir(),'.dsh')
function upstream() {
  if (process.env.LOOPBACK_WECHAT_PLUGIN) return resolve(process.env.LOOPBACK_WECHAT_PLUGIN)
  try {return dirname(createRequire(import.meta.url).resolve('dsh-better-wechat'))} catch {}
  for(const p of [process.env.DSH_PROFILE,'desktop','web'].filter(Boolean)){
    const dir=join(home,'profiles',p,'node_modules','dsh-better-wechat')
    if(existsSync(join(dir,'package.json'))) return dir
  }
  throw Error('missing')
}
export async function readWeek(config,signal) {
  const pkg=upstream()
  const info=JSON.parse(readFileSync(join(pkg,'package.json'),'utf8'))
  if(info.name!=='dsh-better-wechat'||info.version!=='0.6.0') throw Error('version')
  const bridge=await import(pathToFileURL(join(pkg,'lib','bridge.js')).href)
  const state=bridge.stateDirectory()
  if(!existsSync(join(state,'index.sqlite3'))) throw Error('not_indexed')
  const input={...config,package:pkg,state}
  let entries=[], messages=[], summary
  const eligible=new Set()
  const runtime=join(state,'collector-runtime','Scripts','python.exe')
  const exe=process.env.LOOPBACK_PYTHON || (process.platform==='win32'?(existsSync(runtime)?runtime:'python'):'python3')
  const env={}
  for (const k of ['PATH','Path','PATHEXT','SystemRoot','WINDIR','TEMP','TMP','HOME','USERPROFILE','LOCALAPPDATA','APPDATA','XDG_DATA_HOME','USERNAME','USER','LANG','LC_ALL'])
    if(process.env[k]) env[k]=process.env[k]
  const child=spawn(exe,['-I','-B','-X','utf8',fileURLToPath(new URL('source.py',import.meta.url))],
    {stdio:['pipe','pipe','ignore'],windowsHide:true,env})
  const stop=()=>child.kill()
  if(child.pid) try {setPriority(child.pid,osConstants.priority.PRIORITY_BELOW_NORMAL)} catch {}
  const timeout=setTimeout(stop,1250000)
  const exit=new Promise(resolve=>{
    child.once('error',()=>resolve(-1))
    child.once('close',resolve)
  })
  signal?.addEventListener('abort',stop,{once:true})
  if(signal?.aborted) stop()
  child.stdin.on('error',()=>{})
  child.stdin.end(JSON.stringify(input))
  try {
    for await (const line of createInterface({input:child.stdout,crlfDelay:Infinity})) {
      const data=JSON.parse(line)
      if(data.message) {
        if(!relevant(data.message,config)) continue
        eligible.add(hash(data.message.message_id))
        const tasks=extract(data.message,config)
        entries.push(...tasks)
        const event=candidate(data.message,config,tasks.filter(t=>!t.notice))
        if(event) messages.push(event)
      }
      else summary=data
    }
    const code=await exit
    if(code===-1) throw Error('python')
    if(code!==0 || !summary) throw Error('interrupted')
    return {summary,eligible,entries:summary.result ? entries : [],messages:summary.result ? messages : []}
  } finally {
    clearTimeout(timeout)
    signal?.removeEventListener('abort',stop)
    if(child.exitCode===null) stop()
  }
}

export async function storageJob(dir,account,config,storageAction,signal,extra={}) {
  if(!account) throw Error('storage_account')
  const retention={auto:config.autoClean,days:config.keepDays,minimum:config.keepCount}
  const {summary}=await readWeek({ledger:dir,account,retention,storageAction,...extra},signal)
  if(!summary.storage) throw Error(summary.failure==='busy'?'busy':'storage_unavailable')
  return summary.storage
}
