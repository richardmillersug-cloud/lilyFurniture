import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  where,
} from "firebase/firestore";
import { getClientDb } from "@/lib/firebase/client";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { createDocument, updateDocument } from "@/lib/firebase/writes";
import type { ReceiptDoc, SalesOrderDoc } from "@/types/firestore";

function issuedMillis(value: unknown): number {
  if (
    value &&
    typeof value === "object" &&
    "toMillis" in value &&
    typeof (value as { toMillis: () => number }).toMillis === "function"
  ) {
    return (value as { toMillis: () => number }).toMillis();
  }
  return 0;
}

/**
 * Find the canonical sales receipt number for an order (first receipt issued).
 */
export async function findSaleReceiptNumber(
  orderId: string,
  order?: Pick<SalesOrderDoc, "receiptId"> | null,
): Promise<string> {
  if (order?.receiptId) {
    const snap = await getDoc(
      doc(getClientDb(), COLLECTIONS.receipts, order.receiptId),
    );
    if (snap.exists()) {
      const number = (snap.data() as ReceiptDoc).number;
      if (number) return number;
    }
  }

  const q = query(
    collection(getClientDb(), COLLECTIONS.receipts),
    where("salesOrderId", "==", orderId),
  );
  const snap = await getDocs(q);
  const rows = snap.docs
    .map((d) => ({ id: d.id, ...(d.data() as ReceiptDoc) }))
    .sort((a, b) => issuedMillis(a.issuedAt) - issuedMillis(b.issuedAt));
  return rows[0]?.number || "";
}

/**
 * After a customer payment is saved against a sales order:
 * - Reuse the sale's receipt number when one already exists (Payment 2, 3, …)
 * - Otherwise issue a new receipt number (Payment 1)
 * - Always create a receipt row linked to this paymentId for audit
 */
export async function linkPaymentToSaleReceipt(params: {
  paymentId: string;
  orderId: string;
  customerId: string;
  branchId: string;
  amount: number;
  existingInvoiceNumber?: string;
  orderReceiptId?: string;
}): Promise<{ receiptId: string; receiptNumber: string }> {
  const existing =
    params.existingInvoiceNumber?.trim() ||
    (await findSaleReceiptNumber(params.orderId, {
      receiptId: params.orderReceiptId,
    }));

  const receiptNumber = existing || `RCP-${Date.now()}`;
  const isFirstReceipt = !existing;

  await updateDocument(COLLECTIONS.payments, params.paymentId, {
    invoiceNumber: receiptNumber,
    salesOrderId: params.orderId,
  });

  const receiptId = await createDocument(COLLECTIONS.receipts, {
    number: receiptNumber,
    paymentId: params.paymentId,
    salesOrderId: params.orderId,
    customerId: params.customerId,
    branchId: params.branchId,
    amount: params.amount,
    issuedAt: serverTimestamp(),
  });

  // Keep order.receiptId pointing at the first receipt for the sale.
  if (isFirstReceipt) {
    await updateDocument(COLLECTIONS.sales_orders, params.orderId, {
      receiptId,
      paymentId: params.paymentId,
    });
  }

  return { receiptId, receiptNumber };
}
