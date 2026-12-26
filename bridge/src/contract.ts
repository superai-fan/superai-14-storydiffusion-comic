export type ComicLayout = 'grid_2x2' | 'strip_1x4' | 'book_2page' | 'drama_9x16'
export interface StoryPanelInput {
  id: string
  scenePrompt: string
  dialogueCaption: string
  cameraShot: 'wide' | 'medium' | 'closeup' | 'dramatic'
}
export interface ComicGenerationRequest {
  title: string
  characterTag: string
  characterPrompt: string
  styleName: string
  layout: ComicLayout
  sa32: number
  sa64: number
  idLength: number
  numSteps: number
  guidanceScale: number
  seed: number
  negativePrompt?: string
  panels: StoryPanelInput[]
}
export interface Preset {
  id: string
  name: string
  request: ComicGenerationRequest
}
export interface Health {
  status: 'ok'
  mode: 'mock' | 'proxy'
  gpu: null
  queue: { queued: number; running: number; total: number }
}
export type JobStatus = 'queued' | 'running' | 'completed' | 'failed' | 'cancelled'
export interface Job {
  id: string
  title: string
  seed: number
  status: JobStatus
  progress: number
  stage: 'queued' | 'id_lock' | 'attention' | `panel_${number}` | 'typeset' | 'composite'
  artifacts: {panelId: string; url: string}[]
  error?: string
}
export interface JobEvent extends Job {
  type: 'log' | 'progress' | 'complete' | 'failed' | 'cancelled'
  message: string
}
