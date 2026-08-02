import type { PaymentDoc, ReceiptDoc } from "@/types/firestore";

function toMillis(value: unknown): number {
  if (
    value &&
    typeof value === "object" &&
    "toMillis" in value &&
    typeof (value as { toMillis: () => number }).toMillis === "function"
  ) {
    return (value as { toMillis: () => number }).toMillis();
  }
  if (
    value &&
    typeof value === "object" &&
    "toDate" in value &&
    typeof (value as { toDate: () => Date }).toDate === "function"
  ) {
    return (value as { toDate: () => Date }).toDate().getTime();
  }
  return 0;
}

/** Group sales payments by order (or shared receipt #). */
export function salePaymentGroupKey(
  payment: Pick<PaymentDoc, "salesOrderId" | "invoiceNumber" | "partyType"> & {
    id?: string;
  },
): string {
  if (payment.partyType === "supplier") {
    return `supplier:${payment.id || "alone"}`;
  }
  if (payment.salesOrderId) return `order:${payment.salesOrderId}`;
  if (payment.invoiceNumber) return `receipt:${payment.invoiceNumber}`;
  return `payment:${payment.id || "alone"}`;
}

export type PaymentSequenceInfo = {
  /** 1-based index within the sale / receipt group */
  index: number;
  /** Total payments in the group */
  total: number;
  label: string;
  shortLabel: string;
};

/**
 * Build Payment 1 / Payment 2 … labels for payments that share a sales order
 * or receipt number. Sorted by createdAt ascending within each group.
 */
export function buildPaymentSequenceMap(
  payments: Array<PaymentDoc & { id: string }>,
): Map<string, PaymentSequenceInfo> {
  const groups = new Map<string, Array<PaymentDoc & { id: string }>>();

  for (const payment of payments) {
    const key = salePaymentGroupKey(payment);
    const list = groups.get(key) ?? [];
    list.push(payment);
    groups.set(key, list);
  }

  const map = new Map<string, PaymentSequenceInfo>();

  for (const list of groups.values()) {
    list.sort((a, b) => {
      const diff = toMillis(a.createdAt) - toMillis(b.createdAt);
      if (diff !== 0) return diff;
      return a.number.localeCompare(b.number);
    });
    const total = list.length;
    list.forEach((payment, i) => {
      const index = i + 1;
      map.set(payment.id, {
        index,
        total,
        label:
          total > 1
            ? `Payment ${index} of ${total}`
            : `Payment ${index}`,
        shortLabel: `Payment ${index}`,
      });
    });
  }

  return map;
}

/**
 * Best receipt / invoice number for a sales payment.
 * Prefer denormalized invoiceNumber, then receipt linked to this payment,
 * then any receipt on the same sales order.
 */
export function resolveReceiptNumber(
  payment: PaymentDoc & { id: string },
  receipts: Array<ReceiptDoc & { id: string }>,
  receiptByPaymentId: Map<string, ReceiptDoc & { id: string }>,
): string {
  if (payment.invoiceNumber) return payment.invoiceNumber;
  const direct = receiptByPaymentId.get(payment.id);
  if (direct?.number) return direct.number;
  if (payment.salesOrderId) {
    const forOrder = receipts
      .filter((r) => r.salesOrderId === payment.salesOrderId)
      .sort((a, b) => toMillis(a.issuedAt) - toMillis(b.issuedAt));
    if (forOrder[0]?.number) return forOrder[0].number;
  }
  return "";
}
