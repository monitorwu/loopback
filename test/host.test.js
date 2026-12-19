import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync, rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {Readable} from 'node:stream'

// Load the adapter only after redirecting the DSH home for this test process.
test('宿主路由只在通过 DSH 校验后处理本机请求', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'loopback-host-'))
  const previous = process.env.DSH_HOME
  const dispose = []
  t.after(() => {
    for (const close of dispose.reverse()) close()
    if (previous === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = previous
    rmSync(dir, {recursive: true, force: true})
  })
  process.env.DSH_HOME = dir
  const {apply} = await import('../lib/index.js')
  const routes = new Map()
  apply({
    effect(fn) { dispose.push(fn()) },
    webServer: {register({path, handler}) {
      routes.set(path, handler)
      return () => routes.delete(path)
    }},
    connection: {requestRejection(req) { return req.rejected }}
  })
  async function send({path = 'api', method = 'GET', headers, rejected = false, body = ''} = {}) {
    const req = Object.assign(Readable.from([body]), {
      method, rejected,
      headers: {host:'localhost:9000', 'x-loopback':'1', 'content-type':'application/json', ...headers}
    })
    const res = {
      statusCode: 200, headers: {},
      setHeader(key, value) { this.headers[key] = value },
      end(data) { this.body = data }
    }
    await routes.get('/loopback-wechat/' + path)(req, res)
    return res
  }
  for (const opts of [
    {rejected:true}, {rejected:true, path:'icon.png'},
    {headers:{host:'example.invalid'}}, {headers:{'x-loopback':undefined}},
    {headers:{origin:'http://localhost:9001'}}
  ]) {
    const rejected = await send(opts)
    assert.equal(rejected.statusCode, 403)
    assert.equal(rejected.body, undefined)
  }
  assert.equal((await send({method:'DELETE'})).statusCode, 405)
  assert.equal((await send({method:'POST', headers:{'content-type':'text/plain'}})).statusCode, 415)
  assert.equal((await send({method:'POST', body:'x'.repeat(256001)})).statusCode, 413)
  const response = await send({headers:{origin:'http://localhost:9000'}})
  assert.equal(response.statusCode, 200)
  assert.equal(response.headers['cache-control'], 'no-store')
  const view = JSON.parse(response.body)
  assert.equal(view.config.enabled, false)
  assert.equal(view.config.ai, 'off')
  for (const key of ['account','ignoredIds','expiredIds']) assert.ok(!(key in view))
  assert.equal((await send({headers:{'x-loopback-revision':view.revision}})).statusCode, 204)
  const icon = await send({path:'icon.png'})
  assert.equal(icon.headers['content-type'], 'image/png')
  assert.equal(icon.body.subarray(1,4).toString(), 'PNG')
})

test('云端分析没有范围或确认时，拒绝保存并且不调用读取器', async t => {
  const {createService} = await import('../lib/index.js')
  const dir = mkdtempSync(join(tmpdir(), 'loopback-consent-'))
  let reads = 0
  const svc = createService(dir, async () => {
    reads++
    return {summary:{result:true, account:'fictional'}, entries:[]}
  })
  t.after(() => {
    svc.stop()
    rmSync(dir, {recursive:true, force:true})
  })
  const config = {enabled:true, direct:true, refresh:false, ai:'deepseek'}
  const settings = {op:'settings', config}
  assert.throws(() => svc.change({...settings, consent:true}), /ai_scope/)
  config.aiDirect = true
  assert.throws(() => svc.change(settings), /ai_consent/)
  assert.equal(svc.view().config.ai, 'off')
  assert.equal(reads, 0)
  svc.change({...settings, consent:true})
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(reads, 1)
  config.aiGroups = '虚构工作组'
  assert.throws(() => svc.change(settings), /ai_consent/)
  assert.deepEqual(svc.view().config.aiGroups, [])
  assert.equal(reads, 1)
})
