from datetime import datetime

from sqlalchemy import BigInteger, DateTime, ForeignKey, Index, String, func
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.db import Base


class Operation(Base):
    """
    Append-only log of every mutation across all devices for a shop.
    Server is the canonical merge. Idempotent by op_id.
    """

    __tablename__ = "operations"

    op_id: Mapped[str] = mapped_column(String, primary_key=True)
    shop_id: Mapped[str] = mapped_column(ForeignKey("shops.id"), nullable=False, index=True)
    entity_type: Mapped[str] = mapped_column(String, nullable=False)
    entity_id: Mapped[str] = mapped_column(String, nullable=False)
    op_type: Mapped[str] = mapped_column(String, nullable=False)
    payload: Mapped[dict] = mapped_column(JSONB, nullable=False)
    client_ts: Mapped[int] = mapped_column(BigInteger, nullable=False)
    server_ts: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), index=True
    )
    device_id: Mapped[str] = mapped_column(String, nullable=False)
    lamport: Mapped[int] = mapped_column(BigInteger, nullable=False)

    __table_args__ = (
        Index("ix_operations_shop_lamport", "shop_id", "lamport"),
        Index("ix_operations_entity", "entity_type", "entity_id"),
    )
