import Dexie, { type EntityTable } from "dexie";

export type Unit = "kg" | "g" | "l" | "ml" | "piece" | "packet";

export interface Shop {
  id: string;
  name: string;
  gstin?: string | null;
  primaryLanguage: "en" | "hi" | "mr";
  secondaryLanguage?: "en" | "hi" | "mr" | null;
  gstEnabled: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface Sku {
  id: string;
  shopId: string;
  nameLocal: string;
  nameEnglish?: string | null;
  unit: Unit;
  price: number;
  hsn?: string | null;
  stockQty: number;
  lowStockThreshold: number;
  avgPurchasePrice?: number | null;
  updatedAt: number;
  deleted?: boolean;
}

export interface Customer {
  id: string;
  shopId: string;
  name: string;
  phone?: string | null;
  smsOptIn: boolean;
  waOptIn: boolean;
  updatedAt: number;
  deleted?: boolean;
}

export interface Bill {
  id: string;
  shopId: string;
  customerId?: string | null;
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
  settlement: "cash" | "upi" | "khata";
  createdAt: number;
  updatedAt: number;
}

export interface BillItem {
  id: string;
  billId: string;
  skuId: string;
  qty: number;
  unit: Unit;
  unitPrice: number;
  lineTotal: number;
}

export interface KhataEntry {
  id: string;
  shopId: string;
  customerId: string;
  billId?: string | null;
  amount: number;
  kind: "debit" | "credit";
  note?: string | null;
  createdAt: number;
}

export interface Payment {
  id: string;
  shopId: string;
  customerId: string;
  amount: number;
  method: "cash" | "upi" | "other";
  note?: string | null;
  createdAt: number;
}

export interface StockMovement {
  id: string;
  shopId: string;
  skuId: string;
  delta: number;
  reason: "sale" | "purchase" | "adjustment" | "return";
  refId?: string | null;
  createdAt: number;
}

export interface Notification {
  id: string;
  shopId: string;
  customerId?: string | null;
  channel: "sms" | "wa";
  templateKey: string;
  payload: Record<string, unknown>;
  status: "queued" | "sent" | "failed";
  attempts: number;
  createdAt: number;
  sentAt?: number | null;
}

export type OpType = "create" | "update" | "delete" | "delta";
export type EntityType =
  | "shop"
  | "sku"
  | "customer"
  | "bill"
  | "bill_item"
  | "khata_entry"
  | "payment"
  | "stock_movement"
  | "notification";

export interface Operation {
  opId: string;
  shopId: string;
  entityType: EntityType;
  entityId: string;
  opType: OpType;
  payload: unknown;
  clientTs: number;
  serverTs?: number | null;
  deviceId: string;
  lamport: number;
  status: "pending" | "sent" | "acked";
}

class KiranaDB extends Dexie {
  shops!: EntityTable<Shop, "id">;
  skus!: EntityTable<Sku, "id">;
  customers!: EntityTable<Customer, "id">;
  bills!: EntityTable<Bill, "id">;
  billItems!: EntityTable<BillItem, "id">;
  khataEntries!: EntityTable<KhataEntry, "id">;
  payments!: EntityTable<Payment, "id">;
  stockMovements!: EntityTable<StockMovement, "id">;
  notifications!: EntityTable<Notification, "id">;
  operations!: EntityTable<Operation, "opId">;

  constructor() {
    super("kirana");
    this.version(1).stores({
      shops: "id, updatedAt",
      skus: "id, shopId, nameLocal, nameEnglish, updatedAt, [shopId+deleted]",
      customers: "id, shopId, phone, name, updatedAt, [shopId+deleted]",
      bills: "id, shopId, customerId, createdAt",
      billItems: "id, billId, skuId",
      khataEntries: "id, shopId, customerId, createdAt",
      payments: "id, shopId, customerId, createdAt",
      stockMovements: "id, shopId, skuId, createdAt",
      notifications: "id, shopId, status, createdAt",
      operations: "opId, [shopId+status], [status+lamport], serverTs",
    });
  }
}

export const db = new KiranaDB();
