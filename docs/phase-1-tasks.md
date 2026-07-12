# Phase 1 (MVP v1.0) — Task Breakdown

Each task lists **deliverable** and **acceptance criteria**. Order suggests a
dependency-respecting build path; parallelism is possible where indicated.

Legend:
- FE = frontend (React PWA)
- BE = backend (FastAPI)
- FS = full-stack (both)
- OPS = ops / infra / non-code

---

## Track A — Foundations (do first, block everything else)

### A1. Repo & tooling [OPS]
- Deliverable: monorepo with `web/` (Vite + React + TS + PWA plugin) and
  `api/` (FastAPI + Poetry/pip). Root README + CONTRIBUTING.
- Acceptance:
  - `pnpm --filter web dev` starts a Vite dev server.
  - `uvicorn app.main:app --reload` starts the API.
  - GitHub Actions runs `lint + typecheck + test` on PR.

### A2. Domain data model & op-log schema [FS]
- Deliverable: shared TypeScript types + Pydantic schemas for `Shop`, `User`,
  `Sku`, `Customer`, `Bill`, `BillItem`, `KhataEntry`, `Payment`, `StockMovement`,
  `Notification`, `Operation`.
- Acceptance:
  - Types match between FE (Dexie schema) and BE (SQLAlchemy models).
  - Op-log entity has: `op_id (UUIDv7)`, `shop_id`, `entity_type`, `entity_id`,
    `op_type ∈ {create, update, delete, delta}`, `payload (jsonb)`, `client_ts`,
    `server_ts`, `device_id`, `lamport`.
  - Migration `001_init.sql` applied cleanly to a fresh Postgres.

### A3. Auth [FS]
- Deliverable: phone-OTP login (SMS via BSP). JWT (15 min) + refresh token
  (30 d). Multi-device supported.
- Acceptance:
  - `POST /auth/otp/request` sends OTP via MSG91.
  - `POST /auth/otp/verify` returns JWT pair.
  - `/auth/refresh` rotates the refresh token.
  - Frontend persists tokens in IndexedDB (not localStorage) and refreshes
    transparently.

### A4. Base UI shell [FE]
- Deliverable: React app with 4 tabs (Bill / Khata / Stock / More), Tailwind +
  Radix + shadcn/ui, dark/light, language switcher (en / hi / mr) with stub
  translations.
- Acceptance:
  - Passes Lighthouse PWA audit (installable, offline-ready, HTTPS).
  - Tab navigation is thumb-reachable in landscape at 8–10" viewport.
  - Language switch persists across reloads.

---

## Track B — Sync engine (parallel with C after A2)

### B1. FE op-log queue [FE]
- Deliverable: every mutation dual-writes (domain table + op-log). A background
  sync worker drains the queue.
- Acceptance:
  - Given 10 offline mutations, all appear in the op-log with monotonic Lamport
    clocks.
  - `navigator.storage.persist()` requested on first launch; warning shown if
    denied.
  - Sync worker runs on: visibility gain, online event, 30 s interval, Background
    Sync API where supported.

### B2. BE ingest endpoint [BE]
- Deliverable: `POST /sync/push` accepts a batch of ops, applies idempotently by
  `op_id`, and returns applied ids + server-assigned `server_ts`.
- Acceptance:
  - Replaying the same batch is a no-op (idempotency test).
  - Delta ops on `stock_qty` compose correctly across two devices in a
    concurrent-write integration test.
  - Tombstone semantics: delete beats concurrent update.

### B3. BE pull endpoint [BE]
- Deliverable: `GET /sync/pull?since=<server_ts>` returns ops the caller hasn't
  seen for their shop.
- Acceptance:
  - Cursor-based pagination stable under concurrent writes.
  - Auth-scoped: user can only pull ops for shops they belong to.
  - SSE variant `/sync/subscribe` streams ops (nice-to-have; behind a feature
    flag).

### B4. FE reconciler [FE]
- Deliverable: applies pulled ops to Dexie tables using the same conflict rules
  as the server.
- Acceptance:
  - Given a corpus of 500 synthetic ops mixed across two clients, both clients
    converge to identical Dexie state after `pull → apply → push` cycles.

---

## Track C — Catalog, Billing, Khata (main product surface)

### C1. SKU catalog CRUD [FE + BE]
- Deliverable: list / create / edit / delete SKUs. Bulk CSV import.
- Acceptance:
  - CSV import of 1,000 SKUs completes < 5 s on a mid-range tablet.
  - Search-as-you-type in Latin + Devanagari (test with `cheeni` and `चीनी`).
  - Low-stock threshold visible on the SKU row.

### C2. Customer directory [FE + BE]
- Deliverable: list / add / edit customers with phone, running balance,
  last-payment date.
- Acceptance:
  - Adding a customer during billing takes ≤ 2 taps + name/phone entry.
  - Balance auto-derived from bills + payments (never stored as truth).

### C3. Billing screen [FE]
- Deliverable: add line items via search, favourite grid, barcode scan.
  Quantity / unit editable. Discount, tax, total. Settle as cash / UPI-marked /
  add-to-khata.
- Acceptance:
  - Median 5-item bill: ≤ 4 taps + total.
  - Barcode scan works on Android Chrome via `BarcodeDetector` and falls back to
    ZXing-JS elsewhere.
  - Settling a bill produces: `Bill`, `BillItem[]`, `StockMovement[]` (out), and
    either a `Payment` or a `KhataEntry`.

### C4. Khata ledger [FE + BE]
- Deliverable: per-customer view of bills, payments, running balance.
  Share/print PDF statement.
- Acceptance:
  - PDF statement renders offline via `pdf-lib` (bundled fonts include Devanagari).
  - Statement shareable via native share API on Android.

### C5. Inventory stock-in [FE + BE]
- Deliverable: stock-in flow (receive from distributor). Purchase price
  captured. Adjusts stock delta.
- Acceptance:
  - Stock-in produces a `StockMovement` (in) op that composes with subsequent
    stock-out deltas.
  - Cost of goods field populates the `avg_purchase_price` on the SKU (weighted
    average).

### C6. Reports (MVP set) [FE]
- Deliverable: daily sales total, top-10 SKUs, khata outstanding total,
  customer-wise dues.
- Acceptance:
  - All reports work offline against Dexie.
  - Dates filterable; sensible defaults (today, this week, this month).

---

## Track D — Voice (can start after C1)

### D1. Voice recording [FE]
- Deliverable: push-to-talk button, `MediaRecorder` capture (WebM/Opus, 16 kHz
  mono, ≤ 8 s), waveform indicator, cancel button.
- Acceptance:
  - Mic permission requested with a friendly rationale sheet on first use.
  - Recording auto-cuts at silence (≥1.5 s) or 8 s hard cap.

### D2. STT proxy [BE]
- Deliverable: `POST /voice/transcribe` accepts audio + language hints, calls
  Sarvam (primary) → AI4Bharat (secondary) → Google (fallback), returns
  transcript + confidence + provider used.
- Acceptance:
  - Provider fallback triggers on 5xx / timeout in ≤ 2 s.
  - Audio bytes are not persisted beyond the request unless a per-shop
    `voice_logging_opt_in` flag is set.

### D3. Grammar parser [FS]
- Deliverable: rules-based parser that converts a transcript into `[{sku_id,
  qty, unit}]`. Handles number words, mixed script, and fuzzy SKU match.
- Acceptance:
  - Golden test set of 100 utterances (Hindi + English + code-mix) → ≥ 80 %
    exact-match parse.
  - Unknown SKUs return a "did you mean" list rather than failing.
  - Runs both server-side (in the `/voice/transcribe` response) and client-side
    (for offline nicety on the next iteration).

### D4. Review strip UI [FE]
- Deliverable: after transcription, a horizontally scrollable strip of chips per
  item ("2 kg cheeni ✎ ✕"). Only committed on tapping Add.
- Acceptance:
  - Editing a chip lets the user change qty, unit, and SKU inline.
  - No auto-commit path exists — verified by test.

---

## Track E — Messaging (parallel with C after A3)

### E1. DLT / template registration [OPS]
- Deliverable: TRAI DLT registered on the chosen SMS BSP, four templates
  approved: `bill_summary`, `khata_added`, `payment_received`, `reminder`.
- Acceptance: template IDs stored in `messaging_templates` table.

### E2. SMS dispatcher [BE]
- Deliverable: worker that drains a `notifications` queue and sends via the BSP.
- Acceptance:
  - Idempotent by notification `id`.
  - Failures backoff (1m → 5m → 30m) and stop at 5 attempts.
  - Delivery receipts (where BSP provides them) update status.

### E3. Notification config UI [FE]
- Deliverable: per-shop toggle of which events fire messages; per-customer
  channel preference + opt-out.
- Acceptance: config changes sync via the op-log like any other entity.

---

## Track F — Ship + Ops (last, but plan early)

### F1. Onboarding + shop setup wizard [FE + BE]
- Deliverable: 5-step wizard (shop name, GSTIN, language, mic test, first 3
  SKUs).
- Acceptance: A cold user with a fresh browser can complete setup and record a
  first bill in ≤ 10 minutes.

### F2. Export + backup [FE + BE]
- Deliverable: one-tap CSV export of catalog / sales / khata. Nightly encrypted
  op-log backup to object storage.
- Acceptance:
  - Export completes offline for the last 30 days of data.
  - Backup succeeds daily; restore path documented and tested.

### F3. Telemetry + crash reporting [FS]
- Deliverable: Sentry (both apps), PostHog (frontend). Event taxonomy documented.
- Acceptance:
  - Every mutating action fires a PostHog event.
  - Crash reports include shop id, device id, and last 10 ops.

### F4. Deploy pipeline [OPS]
- Deliverable: GitHub Actions → Vercel (frontend) + `ssh` + `docker compose`
  (API on Hetzner). Preview envs on PRs.
- Acceptance: main branch auto-deploys to production; PR opens a preview URL.

### F5. Alpha with 2 shops [OPS]
- Deliverable: two friendly shopkeepers onboarded; weekly feedback log.
- Acceptance: 2 weeks of production usage with zero double-billing incidents and
  a written list of frictions.

---

## Cross-cutting: definition of done for MVP

- All MVP acceptance criteria above pass.
- A shopkeeper can install to home screen and use the app cold-start offline
  for a full business day, then reconnect and sync without data loss.
- Lighthouse: Performance ≥ 85, PWA ≥ 100, Accessibility ≥ 90.
- Docs: user-facing quickstart (Hindi + English), internal ops runbook,
  incident-response checklist.
