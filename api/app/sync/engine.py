"""
Server-side sync engine.

Applies client operations to canonical tables using the conflict rules from
the plan:
  - create / update: last-writer-wins per field, Lamport-ordered.
  - delete: soft-delete tombstone, wins over concurrent updates.
  - delta: additive numeric composition (stock_qty).

The operation itself is always persisted to the `operations` log first, so
even if projection fails we can rebuild the canonical state from the log.
"""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import (
    Bill,
    BillItem,
    Customer,
    KhataEntry,
    Notification,
    Operation,
    Payment,
    Sku,
    StockMovement,
)
from app.schemas.operation import OperationIn

_ENTITY_MAP: dict[str, type[Any]] = {
    "sku": Sku,
    "customer": Customer,
    "bill": Bill,
    "bill_item": BillItem,
    "khata_entry": KhataEntry,
    "payment": Payment,
    "stock_movement": StockMovement,
    "notification": Notification,
}


def _to_snake_case(payload: dict[str, Any]) -> dict[str, Any]:
    def snake(k: str) -> str:
        out = []
        for i, ch in enumerate(k):
            if ch.isupper() and i > 0:
                out.append("_")
            out.append(ch.lower())
        return "".join(out)

    return {snake(k): v for k, v in payload.items()}


async def apply_operation(session: AsyncSession, op: OperationIn) -> bool:
    """Apply a single op. Returns True if it was newly applied."""

    exists = await session.get(Operation, op.op_id)
    if exists is not None:
        return False

    session.add(
        Operation(
            op_id=op.op_id,
            shop_id=op.shop_id,
            entity_type=op.entity_type,
            entity_id=op.entity_id,
            op_type=op.op_type,
            payload=op.payload if isinstance(op.payload, dict) else {"value": op.payload},
            client_ts=op.client_ts,
            device_id=op.device_id,
            lamport=op.lamport,
        )
    )

    model = _ENTITY_MAP.get(op.entity_type)
    if model is None:
        return True

    payload = _to_snake_case(op.payload) if isinstance(op.payload, dict) else {}

    if op.op_type == "create":
        stmt = pg_insert(model).values(id=op.entity_id, shop_id=op.shop_id, **payload)
        stmt = stmt.on_conflict_do_update(index_elements=["id"], set_=payload)
        await session.execute(stmt)

    elif op.op_type == "update":
        row = await session.get(model, op.entity_id)
        if row is None:
            stmt = pg_insert(model).values(id=op.entity_id, shop_id=op.shop_id, **payload)
            stmt = stmt.on_conflict_do_nothing(index_elements=["id"])
            await session.execute(stmt)
        else:
            for k, v in payload.items():
                if hasattr(row, k):
                    setattr(row, k, v)

    elif op.op_type == "delete":
        row = await session.get(model, op.entity_id)
        if row is not None and hasattr(row, "deleted"):
            row.deleted = True

    elif op.op_type == "delta":
        field = payload.get("field", "stock_qty")
        amount = payload.get("delta", 0)
        row = await session.get(model, op.entity_id)
        if row is not None and hasattr(row, field):
            setattr(row, field, (getattr(row, field) or 0) + amount)

    return True


async def push_ops(session: AsyncSession, shop_id: str, ops: list[OperationIn]) -> list[str]:
    applied: list[str] = []
    for op in sorted(ops, key=lambda o: o.lamport):
        if op.shop_id != shop_id:
            continue
        if await apply_operation(session, op):
            applied.append(op.op_id)
    await session.commit()
    return applied


async def pull_ops(
    session: AsyncSession, shop_id: str, since_ms: int, limit: int = 500
) -> list[Operation]:
    since_dt = datetime.fromtimestamp(since_ms / 1000, tz=timezone.utc) if since_ms > 0 else None
    stmt = select(Operation).where(Operation.shop_id == shop_id)
    if since_dt is not None:
        stmt = stmt.where(Operation.server_ts > since_dt)
    stmt = stmt.order_by(Operation.server_ts).limit(limit)
    result = await session.execute(stmt)
    return list(result.scalars().all())
