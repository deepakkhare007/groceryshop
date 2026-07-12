from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, Field

OpType = Literal["create", "update", "delete", "delta"]
EntityType = Literal[
    "shop",
    "sku",
    "customer",
    "bill",
    "bill_item",
    "khata_entry",
    "payment",
    "stock_movement",
    "notification",
]


class OperationIn(BaseModel):
    op_id: str = Field(alias="opId")
    shop_id: str = Field(alias="shopId")
    entity_type: EntityType = Field(alias="entityType")
    entity_id: str = Field(alias="entityId")
    op_type: OpType = Field(alias="opType")
    payload: Any
    client_ts: int = Field(alias="clientTs")
    device_id: str = Field(alias="deviceId")
    lamport: int

    model_config = {"populate_by_name": True}


class OperationOut(BaseModel):
    op_id: str = Field(serialization_alias="opId")
    shop_id: str = Field(serialization_alias="shopId")
    entity_type: str = Field(serialization_alias="entityType")
    entity_id: str = Field(serialization_alias="entityId")
    op_type: str = Field(serialization_alias="opType")
    payload: Any
    client_ts: int = Field(serialization_alias="clientTs")
    server_ts: datetime = Field(serialization_alias="serverTs")
    device_id: str = Field(serialization_alias="deviceId")
    lamport: int

    model_config = {"from_attributes": True}


class PushRequest(BaseModel):
    ops: list[OperationIn]


class PushResponse(BaseModel):
    applied_op_ids: list[str] = Field(serialization_alias="appliedOpIds")
    server_ts: int = Field(serialization_alias="serverTs")


class PullResponse(BaseModel):
    ops: list[OperationOut]
    server_ts: int = Field(serialization_alias="serverTs")
