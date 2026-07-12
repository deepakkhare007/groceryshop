import { db, type Operation } from "@/db/schema";
import { apiClient } from "@/api/client";

const SYNC_INTERVAL_MS = 30_000;
const BATCH_SIZE = 100;

let running = false;
let timer: number | null = null;

async function pushOnce(): Promise<number> {
  const batch = await db.operations
    .where("status")
    .equals("pending")
    .sortBy("lamport")
    .then((rows) => rows.slice(0, BATCH_SIZE));

  if (batch.length === 0) return 0;

  const res = await apiClient.pushOps(batch);
  const ackedIds = new Set(res.appliedOpIds);
  await db.operations.bulkPut(
    batch
      .filter((o) => ackedIds.has(o.opId))
      .map((o): Operation => ({ ...o, status: "acked", serverTs: res.serverTs })),
  );
  return ackedIds.size;
}

async function pullOnce(): Promise<number> {
  const cursor =
    (await db.operations.orderBy("serverTs").reverse().first())?.serverTs ?? 0;
  const res = await apiClient.pullOps(cursor);
  if (res.ops.length === 0) return 0;
  await db.operations.bulkPut(res.ops.map((o) => ({ ...o, status: "acked" })));
  return res.ops.length;
}

async function runOnce() {
  if (running || !navigator.onLine) return;
  running = true;
  try {
    while ((await pushOnce()) > 0) {
      // drain
    }
    await pullOnce();
  } catch (err) {
    console.warn("[sync] round failed:", err);
  } finally {
    running = false;
  }
}

export function startSyncEngine() {
  if (timer !== null) return;
  timer = window.setInterval(runOnce, SYNC_INTERVAL_MS);

  window.addEventListener("online", runOnce);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") runOnce();
  });

  void runOnce();
}

export function stopSyncEngine() {
  if (timer !== null) {
    window.clearInterval(timer);
    timer = null;
  }
}
