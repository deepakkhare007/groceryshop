# kirana-api

FastAPI + Postgres backend for the kirana PWA.

## Stack

- FastAPI + Pydantic v2
- SQLAlchemy 2.0 (async) + asyncpg
- Alembic for migrations
- python-jose for JWTs

## Getting started

```bash
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
alembic revision --autogenerate -m "init"
alembic upgrade head
uvicorn app.main:app --reload
```

Or with Docker Compose (see `../docker-compose.yml` at the repo root when
Phase 1 track F4 lands).

## Endpoints

| Method | Path | Purpose |
|---|---|---|
| GET | `/health` | liveness |
| POST | `/auth/otp/request` | request phone OTP (stub) |
| POST | `/auth/otp/verify` | verify OTP, return JWT pair |
| POST | `/sync/push` | apply a batch of client ops idempotently |
| GET  | `/sync/pull?since=<ms>` | pull ops the client hasn't seen |
| POST | `/voice/transcribe` | STT proxy (Sarvam → AI4Bharat → Google) |
| GET  | `/messaging/queue` | inspect outbound notification queue |

## Layout

```
app/
├─ main.py             # FastAPI factory
├─ config.py           # Pydantic settings (KIRANA_ env prefix)
├─ db.py               # AsyncSession + Base
├─ models/             # SQLAlchemy models (domain + op-log)
├─ schemas/            # Pydantic wire schemas
├─ routes/             # HTTP routers
└─ sync/engine.py      # Op-log application + conflict resolution
alembic/               # Migrations
```

## Sync semantics

Every mutation the client makes is captured as an `Operation` and pushed as a
batch. The server applies each op in Lamport order:

- `create` — upsert with `ON CONFLICT DO UPDATE`.
- `update` — last-writer-wins per field.
- `delete` — soft-delete tombstone (wins over concurrent updates).
- `delta` — additive numeric composition (`stock_qty` primarily).

Idempotency is by `op_id`. Replaying the same op is a no-op. See
`app/sync/engine.py` for the full projection logic.

## What's stubbed

- OTP dispatch (Phase 1 A3): currently logs, accepts hard-coded `000000`.
- STT provider calls (Phase 1 D2): endpoint returns a stub response.
- Notification worker (Phase 1 E2): endpoint reads the queue but no dispatcher
  yet.
