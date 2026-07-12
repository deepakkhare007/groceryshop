# Voice-Assisted Kirana Billing & Khata — Project Plan

Status: locked (v1), 2026-07-12.
Owner: founder team.
Scope of this document: the consolidated plan for the MVP + fast-follow, agreed after
the concept-shaping discussion.

---

## 1. Problem Statement

Small kirana shopkeepers in India need a billing + credit-ledger (khata) + inventory
tool that is:

1. Cheaper than incumbents (Vyapar, MyBillBook, Khatabook, BharatPe Buk).
2. Resilient to intermittent internet — a bill must never fail because the network
   is down.
3. Capable of accepting **voice as an accelerator** for adding items and settling
   credit in Hinglish / Hindi / Marathi.
4. GST-invoice capable when the shop opts in.

The commercial **wedge** vs incumbents is **cost + future analytics**: which SKUs
churn, who your best khata customers are, when to reorder atta. Voice is a
supporting differentiator, not the wedge itself.

## 2. Locked Assumptions

| # | Assumption |
|---|------------|
| 1 | **Client platform: PWA** (React + Vite + Workbox + Dexie/IndexedDB). Installable to home screen. Native shell (Capacitor) deferred until we need Bluetooth thermal printer or iOS push. |
| 2 | **Hardware:** shopkeeper's existing Android tablet or phone (₹0 marginal). Chromium-based browser (Chrome or the tablet's default). |
| 3 | **Voice = assistive shortcut,** not primary modality. Touch-first UI. |
| 4 | **Languages:** English, Hindi, Marathi. Configured at shop setup. UI language and voice language(s) selectable independently. |
| 5 | **Deployment mode:** cloud-connected with robust offline cache. Local-server / on-prem variant deferred to v2. |
| 6 | **Messaging:** SMS first (MSG91 or Kaleyra, DLT-registered). WhatsApp Business Platform via BSP (Interakt or Gupshup) as v1.1. Frequency configurable per shop and per customer. |
| 7 | **GST:** supported, toggleable per shop. HSN codes optional per SKU. |
| 8 | **Data ownership:** shopkeeper's. Full export (CSV) at any time. Encryption at rest. |
| 9 | **Funding:** none currently. MVP must be showcase-quality on a shoestring. Monetization begins in v2 (₹99–199/mo subscription tiers + eventual UPI collection take rate). |

## 3. Target User Profile (MVP)

- Neighbourhood kirana store, urban or semi-urban, primarily Maharashtra + Hindi belt.
- 300–1500 SKUs, single billing counter, 1 owner + 0–2 helpers.
- Monthly turnover ₹3–15 lakh. Many have a GSTIN, mostly bill B2C without invoices.
- Comfortable with an Android phone. Types slowly. Runs a paper khata today.
- WiFi at shop or 4G hotspot; power outages 0–4/day, mostly short.

## 4. Functional Scope

### 4.1 MVP (v1.0)

Anything not on this list is **out**.

- Shopkeeper onboarding: shop name, GSTIN (optional), primary language, secondary
  language (for voice), SMS sender ID linkage.
- SKU catalog: name (local script + English), unit (kg / g / piece / litre / ml /
  packet), price, HSN (optional), stock qty, low-stock threshold. Bulk CSV import.
- Billing screen (touch-first):
  - Search-as-you-type in Latin + Devanagari.
  - Recent / favourite SKUs grid.
  - Camera barcode scan (`BarcodeDetector` API + ZXing-JS fallback).
  - Voice-add shortcut: dictate items → parsed to line items with **editable review
    strip** before commit.
  - Quantity/unit edit, discount, tax, total.
  - Settle as cash / UPI-marked-paid, or Add-to-khata.
- Customer directory: name, phone, running balance, last payment. Add on the fly.
- Khata ledger: per-customer line-item history, payments, running balance,
  share/print PDF statement.
- Inventory: stock-in flow (receive, adjust, purchase price), auto stock-out on
  billing, low-stock list.
- Notifications (SMS): bill, khata addition, payment received, weekly reminder.
  Per-shop and per-customer toggles.
- Reports: daily sales, top-10 SKUs, khata outstanding total, customer-wise dues.
- Offline: every action above works offline; syncs when online.
- Export: one-tap CSV of catalog, sales, khata.

### 4.2 v1.1 (fast-follow, still pre-monetization)

- WhatsApp Business Platform via BSP (utility-template bills + reminders).
- Marathi voice (assuming MVP ships with Hindi+English only).
- Multi-user per shop (owner + helper accounts).
- Distributor-invoice photo OCR → stock-in.
- Purchase / expense tracking.

### 4.3 v2.0 (post-pilot — the analytics wedge)

- Customer analytics: dues aging, churn, cohort views.
- Inventory analytics: reorder points, dead stock, distributor performance.
- SKU affinity, seasonal shifts.
- Multi-shop for owners with >1 outlet.
- Optional local-server (Raspberry Pi) variant for shops with poor internet or
  multiple counters.
- Voice-primary mode for power users.

### 4.4 v3+ (scale / monetize)

- Distributor-side integrations (auto-restock).
- UPI collection intent links in reminders with a small take rate.
- Financing / BNPL partnerships (data-driven).

## 5. System Architecture

### 5.1 Topology (MVP — cloud-connected)

```
[Tablet / phone browser: React PWA]
  ├─ IndexedDB (Dexie)       — local source of truth while offline
  ├─ Service Worker (Workbox) — asset caching + background sync
  ├─ Op-log queue             — every mutation captured as an op
  ├─ Voice module             — MediaRecorder → cloud STT
  └─ Notification queue       — outbound SMS/WA payloads

        │  HTTPS (JSON)
        ▼
[Backend on managed cloud]
  ├─ FastAPI service (Python)
  ├─ Postgres (Supabase or managed)
  ├─ Op-log processor + conflict resolver
  ├─ SMS dispatcher            → MSG91 / Kaleyra
  ├─ WhatsApp dispatcher (v1.1) → BSP (Interakt / Gupshup)
  ├─ Object storage            — invoice PDFs, statements
  └─ Analytics jobs (v2)
```

### 5.2 Provisional on-prem story (v2, not built now)

Backend containerised on a Pi 5 (8 GB) with local Postgres. Tablets on shop WiFi
point at the Pi via mDNS. Pi bidirectionally syncs to cloud when internet is up.
Client only needs an API base URL change — no client-side rewrites.

### 5.3 Sync design

- Every mutable entity has a UUIDv7 primary key generated on the client.
- Every write is captured as an operation:
  `{op_id, shop_id, entity_type, entity_id, op_type, payload, client_ts,
    device_id, lamport}`.
- Reads always go to local Dexie.
- Server holds the canonical merge.
- Conflict resolution:
  - **Catalog / SKU edits:** last-writer-wins per field (Lamport-timestamped).
  - **Stock quantities:** apply as **deltas**, never absolute values, so
    concurrent decrements don't clobber.
  - **Bills, payments, customers:** created with client UUIDs — no conflicts.
  - **Deletes:** soft-delete with tombstone; tombstone wins over concurrent edit.
- Every sync round trip is idempotent by `op_id` and resumable.

## 6. Technology Choices

| Layer | Choice | Rationale |
|---|---|---|
| Client framework | React 18 + Vite + TypeScript | Largest hiring pool; mature PWA plugins; fast dev loop. |
| PWA tooling | Workbox via `vite-plugin-pwa` | Standard; handles precache, runtime cache, background sync. |
| Local DB | Dexie.js over IndexedDB | Best-in-class IndexedDB wrapper; typed schema; live queries. |
| UI kit | Tailwind CSS + Radix primitives + shadcn/ui | Fast, accessible, tiny bundle. |
| State | React Query for server state + Zustand for client state | Simple, well-known. |
| Barcode | `BarcodeDetector` API + ZXing-JS fallback | On-device; no third-party service. |
| Voice STT (online) | Sarvam AI (primary), AI4Bharat IndicConformer (secondary), Google STT (fallback) | Best Indic ASR quality; commercial support; cheap (~₹0.50/min). |
| Voice NLU | Rules first (regex + number-word + unit + fuzzy SKU); LLM only on rules miss | Zero API cost for 80% of utterances. |
| Backend | FastAPI (Python 3.11+) | Fast to prototype; strong Pydantic types; adequate async. |
| ORM / migrations | SQLAlchemy 2.0 + Alembic | Standard. |
| Cloud DB | Supabase Postgres (free tier → managed) | Free tier gets MVP to showcase; RLS available if we use Supabase auth. |
| Auth | JWT via own service (simple) or Supabase Auth | TBD in Phase 1; leaning own JWT for portability. |
| Object storage | Supabase Storage (or S3-compat) | PDFs, exports. |
| Hosting — frontend | Vercel / Netlify / Cloudflare Pages (free tier) | Free at pilot scale. |
| Hosting — API | Hetzner CX22 or DO $6 droplet | ₹800/mo. |
| SMS BSP | MSG91 or Kaleyra | DLT-registered India providers. |
| WhatsApp BSP (v1.1) | Interakt or Gupshup | Business verification + template approval built in. |
| Telemetry | Sentry (frontend + backend, free tier), PostHog free tier | Essential for pilot. |
| CI/CD | GitHub Actions → Vercel + `ssh+docker compose` for API | Simple. |

## 7. Hardware BOM (per shop)

| Item | Approx. ₹ | Notes |
|---|---|---|
| Android tablet/phone (existing) | 0 | Recommended MVP acquisition path. |
| Android tablet 8–10", 4 GB RAM (new) | 8,000–15,000 | Only if we supply a device for showcase shops. |
| Bluetooth barcode scanner (optional) | 1,200–2,500 | Camera scan is fine at MVP. |
| BT thermal 58 mm printer (optional) | 1,500–3,000 | Deferred; SMS is the delivery channel at MVP. |
| Power bank / small UPS | 1,000–2,000 | Shopkeeper likely already has one. |
| **Total per shop (bare, existing device)** | **₹0** | |

## 8. Language & Voice Strategy

### Configuration
- **UI language:** English / Hindi / Marathi.
- **Voice primary language:** English / Hindi / Marathi.
- **Voice secondary language:** usually English for code-mix, optional.

SKU search is always bilingual (Devanagari + Latin transliteration) regardless of
UI language.

### Voice pipeline (MVP)
1. Push-to-talk mic button on Bill screen (no always-on).
2. Record ≤8 s audio in WebM/Opus at 16 kHz via `MediaRecorder`.
3. POST to `/api/voice/transcribe` → server calls Sarvam (primary) → AI4Bharat
   (secondary) → Google (fallback).
4. Server returns transcript + a first-pass grammar parse.
5. Client shows a **review strip** ("2 kg cheeni ✎ ✕", "1 pkt Parle-G ✎ ✕").
   Never auto-commit; user must tap Add.

### Grammar parser scope
- Number words: `do`, `dhai`, `paune do`, `saade teen`, `डेढ`, `पाव`, `अर्धा`, and
  Marathi equivalents → floats.
- Units: `kilo`, `kg`, `किलो`, `gram`, `gm`, `ग्राम`, `packet`, `pkt`, `पॅकेट`,
  `piece`, `नग`, `litre`, `लिटर`, `ml`.
- SKU fuzzy match: catalog-scoped Metaphone-Hindi variant + Levenshtein, ranked
  by frequency in the shop's recent bills.

### Non-goals (MVP)
- On-device Indic ASR.
- Free-form conversational voice.
- Voice for anything outside billing.

## 9. Offline-First Design

- `navigator.storage.persist()` requested on first launch.
- Every write is dual-written: (1) domain table, (2) op-log row.
- Sync engine runs:
  - On page visibility gain.
  - On network back-online.
  - On a 30 s interval while foregrounded.
  - Via Background Sync API if the browser supports it.
- Warn banner if op-log > 100 pending ops or age > 24 h.
- Nightly encrypted local backup of op-log to Supabase Storage.

## 10. Messaging Strategy

### MVP: SMS
- BSP: **MSG91 or Kaleyra**. TRAI DLT registration done as part of Phase 0.
- Four templates: `bill_summary`, `khata_added`, `payment_received`, `reminder`.
- Cost ~₹0.15–0.25 per transactional SMS in India.
- Client queues messages locally; backend dispatches when online.

### v1.1: WhatsApp
- Same four templates re-approved as WhatsApp utility templates via BSP.
- Cost ~₹0.11–0.15 + BSP margin per utility msg.
- Shopkeeper never automates their own WhatsApp Business App (ban risk).

### Configurability
- Per-shop toggle of which events trigger a message.
- Reminder cadence: 7 / 15 / 30 days after last payment.
- Per-customer channel preference + opt-out.

## 11. UX Approach

- Touch-first, thumb-reachable, single-hand-usable in landscape.
- Four tabs: **Bill / Khata / Stock / More**.
- Median 5-item transaction: 4 taps + a total.
- Voice mic top-right of Bill tab; subtle but always visible.
- Language toggle in header (persists).
- Explicit "add to khata" vs "mark paid" — no dark patterns; this is the single
  most-frequent decision.
- Print/PDF layouts: A5 and 58 mm thermal-friendly.
- Material 3 defaults via Tailwind + Radix + shadcn/ui.

## 12. Key Risks & Mitigations

| Risk | Severity | Mitigation |
|---|---|---|
| Hinglish/Marathi ASR quality in noisy shops | High | Voice is assistive; review-before-commit UX; Sarvam/AI4Bharat over generic providers; touch always one tap away. |
| Sync bugs cause double-billing or lost khata | Critical | Client-UUIDs, idempotent ops, integration test matrix, shopkeeper-facing reconciliation report. |
| IndexedDB evicted by browser | Medium | `persist()`; aggressive sync-on-visible; op-log backup; warn if pending > 100. |
| Shopkeeper distrusts cloud with sales data | Medium | Export + delete anytime; encryption at rest; on-prem variant planned for v2. |
| SMS costs eat unit economics | Medium | Default cadence = weekly summary; per-txn opt-in with cost warning. |
| DLT template approval delays MVP | Medium | Start registration Phase 0; short generic templates that pass first review. |
| Vyapar/MyBillBook launch voice + analytics before us | High | Analytics data model in MVP; ship v2 analytics fast; use pilot depth as moat. |
| Pilot shops churn because paper works | High | Hand-holding onboarding for first 20 shops; on-site day-shadowing; weekly friction reviews. |
| Play Store / policy risk | N/A | PWA, no store dependency. |
| Bluetooth thermal printer support in browser | Low | Deferred to v1.1/v2 via Capacitor wrapper if needed. |

## 13. Phased Roadmap (by scope, not calendar time)

### Phase 0 — Design & derisk (before large-scale coding)
- 5 in-person kirana shadowing visits.
- Figma flows for Bill / Khata / Stock / voice-review.
- STT bake-off: Sarvam vs AI4Bharat vs Google on 30 recorded utterances per language.
- Grammar-parser prototype tested against 100 dictated bills.
- DLT sender-ID + template registration with chosen SMS BSP.
- Legal: T&C, privacy policy, data-processing addendum.

### Phase 1 — MVP (v1.0) build
See `docs/phase-1-tasks.md` for the concrete task list with acceptance criteria.
Deliverables:
- PWA with all v1.0 features.
- Backend with sync + SMS dispatch + auth.
- Internal alpha on 2 volunteer shops.

### Phase 2 — Pilot (v1.1)
- Marathi voice.
- WhatsApp via BSP.
- OCR distributor invoices.
- Multi-user per shop.
- Pilot with 10–20 unpaid showcase shops.

### Phase 3 — Monetize (v2.0)
- Analytics module.
- Multi-shop.
- Local-Pi variant.
- Subscription: ₹99–199/mo, first shop free 90 days.

### Phase 4 — Scale
- Distributor integrations.
- UPI collection with take rate (primary revenue).
- Financing partnerships.

## 14. Team & Skills Needed

| Role | Coverage | Notes |
|---|---|---|
| React/PWA engineer | 1 strong | Load-bearing MVP role. |
| Backend engineer (FastAPI + Postgres) | 1, can be part-time | Or same person if senior. |
| Product/design (kirana empathy) | 1, part-time | Field visits + Figma. Often founder. |
| Language/NLU tinkerer | 1, part-time | Owns number-word grammar + fuzzy SKU match. |
| Pilot ops | 1, part-time | Onboarding + weekly shopkeeper feedback loop. |

**Bare minimum:** 2–3 senior people can ship the MVP if disciplined about scope.

## 15. Estimated Costs

### One-time (MVP build)

| Item | ₹ |
|---|---|
| Figma / GitHub / Sentry / PostHog (free tiers) | 0 |
| Domain + logo | 2,000 |
| DLT registration + SMS templates | 5,000 |
| Legal: T&C, privacy, DPA | 15,000 |
| Field research travel | 10,000 |
| **One-time cash out** | **~₹32,000** |

### Recurring (per month, at 20 pilot shops)

| Item | ₹/mo |
|---|---|
| Supabase free tier | 0 |
| Vercel / Cloudflare Pages free tier | 0 |
| API VM (Hetzner CX22 or DO $6) | 800 |
| Sarvam STT (20 × 15 min/day × 30d × ₹0.50/min) | 4,500 |
| SMS (20 × ~150 msg/mo × ₹0.20) | 600 |
| Sentry / PostHog / misc | 0 |
| Domain / email | 200 |
| **Total at 20 shops** | **~₹6,100** |

Per-shop marginal cost at MVP: **~₹300/month**, dominated by STT.
Target subscription: **₹99–199/mo** in v2 → healthy margin once STT is amortised
or partially replaced with on-device fallback.

## 16. Open Questions / Deferred Decisions

- Auth: own JWT vs Supabase Auth (decide in Phase 1 first sprint).
- Which specific SMS BSP: MSG91 vs Kaleyra (needs a call with both).
- Which STT: Sarvam vs AI4Bharat as primary (needs a bake-off in Phase 0).
- Brand name + Play Store / domain name (needs to be picked before public URL).
- Legal entity choice for shopkeeper contracts / data-processing agreements.
