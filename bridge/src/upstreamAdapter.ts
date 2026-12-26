// Powered by HVision-NKU/StoryDiffusion (Apache-2.0), gradio_app_sdxl_specific_id_low_vram.py
import { readFile } from 'node:fs/promises'
import { setTimeout as wait } from 'node:timers/promises'
import type { ComicGenerationRequest, Health } from './contract.js'

const styles = new Map([
  ['Comic Book', 'Comic book'], ['Noir Graphic Novel', 'Black and White Film Noir'],
  ['Watercolor Storybook', 'Digital/Oil Painting'], ['Cyberpunk Ink', 'Comic book'],
  ['Ghibli Pastel', 'Japanese Anime']
])
const line = (s: string) => s.replace(/[\r\n#]+/g, ' ').trim()

export function gradioInputs(r: ComicGenerationRequest) {
  const tag = `[${r.characterTag.replace(/^\[|\]$/g, '')}]`
  const tagged = (s: string) => line(s).includes(tag) ? line(s) : `${tag} ${line(s)}`
  const scenes = r.panels.map(p => `${tagged(p.scenePrompt)}, ${p.cameraShot} shot #${line(p.dialogueCaption)}`)
  // process_generation takes positional arguments. Leave typesetting to the editable canvas.
  return [
    'Unstable', 'Only Using Textual Description', null, r.numSteps, styles.get(r.styleName) ?? r.styleName,
    0.5, 20, r.guidanceScale, r.seed, r.sa32, r.sa64, Math.min(r.idLength, scenes.length),
    tagged(r.characterPrompt), r.negativePrompt ?? '', scenes.join('\n'),
    r.layout === 'drama_9x16' ? 1024 : 768, r.layout === 'book_2page' ? 1024 : 768,
    'No typesetting (default)', 'Inkfree.ttf', ''
  ]
}

async function checked(url: string, options: RequestInit) {
  const response = await fetch(url, { ...options, redirect: 'error' })
  if (!response.ok || !response.body) throw new Error('Upstream request failed')
  return response
}

// Gradio 4.22 /call returns cumulative galleries. Only the final gallery is in page order.
async function gallery(endpoint: string, r: ComicGenerationRequest, signal: AbortSignal): Promise<unknown[]> {
  const submitted = await checked(endpoint, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({data: gradioInputs(r)}), signal
  })
  const {event_id: id} = await submitted.json() as {event_id: string}
  if (!id || typeof id !== 'string') throw new Error('Missing event id')
  const result = await checked(`${endpoint}/${encodeURIComponent(id)}`, {signal})
  const reader = result.body!.getReader()
  const decoder = new TextDecoder()
  let pending = ''
  try {
    while (true) {
      const {value, done} = await reader.read()
      if (done) throw new Error('Incomplete gallery')
      pending += decoder.decode(value, {stream: true})
      const events = pending.split(/\r?\n\r?\n/)
      pending = events.pop()!
      for (const event of events) {
        if (/^event: *error/m.test(event)) throw new Error('Generation failed')
        if (!/^event: *complete/m.test(event)) continue
        const data = event.split(/\r?\n/).filter(s => s.startsWith('data:')).map(s => s.slice(5)).join('\n')
        const images = JSON.parse(data)?.[0]
        if (!Array.isArray(images) || images.length !== r.panels.length) throw new Error('Missing panels')
        return images
      }
    }
  } finally {
    await reader.cancel().catch(() => {})
  }
}

export interface ImageFile { bytes: Buffer; type: string }

export class UpstreamAdapter {
  readonly mode: Health['mode']
  private readonly base: string
  constructor(baseUrl: string, private readonly stepMs: number) {
    this.base = baseUrl.trim().replace(/\/+$/, '')
    this.mode = this.base ? 'proxy' : 'mock'
  }

  async *render(request: ComicGenerationRequest, cancel: AbortSignal): AsyncGenerator<ImageFile> {
    if (!this.base) {
      const theme = Math.abs(request.seed) % 3
      for (let i = 0; i < request.panels.length; i++) {
        await wait(this.stepMs, undefined, {signal: cancel})
        const path = new URL(`../../src/art/${theme}-${i % 6 + 1}.webp`, import.meta.url)
        yield {bytes: await readFile(path, {signal: cancel}), type: 'image/webp'}
      }
      return
    }
    const signal = AbortSignal.any([cancel, AbortSignal.timeout(15 * 60_000)])
    const images = await gallery(`${this.base}/call/process_generation`, request, signal)
    for (const item of images) {
      // Never follow arbitrary URLs returned in gallery metadata. Fetch only from the configured host.
      const path = (item as {image?: {path?: string}})?.image?.path
      if (!path || typeof path !== 'string') throw new Error('Invalid gallery item')
      const file = await checked(`${this.base}/file=${encodeURIComponent(path)}`, {signal})
      const type = file.headers.get('content-type')?.split(';')[0]
      if (!type || !['image/png','image/webp','image/jpeg'].includes(type)) throw new Error('Invalid image')
      yield {bytes: Buffer.from(await file.arrayBuffer()), type}
    }
  }
}
