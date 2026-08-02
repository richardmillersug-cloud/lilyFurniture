import { doc, getDoc, serverTimestamp } from "firebase/firestore";
import { getClientDb } from "@/lib/firebase/client";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { updateDocument } from "@/lib/firebase/writes";
import { progressFromStage } from "@/lib/orders/workshop-progress";
import type { SalesOrderDoc } from "@/types/firestore";

/** True once any money has been paid toward the order (deposit or more). */
export function hasOrderDeposit(
  order: Pick<SalesOrderDoc, "amountPaid">,
): boolean {
  return (order.amountPaid ?? 0) > 0;
}

/**
 * Apply a customer payment to a sales order.
 * On the first deposit, release the order to the workshop queue
 * (status → pending_processing, stage → order_received).
 */
export async function applyPaymentToOrder(params: {
  orderId: string;
  amount: number;
  actorId?: string;
  actorName?: string;
  paymentId?: string;
}): Promise<void> {
  if (!params.orderId || params.amount <= 0) return;

  const snap = await getDoc(
    doc(getClientDb(), COLLECTIONS.sales_orders, params.orderId),
  );
  if (!snap.exists()) return;

  const order = snap.data() as SalesOrderDoc;
  const previousPaid = order.amountPaid ?? 0;
  const nextPaid = previousPaid + params.amount;
  const wasPending = previousPaid <= 0;
  const patch: Record<string, unknown> = {
    amountPaid: nextPaid,
  };

  if (params.paymentId) {
    patch.paymentId = params.paymentId;
  }

  // First deposit unlocks workshop.
  if (wasPending) {
    const progress = progressFromStage("order_received");
    patch.status = "pending_processing";
    patch.workshopStage = "order_received";
    patch.productionProgress = progress.percent;
    patch.workshopProgress = {
      ...progress,
      updatedAt: serverTimestamp(),
      updatedBy: params.actorId || "system",
    };
    patch.stageHistory = [
      ...(order.stageHistory ?? []),
      {
        stage: "order_received",
        updatedBy: params.actorId || "system",
        updatedByName: params.actorName || "Cashier",
        updatedAt: new Date().toISOString(),
        remarks: "Deposit received — order released to workshop",
      },
    ];
  }

  await updateDocument(COLLECTIONS.sales_orders, params.orderId, patch);
}
