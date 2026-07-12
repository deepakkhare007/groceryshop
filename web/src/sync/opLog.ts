import { v7 as uuidv7 } from "uuid";
import { db, type EntityType, type OpType, type Operation } from "@/db/schema";

const DEVICE_ID_KEY = "kirana.deviceId";

export function getDeviceId(): string {
  let id = localStorage.getItem(DEVICE_ID_KEY);
  if (!id) {
    id = uuidv7();
    localStorage.setItem(DEVICE_ID_KEY, id);
  }
  return id;
}

let lastLamport = 0;
export function nextLamport(observed?: number): number {
  lastLamport = Math.max(lastLamport, observed ?? 0) + 1;
  return lastLamport;
}

export interface RecordOpInput {
  shopId: string;
  entityType: EntityType;
  entityId: string;
  opType: OpType;
  payload: unknown;
}

export async function recordOp(input: RecordOpInput): Promise<Operation> {
  const op: Operation = {
    opId: uuidv7(),
    shopId: input.shopId,
    entityType: input.entityType,
    entityId: input.entityId,
    opType: input.opType,
    payload: input.payload,
    clientTs: Date.now(),
    deviceId: getDeviceId(),
    lamport: nextLamport(),
    status: "pending",
  };
  await db.operations.add(op);
  return op;
}

export async function pendingOpCount(shopId?: string): Promise<number> {
  if (shopId) {
    return db.operations.where({ shopId, status: "pending" }).count();
  }
  return db.operations.where("status").equals("pending").count();
}
