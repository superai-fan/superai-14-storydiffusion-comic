import type { ComicGenerationRequest, ComicLayout, StoryPanelInput } from './contract.js'

export class BadRequest extends Error {}

export function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new BadRequest()
  return value as Record<string, unknown>
}
export function text(value: unknown, optional = false): string {
  if (typeof value !== 'string' || (!optional && !value.trim())) throw new BadRequest()
  return value
}
function range(value: unknown, min: number, max: number, integer = false): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max ||
      (integer && !Number.isSafeInteger(value))) throw new BadRequest()
  return value
}
function choice<T extends string>(value: unknown, choices: readonly T[]): T {
  const match = choices.find(v => v === value)
  if (!match) throw new BadRequest()
  return match
}

// Copy only contract fields, never editor state or settings, into the queue and preset store.
export function generation(input: unknown): ComicGenerationRequest {
  const v = object(input)
  if (!Array.isArray(v.panels) || !v.panels.length || v.panels.length > 32) throw new BadRequest()
  const panels = v.panels.map((item): StoryPanelInput => {
    const p = object(item)
    return {
      id: text(p.id), scenePrompt: text(p.scenePrompt), dialogueCaption: text(p.dialogueCaption, true),
      cameraShot: choice(p.cameraShot, ['wide', 'medium', 'closeup', 'dramatic'] as const)
    }
  })
  if (new Set(panels.map(p => p.id)).size !== panels.length) throw new BadRequest()
  return {
    title: text(v.title), characterTag: text(v.characterTag), characterPrompt: text(v.characterPrompt),
    styleName: text(v.styleName),
    layout: choice<ComicLayout>(v.layout, ['grid_2x2','strip_1x4','book_2page','drama_9x16']),
    sa32: range(v.sa32, 0, 1), sa64: range(v.sa64, 0, 1), idLength: range(v.idLength, 1, 4, true),
    numSteps: range(v.numSteps, 15, 50, true), guidanceScale: range(v.guidanceScale, 1, 15),
    seed: range(v.seed, -1, Number.MAX_SAFE_INTEGER, true),
    negativePrompt: v.negativePrompt === undefined ? undefined : text(v.negativePrompt, true), panels
  }
}

export function batch(input: unknown): ComicGenerationRequest[] {
  const items = Array.isArray(input) ? input : object(input).jobs
  if (!Array.isArray(items) || !items.length || items.length > 32) throw new BadRequest()
  return items.map(generation)
}
