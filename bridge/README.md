# StoryComic local bridge

Node 22+: `npm install && npm run build && npm start` from `bridge/`. The server listens only on `http://127.0.0.1:8787`. Use `npm test -- --run` for the ephemeral-port HTTP tests.

Without `UPSTREAM_BASE_URL`, Live exercises the real queue with deterministic illustrations from `../src/art/`. Set that environment variable to the trusted root URL of a running StoryDiffusion `gradio_app_sdxl_specific_id_low_vram.py` (Gradio 4.22) to enable text-only generation. Proxy errors fail the job, never substitute mock art. The adapter uses `/call/process_generation`, fetches the final ordered gallery from `/file=...` and leaves editable captions and page composition to the studio. The request contract does not carry portrait files. Cancellation stops the queue task and aborts upstream HTTP; GPU interruption depends on the upstream worker.

- POST `/api/jobs` with a `ComicGenerationRequest` from `src/contract.ts`. GET `/api/jobs` returns an array; GET `/api/jobs/:id` and POST `/api/jobs/:id/cancel` return a `Job`.
- POST `/api/batch` with `{ "jobs": [...] }` or a nonempty array. All requests are validated before enqueue; response: `{ "jobIds": [...] }`. Limit: 32 jobs per batch, 32 panels per job, 1 MiB per request.
- GET `/api/jobs/:id/events` streams named `log`, `progress`, `complete`, `cancelled`, `failed` events with JSON `JobEvent` snapshots. Replays from `Last-Event-ID` and closes on terminal events. Artifact URLs are bridge-relative.
- POST `/api/presets` accepts `{ name, request }` or a generation request. GET returns an array. DELETE `/api/presets/:id` removes one.
- GET `/api/health` reports configured mode, queue counts and `gpu: null` (no hardware probe). Jobs, images and presets are in memory; old jobs expire as the queue grows beyond 64. Export results before restarting.

Powered by StoryDiffusion (https://github.com/HVision-NKU/StoryDiffusion)
Licensed under the Apache License, Version 2.0.
Desktop Studio UI & Bridge Layer © SuperAI Studio.
