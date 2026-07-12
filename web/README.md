# @kirana/web

React + Vite + TypeScript PWA — voice-assisted kirana billing & khata.

## Stack

- React 18 + React Router
- Vite + `vite-plugin-pwa` (Workbox)
- Dexie.js over IndexedDB (local source of truth while offline)
- TanStack Query for server state, Zustand for client state
- Vitest for unit tests

## Getting started

```bash
pnpm install    # or npm install / yarn
pnpm dev        # Vite dev server on http://localhost:5173
```

The dev server proxies `/api/*` to `http://localhost:8000` (see `vite.config.ts`).
Start the FastAPI backend in `../api` alongside it.

## Layout

```
src/
├─ App.tsx                 # 4-tab shell (Bill / Khata / Stock / More)
├─ api/client.ts           # Typed API client
├─ db/schema.ts            # Dexie schema (domain + op-log)
├─ pages/                  # One file per tab; scaffolds only
├─ storage/persist.ts      # navigator.storage.persist()
├─ sync/
│  ├─ opLog.ts             # recordOp(), device id, Lamport
│  ├─ syncEngine.ts        # push/pull loop
│  └─ useSyncStatus.ts     # UI hook
├─ voice/
│  ├─ parser.ts            # Rules-based Hinglish/Marathi grammar parser
│  ├─ parser.test.ts       # Golden test seed
│  └─ recorder.ts          # MediaRecorder wrapper
└─ index.css / main.tsx
```

## What's built

- **Sync scaffolding:** dual-write op-log design, push/pull loop with retry on
  visibility/online.
- **Voice scaffolding:** grammar parser with number-word + unit + Devanagari
  support, seed test suite. Recorder wrapping `MediaRecorder`.
- **PWA:** `vite-plugin-pwa` + Workbox with `NetworkFirst` runtime cache for
  `/api/*`.
- **Persistence:** requests `navigator.storage.persist()` on boot.

## What's stubbed

- Every page component is a placeholder — the Phase 1 tracks in
  `../docs/phase-1-tasks.md` fill these in.
- Auth flow (Phase 1 track A3) is not yet wired.

## Acceptance targets (see docs/phase-1-tasks.md)

- Lighthouse: Performance ≥ 85, PWA ≥ 100, Accessibility ≥ 90.
- Cold-start offline usable for a full business day, sync clean on reconnect.
