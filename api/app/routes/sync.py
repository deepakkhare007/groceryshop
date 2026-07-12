from datetime import datetime, timezone

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.db import get_db
from app.routes.auth import current_user_shop_id
from app.schemas.operation import (
    OperationOut,
    PullResponse,
    PushRequest,
    PushResponse,
)
from app.sync.engine import pull_ops, push_ops

router = APIRouter(prefix="/sync", tags=["sync"])


def _now_ms() -> int:
    return int(datetime.now(tz=timezone.utc).timestamp() * 1000)


@router.post("/push", response_model=PushResponse)
async def push(
    body: PushRequest,
    db: AsyncSession = Depends(get_db),
    shop_id: str = Depends(current_user_shop_id),
) -> PushResponse:
    applied = await push_ops(db, shop_id, body.ops)
    return PushResponse(applied_op_ids=applied, server_ts=_now_ms())


@router.get("/pull", response_model=PullResponse)
async def pull(
    since: int = Query(0, ge=0, description="Server timestamp in ms; return ops after this"),
    db: AsyncSession = Depends(get_db),
    shop_id: str = Depends(current_user_shop_id),
) -> PullResponse:
    rows = await pull_ops(db, shop_id, since)
    ops = [
        OperationOut(
            op_id=r.op_id,
            shop_id=r.shop_id,
            entity_type=r.entity_type,
            entity_id=r.entity_id,
            op_type=r.op_type,
            payload=r.payload,
            client_ts=r.client_ts,
            server_ts=r.server_ts,
            device_id=r.device_id,
            lamport=r.lamport,
        )
        for r in rows
    ]
    return PullResponse(ops=ops, server_ts=_now_ms())
