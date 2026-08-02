import { z } from "zod";
import { optionalTextField, requiredTextField } from "./helpers";
import type {
  PurchaseDoc,
  PurchaseItemKind,
  PurchaseLineItem,
  PurchaseStatus,
} from "@/types/firestore";

export const PURCHASE_ITEM_KINDS: {
  value: PurchaseItemKind;
  label: string;
}[] = [
  { value: "raw_material", label: "Raw material" },
  { value: "finished_product", label: "Finished good" },
];

export const PURCHASE_STATUSES: {
  value: PurchaseStatus;
  label: string;
}[] = [
  { value: "ordered", label: "Ordered" },
  { value: "received", label: "Received" },
  { value: "cancelled", label: "Cancelled" },
];

/** Header fields on the purchase form (line items are validated in code). */
export const purchaseSchema = z
  .object({
    supplierId: requiredTextField("Supplier"),
    branchId: optionalTextField(80),
    currency: optionalTextField(10),
    reference: optionalTextField(80),
    purchaseDate: optionalTextField(20),
    notes: optionalTextField(1000),
    /** JSON string of PurchaseLineItem[] written by the multi-line editor. */
    itemsJson: requiredTextField("Items"),
    recordPayment: optionalTextField(10),
    amountPaid: optionalTextField(40),
    paymentMethod: optionalTextField(40),
    paymentReference: optionalTextField(120),
  })
  .superRefine((data, ctx) => {
    if (String(data.recordPayment ?? "") !== "true") return;
    const amount = Number(String(data.amountPaid ?? "").trim());
    if (!String(data.amountPaid ?? "").trim() || !Number.isFinite(amount) || amount <= 0) {
      ctx.addIssue({
        code: "custom",
        path: ["amountPaid"],
        message: "Enter the amount paid to the supplier",
      });
    }
  });

export type PurchaseFormValues = z.infer<typeof purchaseSchema>;

/** Formats a currency amount for display, e.g. "UGX 700,000". */
export function formatMoney(amount: number, currency = "UGX"): string {
  return `${currency} ${Math.round(amount).toLocaleString()}`;
}

/**
 * Resolve line items from a purchase doc, including legacy single-item records.
 */
export function resolvePurchaseItems(
  purchase: Partial<PurchaseDoc> | null | undefined,
): PurchaseLineItem[] {
  if (!purchase) return [];
  if (Array.isArray(purchase.items) && purchase.items.length > 0) {
    return purchase.items;
  }
  // Legacy flat document
  if (purchase.itemName || purchase.quantity != null) {
    const quantity = Number(purchase.quantity ?? 0);
    const unitCost = Number(purchase.unitCost ?? 0);
    return [
      {
        itemKind: purchase.itemKind ?? "raw_material",
        ...(purchase.productId ? { productId: purchase.productId } : {}),
        itemName: purchase.itemName || "—",
        itemSku: purchase.itemSku,
        unit: purchase.unit,
        quantity,
        unitCost,
        lineTotal:
          purchase.totalCost != null && !Number.isNaN(Number(purchase.totalCost))
            ? Number(purchase.totalCost)
            : quantity * unitCost,
      },
    ];
  }
  return [];
}

/** Short label for list rows, e.g. "Oak timber + 2 more". */
export function purchaseItemsSummary(purchase: Partial<PurchaseDoc>): string {
  const items = resolvePurchaseItems(purchase);
  if (!items.length) return "—";
  const first = items[0]?.itemName || "Item";
  if (items.length === 1) return first;
  return `${first} + ${items.length - 1} more`;
}
