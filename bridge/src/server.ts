import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { randomUUID } from 'node:crypto'
import { pathToFileURL } from 'node:url'
import type { Preset } from './contract.js'
import { BadRequest, batch, generation, object, text } from './validation.js'
import { RenderQueue, type RenderTask } from './queue.js'
import { UpstreamAdapter } from './upstreamAdapter.js'

async function body(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > 1024 * 1024) throw new BadRequest()
    chunks.push(chunk)
  }
  try { return JSON.parse(Buffer.concat(chunks).toString()) }
  catch { throw new BadRequest() }
}

function json(res: ServerResponse, value: unknown, status = 200) {
  res.writeHead(status, {'Content-Type': 'application/json; charset=utf-8'})
  res.end(JSON.stringify(value))
}

function stream(res: ServerResponse, task: RenderTask, lastId: number) {
  res.writeHead(200, {'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform', 'X-Accel-Buffering': 'no'})
  res.flushHeaders()
  const heartbeat = setInterval(() => res.write(': keepalive\n\n'), 15000)
  const unsubscribe = task.subscribe((event, sequence) => {
    res.write(`id: ${sequence}\nevent: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`)
    if (task.terminal && event.status === task.job.status) res.end()
  }, lastId)
  res.once('close', () => { clearInterval(heartbeat); unsubscribe() })
}

export interface BridgeOptions { port?: number; upstreamBaseUrl?: string; stepMs?: number }
export function createBridge(options: BridgeOptions = {}) {
  const adapter = new UpstreamAdapter(options.upstreamBaseUrl ?? process.env.UPSTREAM_BASE_URL ?? '', options.stepMs ?? 350)
  const queue = new RenderQueue(adapter)
  const presets = new Map<string, Preset>()

  async function handle(req: IncomingMessage, res: ServerResponse) {
    const origin = req.headers.origin
    // Opaque origins (including sandboxed pages) are not trusted local frontends.
    if (origin !== undefined && !/^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(origin)) {
      return json(res, {error: 'Origin not allowed'}, 403)
    }
    if (origin) res.setHeader('Access-Control-Allow-Origin', origin)
    res.setHeader('Vary', 'Origin')
    res.setHeader('Cache-Control', 'no-store')
    if (req.method === 'OPTIONS') {
      res.writeHead(204, {'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Last-Event-ID'})
      return res.end()
    }
    const path = req.url?.split('?')[0] ?? ''
    const route = `${req.method} ${path}`
    if (route === 'GET /api/health') return json(res, queue.health())
    if (route === 'GET /api/presets') return json(res, [...presets.values()])
    if (route === 'POST /api/presets') {
      const input = object(await body(req))
      const request = generation(input.request ?? input)
      const preset = {id: randomUUID(), name: text(input.name ?? request.title), request}
      presets.set(preset.id, preset)
      return json(res, preset, 201)
    }
    const remove = /^DELETE \/api\/presets\/([^/]+)$/.exec(route)
    if (remove && presets.delete(remove[1])) return json(res, {id: remove[1]})
    if (route === 'GET /api/jobs') return json(res, Array.from(queue.tasks.values(), task => task.job))
    if (route === 'POST /api/jobs') return json(res, queue.enqueue(generation(await body(req))), 201)
    if (route === 'POST /api/batch') {
      const requests = batch(await body(req))
      return json(res, {jobIds: requests.map(request => queue.enqueue(request).id)}, 201)
    }
    const match = /^\/api\/jobs\/([^/]+)(?:\/(cancel|events|artifacts\/(\d+)))?$/.exec(path)
    const task = match && queue.tasks.get(match[1])
    if (match && task) {
      if (req.method === 'POST' && match[2] === 'cancel') {
        task.cancel()
        return json(res, task.job)
      }
      if (req.method === 'GET') {
        if (!match[2]) return json(res, task.job)
        if (match[2] === 'events') return stream(res, task, Number(req.headers['last-event-id']) || 0)
        const file = task.files[Number(match[3])]
        if (file) {
          res.writeHead(200, {'Content-Type': file.type, 'X-Content-Type-Options': 'nosniff'})
          return res.end(file.bytes)
        }
      }
    }
    return json(res, {error: 'Not found'}, 404)
  }

  const server = createServer((req, res) => {
    handle(req, res).catch(error => {
      if (res.headersSent) return res.destroy()
      if (error instanceof BadRequest) return json(res, {error: 'Invalid request'}, 400)
      json(res, {error: 'Internal error'}, 500)
    })
  })
  server.once('close', () => queue.stop())
  return server
}

export function startBridge(options: BridgeOptions = {}) {
  return createBridge(options).listen(options.port ?? 8787, '127.0.0.1')
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  startBridge().once('listening', () => console.log('StoryComic bridge listening on http://127.0.0.1:8787'))
}
