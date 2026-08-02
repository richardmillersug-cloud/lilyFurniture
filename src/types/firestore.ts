import type { Timestamp } from "firebase/firestore";
import type { Permission, RoleKey } from "@/lib/auth/permissions";

/** Common audit fields required on Firestore documents */
export interface AuditFields {
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
  createdBy: string;
  updatedBy: string;
}

export type UserStatus = "active" | "inactive" | "invited";

export interface UserDoc extends AuditFields {
  email: string;
  displayName: string;
  phone?: string;
  roles: RoleKey[];
  permissions: Permission[];
  branchIds: string[];
  status: UserStatus;
  photoURL?: string;
}

export interface RoleDoc extends AuditFields {
  key: RoleKey;
  name: string;
  description: string;
  permissions: Permission[];
  isSystem: boolean;
}

export interface PermissionDoc extends AuditFields {
  key: Permission;
  name: string;
  description: string;
  module: string;
}

export interface BranchDoc extends AuditFields {
  name: string;
  code: string;
  address?: string;
  phone?: string;
  isActive: boolean;
}

export interface CustomerDoc extends AuditFields {
  name: string;
  email?: string;
  phone?: string;
  address?: string;
  notes?: string;
  branchId?: string;
  /** True when created as a walk-in / walking customer at the counter. */
  isWalkIn?: boolean;
}

export interface SupplierDoc extends AuditFields {
  name: string;
  contactPerson?: string;
  email?: string;
  phone?: string;
  address?: string;
  paymentTerms?: string;
  notes?: string;
  isActive: boolean;
}

/** Whether a financial record relates to a customer (receivable) or a supplier (payable). */
export type PartyType = "customer" | "supplier";

export type PurchaseItemKind = "raw_material" | "finished_product";
export type PurchaseStatus = "ordered" | "received" | "cancelled";

/** One line on a supplier purchase invoice. */
export interface PurchaseLineItem {
  itemKind: PurchaseItemKind;
  /** Catalog product id when linked to Workshop or Stock items. */
  productId?: string;
  /** Display name — required for free-text raw materials; catalog name when linked. */
  itemName: string;
  itemSku?: string;
  /** Unit of measure, e.g. pcs, m, kg, sheets. */
  unit?: string;
  quantity: number;
  unitCost: number;
  lineTotal: number;
}

/**
 * A purchase from a supplier — one invoice / receipt with one or more line items.
 * Legacy single-item docs may still have flat itemName/quantity/unitCost fields.
 */
export interface PurchaseDoc extends AuditFields {
  supplierId: string;
  branchId?: string;
  /** Line items from the supplier invoice. Prefer this over legacy flat fields. */
  items: PurchaseLineItem[];
  /** Sum of line totals. */
  totalCost: number;
  currency: string;
  /** ISO date (yyyy-mm-dd) the purchase was made / received. */
  purchaseDate?: string;
  /** Supplier invoice or PO reference. */
  reference?: string;
  notes?: string;
  status: PurchaseStatus;

  /** @deprecated Legacy single-item fields — kept for older documents. */
  itemKind?: PurchaseItemKind;
  productId?: string;
  itemName?: string;
  itemSku?: string;
  unit?: string;
  quantity?: number;
  unitCost?: number;
}

export type InventoryKind = "raw_material" | "finished_product";

export interface CategoryDoc extends AuditFields {
  name: string;
  slug: string;
  parentId?: string | null;
  /** Example product types covered by this category, e.g. "Sofas, sectionals, armchairs". */
  description?: string;
  /**
   * Which catalog this category belongs to.
   * Omit / undefined = shared (legacy). Stock uses finished_product categories.
   */
  productKind?: InventoryKind;
  /** Suggested UOM for raw materials under this subcategory (e.g. PCS, M, Sheets). */
  defaultUnit?: string;
  isActive: boolean;
}

export interface ProductDoc extends AuditFields {
  name: string;
  sku: string;
  categoryId?: string;
  description?: string;
  /**
   * Catalog bucket — workshop raw materials vs finished goods for sale.
   * Legacy products without this field are treated as finished_product.
   */
  productKind?: InventoryKind;
  /**
   * Default / list price used when adding the product to an order.
   * Prefer sellingPriceMin when a range is set.
   */
  unitPrice: number;
  /** Selling price range (UGX), e.g. 40000–45000. */
  sellingPriceMin?: number;
  sellingPriceMax?: number;
  costPrice?: number;
  /** Preferred supplier — mainly for Workshop raw materials. */
  supplierId?: string;
  /** Unit of measure — useful for raw materials (pcs, m, kg, sheets). */
  unit?: string;
  currency: string;
  imageUrls: string[];
  isActive: boolean;
}

export interface InventoryDoc extends AuditFields {
  /** Stock bucket — raw materials (timber, foam, fabric…) vs finished catalog items. */
  kind: InventoryKind;
  /**
   * Catalog product id. Preferred for both raw materials and finished goods.
   * Legacy raw lines may use materialName instead.
   */
  productId?: string;
  /** Legacy raw material name when no productId. */
  materialName?: string;
  /** Optional SKU / code for legacy raw materials (catalog items use product.sku). */
  materialSku?: string;
  /** Unit of measure for legacy raw materials, e.g. pcs, m, kg, sheets. */
  unit?: string;
  branchId: string;
  quantityOnHand: number;
  quantityReserved: number;
  reorderLevel?: number;
}

export type StockTransactionType =
  | "in"
  | "out"
  | "adjustment"
  | "transfer"
  | "sale"
  | "return";

export interface StockTransactionDoc extends AuditFields {
  productId: string;
  /** Snapshot of product name at time of movement (for display without join). */
  productName?: string;
  branchId: string;
  type: StockTransactionType;
  quantity: number;
  referenceType?: string;
  referenceId?: string;
  notes?: string;
  /** Snapshot of the user display name who recorded the movement. */
  actorName?: string;
}

export type DocumentStatus =
  | "draft"
  | "sent"
  | "accepted"
  | "rejected"
  | "cancelled"
  | "converted"
  | "fulfilled";

/** Cashier / workshop order lifecycle (extends legacy DocumentStatus values). */
export type SalesOrderStatus =
  | DocumentStatus
  | "pending"
  | "pending_processing"
  | "processing"
  | "ready"
  | "invoiced"
  | "on_credit"
  | "delivered"
  | "closed";

/** How the cashier settles the order when creating an invoice / receipt. */
export type OrderSettlementType = "cash" | "cashless" | "credit" | "installment";

/** Cashless channel when settlementType is cashless. */
export type CashlessChannel = "mobile_money" | "bank_transfer";

/**
 * Workshop production stages (Sales Orders / store manager).
 * Independent from cashier payment progress.
 */
export type WorkshopStage =
  | "order_received"
  | "assigned"
  | "materials_allocated"
  | "cutting"
  | "assembly"
  | "foaming"
  | "upholstery"
  | "finishing"
  | "quality_inspection"
  | "completed"
  | "ready_for_invoice"
  | "ready_for_delivery"
  | "delivered"
  | "closed"
  /** @deprecated legacy keys — normalized on read */
  | "received"
  | "materials"
  | "framing"
  | "quality"
  | "ready";

export type OrderPriority = "low" | "normal" | "high" | "urgent";

export type InvoiceStatus =
  | "pending"
  | "ready_for_invoice"
  | "invoiced"
  | "on_credit";

export type DeliveryStatus =
  | "pending"
  | "ready"
  | "ready_for_delivery" // legacy alias of ready
  | "out_for_delivery"
  | "delivered"
  | "closed";

export type DeliveryMethod = "pickup" | "home_delivery" | "transport_company";

export interface WorkshopStageHistoryEntry {
  stage: WorkshopStage;
  updatedBy: string;
  updatedByName?: string;
  /** ISO string or Firestore Timestamp */
  updatedAt?: Timestamp | string | null;
  remarks?: string;
}

export interface ProgressImage {
  url: string;
  caption?: string;
  uploadedBy?: string;
  uploadedAt?: Timestamp | string | null;
}

export interface WorkshopProgress {
  stage: WorkshopStage;
  /** 0–100 derived from stage (also stored for easy display). */
  percent: number;
  note?: string;
  updatedAt?: Timestamp | null;
  updatedBy?: string;
}

export interface DeliveryInfo {
  method?: DeliveryMethod;
  driver?: string;
  vehicle?: string;
  transportCompany?: string;
  deliveryDate?: string;
  notes?: string;
  customerSignatureUrl?: string;
}

export interface LineItem {
  productId: string;
  description: string;
  quantity: number;
  unitPrice: number;
  discount?: number;
  tax?: number;
  lineTotal: number;
  /** Product / choice photos — mainly used for online orders. */
  imageUrls?: string[];
}

/** How the cashier order was taken. */
export type OrderChannel = "ground" | "online";

export interface CustomerSnapshot {
  name: string;
  phone?: string;
  email?: string;
  address?: string;
}

export interface QuotationDoc extends AuditFields {
  number: string;
  customerId: string;
  branchId: string;
  status: DocumentStatus;
  items: LineItem[];
  subtotal: number;
  taxTotal: number;
  discountTotal: number;
  grandTotal: number;
  validUntil?: Timestamp | null;
  notes?: string;
}

export interface ProformaInvoiceDoc extends AuditFields {
  number: string;
  customerId: string;
  branchId: string;
  quotationId?: string;
  status: DocumentStatus;
  items: LineItem[];
  subtotal: number;
  taxTotal: number;
  discountTotal: number;
  grandTotal: number;
  notes?: string;
}

export interface SalesOrderDoc extends AuditFields {
  number: string;
  customerId: string;
  branchId?: string;
  quotationId?: string;
  proformaInvoiceId?: string;
  status: SalesOrderStatus;
  items: LineItem[];
  subtotal: number;
  taxTotal: number;
  discountTotal: number;
  grandTotal: number;
  amountPaid: number;
  notes?: string;
  /** Cashier channel: in-person (ground) or online. */
  orderChannel?: OrderChannel;
  /** True when the buyer was a walking / walk-in customer. */
  isWalkIn?: boolean;
  /** Denormalized customer details captured at order time. */
  customerSnapshot?: CustomerSnapshot;
  /** Set when cashier creates invoice / receipt. */
  settlementType?: OrderSettlementType;
  /** Linked installment plan when settled on installments. */
  installmentPlanId?: string;
  /** Linked payment when settled in cash (or credit stub). */
  paymentId?: string;
  /** Linked receipt document id. */
  receiptId?: string;
  /** @deprecated prefer workshopStage + productionProgress */
  workshopProgress?: WorkshopProgress;

  /** Current workshop production stage (Sales Orders module). */
  workshopStage?: WorkshopStage;
  /** 0–100 production percent (independent of payment). */
  productionProgress?: number;
  assignedTo?: string;
  assignedToName?: string;
  assignedBy?: string;
  assignedAt?: Timestamp | null;
  priority?: OrderPriority;
  expectedCompletionDate?: string;
  completedAt?: Timestamp | null;
  invoiceStatus?: InvoiceStatus;
  deliveryStatus?: DeliveryStatus;
  productionNotes?: string;
  stageHistory?: WorkshopStageHistoryEntry[];
  progressImages?: ProgressImage[];
  delivery?: DeliveryInfo;
}

export type PaymentMethod =
  | "cash"
  | "card"
  | "bank_transfer"
  | "mobile_money"
  | "cheque"
  | "online_payment"
  | "credit_note"
  | "other";

/** "in" = received from a customer (receivable), "out" = paid to a supplier (payable). */
export type PaymentDirection = "in" | "out";

export interface PaymentDoc extends AuditFields {
  number: string;
  partyType: PartyType;
  direction: PaymentDirection;
  /** Populated when partyType === "customer" */
  customerId?: string;
  /** Denormalized customer / walk-in name for lists. */
  customerName?: string;
  salesOrderId?: string;
  /** Denormalized sales order number for lists. */
  orderNumber?: string;
  /** Customer invoice / receipt number linked to this payment. */
  invoiceNumber?: string;
  /** Populated when partyType === "supplier" */
  supplierId?: string;
  /** Denormalized supplier name for lists. */
  supplierName?: string;
  /** Free-text invoice / PO ref when not linked to a purchase doc. */
  purchaseReference?: string;
  /** Linked purchase document when payment was recorded against a purchase. */
  purchaseId?: string;
  branchId: string;
  amount: number;
  method: PaymentMethod;
  reference?: string;
  /** Cashless channel when method is mobile_money or bank_transfer. */
  cashlessChannel?: CashlessChannel;
  /** MTN, Airtel, etc. when mobile money. */
  mobileMoneyProvider?: string;
  /** Payer phone for mobile money. */
  payerPhone?: string;
  /** Bank name for bank transfer. */
  bankName?: string;
  /** Account / beneficiary name for bank transfer. */
  accountName?: string;
  /** Set when this payment was recorded against an installment plan schedule */
  installmentPlanId?: string;
  installmentIndex?: number;
  notes?: string;
}

export type InstallmentStatus = "pending" | "partial" | "paid" | "overdue";
export type InstallmentFrequency = "weekly" | "biweekly" | "monthly";
export type InstallmentPlanStatus = "active" | "completed" | "cancelled";
export type InstallmentReferenceType = "sales_order" | "purchase" | "other";

/** A single scheduled installment within a plan. Dates are stored as ISO (YYYY-MM-DD) strings. */
export interface InstallmentScheduleItem {
  index: number;
  dueDate: string;
  amount: number;
  paidAmount: number;
  status: InstallmentStatus;
  paidAt?: string | null;
}

export interface InstallmentPlanDoc extends AuditFields {
  number: string;
  partyType: PartyType;
  /** Populated when partyType === "customer" */
  customerId?: string;
  /** Populated when partyType === "supplier" */
  supplierId?: string;
  branchId: string;
  referenceType: InstallmentReferenceType;
  referenceLabel?: string;
  /** Linked sales order when created from cashier invoice. */
  salesOrderId?: string;
  totalAmount: number;
  downPayment: number;
  numberOfInstallments: number;
  frequency: InstallmentFrequency;
  startDate: string;
  installments: InstallmentScheduleItem[];
  amountPaid: number;
  status: InstallmentPlanStatus;
  notes?: string;
}

export interface ReceiptDoc extends AuditFields {
  number: string;
  paymentId: string;
  salesOrderId: string;
  customerId: string;
  branchId: string;
  amount: number;
  issuedAt: Timestamp | null;
}

/** One payment-method row on a daily cash close. */
export interface CashCloseMethodTotal {
  method: PaymentMethod;
  amount: number;
  count: number;
}

/**
 * End-of-day cash close / till reconciliation for daily sales.
 * One close per business date (and optional branch).
 */
export interface CashCloseDoc extends AuditFields {
  number: string;
  /** Calendar day closed, YYYY-MM-DD (local). */
  businessDate: string;
  branchId?: string;
  cashierName?: string;
  openingFloat: number;
  /** Inbound cash payments that day. */
  cashIn: number;
  /** Outbound cash payments that day. */
  cashOut: number;
  /** openingFloat + cashIn − cashOut */
  expectedDrawer: number;
  /** Counted cash in drawer. */
  actualCash: number;
  /** actualCash − expectedDrawer */
  variance: number;
  /** Sum of non-cancelled order grand totals that day. */
  totalSales: number;
  orderCount: number;
  /** All inbound payments (any method). */
  totalReceived: number;
  methodBreakdown: CashCloseMethodTotal[];
  notes?: string;
  status: "closed";
}

export interface AuditLogDoc extends AuditFields {
  action: string;
  entityType: string;
  entityId: string;
  before?: Record<string, unknown> | null;
  after?: Record<string, unknown> | null;
  metadata?: Record<string, unknown>;
}

export interface CompanySettingsDoc extends AuditFields {
  companyName: string;
  legalName?: string;
  email?: string;
  phone?: string;
  address?: string;
  currency: string;
  timezone: string;
  setupComplete: boolean;
  logoUrl?: string;
}
