import { afterEach, expect, it, vi } from 'vitest'
import { RenderTask } from '../src/queue.js'

it('rejects malformed bodies and invalid contract fields without mutating either store', async () => {
  const {get,post} = await setup()
  for (const path of ['/jobs','/batch','/presets']) {
    for (const body of ['', '{"title":', 'null']) {
      const response = await get(path,{method:'POST',headers:{'Content-Type':'application/json'},body})
      expect(response.status).toBe(400)
      expect(await response.json()).toEqual({error:'Invalid request'})
    }
  }
  for (const patch of [{panels:[input.panels[0],input.panels[0]]},{seed:0.5},{idLength:5},{title:' '},{layout:'other'}]) {
    expect((await post('/jobs',{...input,...patch})).status).toBe(400)
  }
  expect((await post('/presets',{name:'',request:input})).status).toBe(400)
  for (const path of ['/jobs','/presets']) expect(await (await get(path)).json()).toEqual([])
})

it('returns JSON 404 for absent job, stream, artifact, cancel and preset IDs', async () => {
  const {get} = await setup()
  for (const [method,path] of [['GET','/jobs/no-job'],['GET','/jobs/no-job/events'],['GET','/jobs/no-job/artifacts/0'],
    ['POST','/jobs/no-job/cancel'],['DELETE','/presets/no-preset']]) {
    const response = await get(path,{method})
    expect(response.status).toBe(404)
    expect(await response.json()).toEqual({error:'Not found'})
  }
})

it('allows loopback origins on errors and preflights but blocks opaque and lookalike origins', async () => {
  const {get} = await setup()
  for (const origin of ['http://localhost:5173','http://127.0.0.1:8787','http://[::1]:5173']) {
    const response = await get('/jobs/missing',{headers:{origin}})
    expect(response.headers.get('access-control-allow-origin')).toBe(origin)
    expect(response.headers.get('vary')).toBe('Origin')
    const preflight = await get('/presets/missing',{method:'OPTIONS',headers:{origin}})
    expect(preflight.headers.get('access-control-allow-methods')).toContain('DELETE')
    expect(preflight.headers.get('access-control-allow-headers')).toContain('Content-Type')
  }
  for (const origin of ['null','http://localhost.example','https://example.org']) {
    const response = await get('/jobs',{method:'POST',headers:{origin},body:JSON.stringify(input)})
    expect(response.status).toBe(403)
    expect(response.headers.has('access-control-allow-origin')).toBe(false)
  }
  expect(await (await get('/jobs')).json()).toEqual([])
})

it('releases the SSE listener and heartbeat on disconnect, then cancels exactly once', async () => {
  const {get,post} = await setup(30000)
  const {id} = await (await post('/jobs',input)).json()
  const path = `/jobs/${id}`
  const subscribe = RenderTask.prototype.subscribe
  const released = vi.fn()
  const timers = vi.spyOn(globalThis,'setInterval')
  const cleared = vi.spyOn(globalThis,'clearInterval')
  vi.spyOn(RenderTask.prototype,'subscribe').mockImplementation(function(this: RenderTask, send, after) {
    const unsubscribe = subscribe.call(this,send,after)
    return () => { unsubscribe(); released() }
  })
  try {
    const reader = (await get(`${path}/events`)).body!.getReader()
    await reader.read()
    const timerIndex = timers.mock.calls.findIndex(([,ms])=>ms===15000)
    expect(timerIndex).toBeGreaterThanOrEqual(0)
    await reader.cancel()
    await vi.waitFor(()=>expect(released).toHaveBeenCalledOnce())
    expect(cleared).toHaveBeenCalledWith(timers.mock.results[timerIndex].value)
    expect(await (await get(path)).json()).toMatchObject({status:'running'})
    const connected = await get(`${path}/events`)
    for (let i=0;i<2;i++) expect(await (await post(`${path}/cancel`)).json()).toMatchObject({status:'cancelled'})
    const updates = events(await connected.text())
    expect(updates.filter(e=>e.type==='cancelled')).toHaveLength(1)
    expect(updates.at(-1)?.type).toBe('cancelled')
    await vi.waitFor(()=>expect(released).toHaveBeenCalledTimes(2))
    expect((await (await get('/health')).json()).queue).toMatchObject({running:0,queued:0})
  } finally { vi.restoreAllMocks() }
})

import { once } from 'node:events'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { startBridge } from '../src/server.js'
import type { ComicGenerationRequest, JobEvent } from '../src/contract.js'

const input: ComicGenerationRequest = {
  title: 'Orbit', characterTag: 'Hero', characterPrompt: 'red scarf', styleName: 'Comic Book',
  layout: 'grid_2x2', sa32: 0.4, sa64: 0.6, idLength: 2, numSteps: 35, guidanceScale: 5, seed: 42,
  panels: ['clouds','rooftop'].map((scenePrompt, i) => ({
    id: `p${i}`, scenePrompt, dialogueCaption: 'Hi', cameraShot: 'wide'
  }))
}
const servers: Server[] = []
async function address(server: Server) {
  servers.push(server)
  await once(server, 'listening')
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`
}
afterEach(async () => {
  for (const server of servers.reverse()) {
    const closed = once(server, 'close')
    server.close()
    server.closeAllConnections()
    await closed
  }
  servers.length = 0
})
async function setup(stepMs = 30, upstreamBaseUrl = '') {
  const base = await address(startBridge({port: 0, stepMs, upstreamBaseUrl}))
  const get = (path: string, options?: RequestInit) => fetch(`${base}/api${path}`, options)
  const post = (path: string, body?: unknown) => get(path, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body)})
  return {base, get, post}
}
function events(text: string): JobEvent[] {
  return text.split('\n').filter(s => s.startsWith('data: ')).map(s => JSON.parse(s.slice(6)))
}

it('reports queue health and permits the local frontend preflight', async () => {
  const {get} = await setup()
  expect(await (await get('/health')).json()).toMatchObject({status:'ok',mode:'mock',queue:{queued:0,running:0,total:0}})
  const origin = 'http://localhost:5173'
  const res = await get('/jobs', {method:'OPTIONS',headers:{origin}})
  expect(res.status).toBe(204)
  expect(res.headers.get('access-control-allow-origin')).toBe(origin)
  expect((await get('/jobs/missing/events')).status).toBe(404)
})

it('stores contract fields only and deletes presets', async () => {
  const {get,post} = await setup()
  const saved = await post('/presets', {name:'Sample',request:{...input,theme:2}})
  expect(saved.status).toBe(201)
  const {id} = await saved.json()
  expect(await (await get('/presets')).json()).toEqual([{id,name:'Sample',request:input}])
  expect((await get(`/presets/${id}`,{method:'DELETE'})).status).toBe(200)
  expect(await (await get('/presets')).json()).toEqual([])
  expect((await get(`/presets/${id}`,{method:'DELETE'})).status).toBe(404)
})

it('rejects bad JSON, empty or partly invalid batches without enqueueing any jobs', async () => {
  const {get,post} = await setup()
  expect((await get('/jobs',{method:'POST',body:'{'})).status).toBe(400)
  expect((await post('/jobs',{...input,panels:[]})).status).toBe(400)
  for (const body of [null,{},[],{jobs:[]},{jobs:[input,{...input,sa64:2}]},[input,{...input,panels:[{}]}]]) {
    expect((await post('/batch',body)).status).toBe(400)
  }
  expect(await (await get('/jobs')).json()).toEqual([])
})

it('serializes a batch, cancels running and waiting jobs, and continues the queue', async () => {
  const {get,post} = await setup(150)
  const res = await post('/batch',{jobs:[input,input,input]})
  expect(res.status).toBe(201)
  const {jobIds} = await res.json()
  expect(new Set(jobIds).size).toBe(3)
  const [first, second, third] = jobIds.map((id:string)=>`/jobs/${id}`)
  expect((await (await get('/health')).json()).queue).toMatchObject({running:1,queued:2})
  for (const job of [second,first]) {
    expect(await (await post(`${job}/cancel`)).json()).toMatchObject({status:'cancelled'})
    expect(events(await (await get(`${job}/events`)).text()).at(-1)?.type).toBe('cancelled')
  }
  expect(events(await (await get(`${third}/events`)).text()).at(-1)?.type).toBe('complete')
  expect(await (await get('/jobs')).json()).toMatchObject([{status:'cancelled'},{status:'cancelled'},{status:'completed'}])
})

it('delivers logs before completion, survives disconnect and replays ordered panels and composite', async () => {
  const {base,get,post} = await setup(100)
  const response = await post('/jobs',input)
  expect(response.status).toBe(201)
  const {id} = await response.json()
  const path = `/jobs/${id}`
  const stream = await get(`${path}/events`)
  expect(stream.headers.get('content-type')).toContain('text/event-stream')
  const reader = stream.body!.getReader()
  const first = new TextDecoder().decode((await reader.read()).value)
  expect(first).toContain('event: log')
  expect(first).not.toContain('event: complete')
  await reader.cancel()
  const resumed = await get(`${path}/events`, {headers:{'Last-Event-ID':'1'}})
  const text = await resumed.text()
  expect(text).not.toMatch(/^id: 1$/m)
  expect(text).toContain('event: complete')
  const updates = events(text)
  expect(updates.filter(e=>e.type==='progress').map(e=>e.stage)).toEqual(['id_lock','attention','panel_1','panel_2','typeset','composite'])
  expect(updates.at(-1)).toMatchObject({progress:100,status:'completed',type:'complete'})
  const job = await (await get(path)).json()
  expect(job.artifacts).toMatchObject([{panelId:'p0'},{panelId:'p1'}])
  const image = await fetch(base+job.artifacts[0].url)
  expect(image.headers.get('content-type')).toBe('image/webp')
  expect((await image.arrayBuffer()).byteLength).toBeGreaterThan(0)
  expect(await (await post(`${path}/cancel`)).json()).toEqual(job)
})

it('maps to StoryDiffusion Gradio, serves the returned images and never simulates proxy failures', async () => {
  let args: unknown[] = []
  let fail = false
  const upstream = await address(createServer(async (req,res) => {
    if (fail) { res.writeHead(503); return res.end() }
    if (req.url === '/call/process_generation') {
      let body = ''
      for await (const chunk of req) body += chunk
      args = JSON.parse(body).data
      return res.end(JSON.stringify({event_id:'test'}))
    }
    if (req.url === '/call/process_generation/test') {
      res.writeHead(200,{'Content-Type':'text/event-stream'})
      res.write('event: generating\ndata: [[]]\n\nevent: comp')
      return res.end('lete\ndata: [[{"image":{"path":"/a.png"}},{"image":{"path":"/b.png"}}]]\n\n')
    }
    res.writeHead(200,{'Content-Type':'image/png'})
    res.end(req.url)
  }).listen(0,'127.0.0.1'))
  const {base,get,post} = await setup(0,upstream)
  expect(await (await get('/health')).json()).toMatchObject({mode:'proxy'})
  async function run() {
    const {id} = await (await post('/jobs',input)).json()
    return events(await (await get(`/jobs/${id}/events`)).text()).at(-1)!
  }
  const result = await run()
  expect(result.type).toBe('complete')
  expect(args.slice(3,15)).toEqual([35,'Comic book',0.5,20,5,42,0.4,0.6,2,'[Hero] red scarf','',
    '[Hero] clouds, wide shot #Hi\n[Hero] rooftop, wide shot #Hi'])
  expect(await (await fetch(base+result.artifacts[1].url)).text()).toBe('/file=%2Fb.png')
  fail = true
  expect(await run()).toMatchObject({status:'failed',type:'failed',artifacts:[]})
})
