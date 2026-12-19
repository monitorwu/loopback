import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

const source=readFileSync(new URL('../lib/client.js',import.meta.url),'utf8')

test('网页悬浮层向宿主透传空白处交互，抽屉和悬浮球保留自身交互',()=>{
  assert.match(source,/if\(overlay\) el\.style\.pointerEvents='none'/)
  assert.match(source,/\.ball\{[^}]*pointer-events:auto/)
  assert.match(source,/\.drawer\{[^}]*pointer-events:auto/)
  assert.match(source,/\.browse\{[^}]*overflow-y:auto;touch-action:pan-y/)
  assert.match(source,/const pageSize=20/)
})

test('完整待办面板仍提供查看、完成确认和页面关闭入口',()=>{
  assert.match(source,/action\('open','查看全部待办/)
  assert.match(source,/action\('done','确认完成'/)
  assert.match(source,/if\(op==='done'\) return await request\(\{op:'edit',id,done:!item\.done\}\)/)
  assert.match(source,/action\('close','收起'/)
})

test('主面板与抽屉可回到全部待办第一页，返回时不触发同步',()=>{
  assert.equal(source.split('$'+'{homeButton}').length-1,2)
  assert.match(source,/action\('home',.*返回主页/)
  const home=source.slice(source.indexOf('function returnHome()'),source.indexOf('function closeDrawer()'))
  assert.match(home,/dataset\.dirty.*confirm\(/)
  assert.match(home,/page='';tab=5;index=0;savedScroll=0/)
  assert.match(home,/paint\(true\)/)
  assert.doesNotMatch(home,/request\(/)
})
