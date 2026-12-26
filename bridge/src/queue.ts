import { randomUUID } from 'node:crypto'
import type { ComicGenerationRequest, Health, Job, JobEvent } from './contract.js'
import type { ImageFile, UpstreamAdapter } from './upstreamAdapter.js'

type Listener = (event: JobEvent, sequence: number) => void
export class RenderTask {
  readonly job: Job
  readonly files: ImageFile[] = []
  readonly controller = new AbortController()
  private readonly events: JobEvent[] = []
  private readonly listeners = new Set<Listener>()

  constructor(readonly request: ComicGenerationRequest) {
    this.job = {id: randomUUID(), title: request.title, seed: request.seed, status: 'queued',
      progress: 0, stage: 'queued', artifacts: []}
    this.emit('log', 'Queued')
  }

  get terminal() { return this.job.status !== 'queued' && this.job.status !== 'running' }

  subscribe(send: Listener, after: number) {
    this.events.forEach((event, i) => {
      if (i + 1 > after || (this.terminal && i === this.events.length - 1)) send(event, i + 1)
    })
    if (!this.terminal) this.listeners.add(send)
    return () => { this.listeners.delete(send) }
  }

  private emit(type: JobEvent['type'], message: string) {
    const event = { ...this.job, artifacts: [...this.job.artifacts], type, message }
    this.events.push(event)
    for (const send of this.listeners) send(event, this.events.length)
    if (this.terminal) this.listeners.clear()
  }

  private progress(stage: Job['stage'], progress: number) {
    Object.assign(this.job, {stage, progress})
    this.emit('progress', stage)
  }

  cancel() {
    if (this.terminal) return
    this.controller.abort()
    this.job.status = 'cancelled'
    this.emit('cancelled', 'Cancelled')
  }

  async run(adapter: UpstreamAdapter) {
    this.job.status = 'running'
    this.emit('log', adapter.mode === 'mock' ? 'Offline simulator' : 'StoryDiffusion')
    this.progress('id_lock', 5)
    this.progress('attention', 15)
    const {signal} = this.controller
    try {
      for await (const file of adapter.render(this.request, signal)) {
        signal.throwIfAborted()
        const i = this.files.length
        this.files.push(file)
        this.job.artifacts.push({panelId: this.request.panels[i].id, url: `/api/jobs/${this.job.id}/artifacts/${i}`})
        this.progress(`panel_${i + 1}`, 35 + Math.round(44 * (i + 1) / this.request.panels.length))
      }
      signal.throwIfAborted()
      this.progress('typeset', 85)
      this.progress('composite', 95)
      this.job.status = 'completed'
      this.job.progress = 100
      this.emit('complete', 'Page ready')
    } catch {
      if (signal.aborted) return
      this.job.status = 'failed'
      this.job.error = 'Generation failed'
      this.emit('failed', this.job.error)
    }
  }
}

export class RenderQueue {
  readonly tasks = new Map<string, RenderTask>()
  private active = false
  constructor(private readonly adapter: UpstreamAdapter) {}

  health(): Health {
    const statuses = Array.from(this.tasks.values(), t => t.job.status)
    return {status: 'ok', mode: this.adapter.mode, gpu: null, queue: {
      running: statuses.filter(s => s === 'running').length,
      queued: statuses.filter(s => s === 'queued').length, total: statuses.length
    }}
  }

  enqueue(request: ComicGenerationRequest) {
    const task = new RenderTask(request)
    this.tasks.set(task.job.id, task)
    if (!this.active) setImmediate(() => this.drain())
    return task.job
  }

  private async drain() {
    if (this.active) return
    this.active = true
    // Map iterators also visit jobs appended while a previous job is awaiting inference.
    for (const task of this.tasks.values()) {
      if (task.job.status === 'queued') await task.run(this.adapter)
      if (this.tasks.size > 64) {
        const oldest = this.tasks.values().next().value
        if (oldest?.terminal) this.tasks.delete(oldest.job.id)
      }
    }
    this.active = false
  }

  stop() { for (const task of this.tasks.values()) task.cancel() }
}
