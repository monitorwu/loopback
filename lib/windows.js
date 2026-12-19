import {execFile,execFileSync} from 'node:child_process'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {promisify} from 'node:util'
const exe=join(process.env.SystemRoot||'C:\\Windows','System32','WindowsPowerShell','v1.0','powershell.exe')
const args=['-NoProfile','-NonInteractive','-File',fileURLToPath(new URL('windows.ps1',import.meta.url))]
export function startup(enable) {
  if(process.platform!=='win32') throw Error('startup')
  try {
    execFileSync(exe,[...args,enable?'Enable':'Disable'],{windowsHide:true,timeout:10000,stdio:'ignore'})
  } catch {throw Error('startup')}
}
export async function probe() {
  if(process.platform!=='win32') return 'unknown'
  try {
    const {stdout}=await promisify(execFile)(exe,[...args,'Probe'],{windowsHide:true,timeout:8000})
    const code=stdout.trim()
    return ['offline','running','login','ready'].includes(code)?code:'unknown'
  } catch {return 'unknown'}
}
