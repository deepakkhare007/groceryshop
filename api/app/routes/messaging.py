"""
SMS/WhatsApp dispatcher endpoints.

The client enqueues notifications through the sync op-log (op_type=create on
entity_type=notification). A background worker drains the queue via the BSP.

This scaffold exposes admin/inspection endpoints only. The worker itself
belongs in a separate process wired in Phase 1 track E2.
"""

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db import get_db
from app.models import Notification
from app.routes.auth import current_user_shop_id

router = APIRouter(prefix="/messaging", tags=["messaging"])


@router.get("/queue")
async def queue_snapshot(
    db: AsyncSession = Depends(get_db),
    shop_id: str = Depends(current_user_shop_id),
) -> list[dict]:
    rows = await db.execute(
        select(Notification).where(Notification.shop_id == shop_id).limit(100)
    )
    return [
        {
            "id": n.id,
            "channel": n.channel,
            "template_key": n.template_key,
            "status": n.status,
            "attempts": n.attempts,
        }
        for n in rows.scalars().all()
    ]
