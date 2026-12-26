import type { ComicGenerationRequest, Health, Job, JobEvent, Preset } from '../../bridge/src/contract'
export type { Health, Job, JobEvent, Preset } from '../../bridge/src/contract'

export const bridge = 'http://127.0.0.1:8787'

async function api<T>(path: string, method = 'GET', payload?: unknown, signal?: AbortSignal): Promise<T> {
  const timeout = AbortSignal.timeout(10000)
  const response = await fetch(`${bridge}/api${path}`, {
    method, signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    headers: payload === undefined ? {} : {'Content-Type': 'application/json'},
    body: JSON.stringify(payload)
  })
  if (!response.ok) throw new Error(`Bridge HTTP ${response.status}`)
  return response.json()
}

export const client = {
  health: (signal?: AbortSignal) => api<Health>('/health', 'GET', undefined, signal),
  presets: () => api<Preset[]>('/presets'),
  savePreset: (name: string, request: ComicGenerationRequest) => api<Preset>('/presets', 'POST', {name, request}),
  deletePreset: (id: string) => api<{id:string}>(`/presets/${encodeURIComponent(id)}`, 'DELETE'),
  jobs: () => api<Job[]>('/jobs'),
  job: (id: string) => api<Job>(`/jobs/${encodeURIComponent(id)}`),
  submit: (request: ComicGenerationRequest) => api<Job>('/jobs', 'POST', request),
  cancel: (id: string) => api<Job>(`/jobs/${encodeURIComponent(id)}/cancel`, 'POST'),
  batch: (jobs: ComicGenerationRequest[]) => api<{jobIds:string[]}>('/batch', 'POST', {jobs})
}

export async function renderLive(request: ComicGenerationRequest, signal: AbortSignal, update: (e: JobEvent) => void) {
  // Let an in-flight POST return its ID even if Stop was clicked, so it can be cancelled.
  const {id} = await client.submit(request)
  try {
    signal.throwIfAborted()
    return await new Promise<Job>((resolve, reject) => {
      const events = new EventSource(`${bridge}/api/jobs/${encodeURIComponent(id)}/events`)
      function close() {
        events.close()
        signal.removeEventListener('abort', stop)
      }
      function stop() { close(); reject(new Error('Live render interrupted')) }
      signal.addEventListener('abort', stop, {once:true})
      events.onerror = stop
      for (const type of ['log','progress','complete','failed','cancelled']) {
        events.addEventListener(type, event => {
          try {
            const data: JobEvent = JSON.parse((event as MessageEvent).data)
            if (data.id !== id) return stop()
            if (type === 'failed' || type === 'cancelled') return stop()
            if (type !== 'complete') return update(data)
            if (data.artifacts.length !== request.panels.length) return stop()
            close()
            resolve(data)
          } catch { stop() }
        })
      }
    })
  } catch (error) {
    void client.cancel(id).catch(() => {})
    throw error
  }
}
