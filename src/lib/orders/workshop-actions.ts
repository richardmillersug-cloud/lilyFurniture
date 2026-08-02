"use client";

import { serverTimestamp } from "firebase/firestore";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { createDocument, updateDocument } from "@/lib/firebase/writes";
import {
  appendStageHistory,
  deliveryStatusForStage,
  invoiceStatusForStage,
  normalizeWorkshopStage,
  progressFromStage,
  statusForWorkshopStage,
} from "@/lib/orders/workshop-progress";
import type {
  OrderPriority,
  SalesOrderDoc,
  WorkshopStage,
} from "@/types/firestore";

export async function writeWorkshopAudit(params: {
  orderId: string;
  orderNumber: string;
  action: string;
  actorId: string;
  details?: Record<string, unknown>;
}) {
  try {
    await createDocument(COLLECTIONS.audit_logs, {
      action: params.action,
      module: "sales_orders",
      entityType: "sales_order",
      entityId: params.orderId,
      entityLabel: params.orderNumber,
      actorId: params.actorId,
      details: params.details ?? {},
    });
  } catch {
    // Non-blocking — workshop update should still succeed
  }
}

export async function updateWorkshopStage(params: {
  order: SalesOrderDoc & { id: string };
  stage: WorkshopStage;
  remarks?: string;
  actorId: string;
  actorName?: string;
}) {
  const stage = normalizeWorkshopStage(params.stage);
  const progress = progressFromStage(stage, params.remarks);
  const invoiceStatus = invoiceStatusForStage(stage);
  const deliveryStatus = deliveryStatusForStage(stage);

  const historyEntry = {
    stage,
    updatedBy: params.actorId,
    updatedByName: params.actorName || "",
    updatedAt: new Date().toISOString(),
    remarks: params.remarks?.trim() || "",
  };

  const patch: Record<string, unknown> = {
    workshopStage: stage,
    productionProgress: progress.percent,
    workshopProgress: {
      ...progress,
      updatedAt: serverTimestamp(),
      updatedBy: params.actorId,
    },
    status: statusForWorkshopStage(stage),
    stageHistory: appendStageHistory(params.order.stageHistory, historyEntry),
  };

  if (invoiceStatus) {
    patch.invoiceStatus = invoiceStatus;
  }
  if (deliveryStatus) {
    patch.deliveryStatus = deliveryStatus;
  }
  if (stage === "completed" || stage === "ready_for_invoice") {
    patch.completedAt = serverTimestamp();
    patch.invoiceStatus = "ready_for_invoice";
  }
  if (params.remarks?.trim()) {
    patch.productionNotes = params.remarks.trim();
  }

  await updateDocument(COLLECTIONS.sales_orders, params.order.id, patch);
  await writeWorkshopAudit({
    orderId: params.order.id,
    orderNumber: params.order.number,
    action: "workshop_stage_updated",
    actorId: params.actorId,
    details: { stage, remarks: params.remarks || null },
  });
}

export async function assignWorkshopStaff(params: {
  order: SalesOrderDoc & { id: string };
  staffId: string;
  staffName: string;
  actorId: string;
  actorName?: string;
  priority?: OrderPriority;
  expectedCompletionDate?: string;
}) {
  const stage = normalizeWorkshopStage(
    params.order.workshopStage ||
      params.order.workshopProgress?.stage ||
      "order_received",
  );
  const shouldAdvance = stage === "order_received";

  await updateDocument(COLLECTIONS.sales_orders, params.order.id, {
    assignedTo: params.staffId,
    assignedToName: params.staffName,
    assignedBy: params.actorId,
    assignedAt: serverTimestamp(),
    ...(params.priority ? { priority: params.priority } : {}),
    ...(params.expectedCompletionDate
      ? { expectedCompletionDate: params.expectedCompletionDate }
      : {}),
  });

  if (shouldAdvance) {
    await updateWorkshopStage({
      order: params.order,
      stage: "assigned",
      remarks: `Assigned to ${params.staffName}`,
      actorId: params.actorId,
      actorName: params.actorName,
    });
  } else {
    await writeWorkshopAudit({
      orderId: params.order.id,
      orderNumber: params.order.number,
      action: "workshop_staff_assigned",
      actorId: params.actorId,
      details: { staffId: params.staffId, staffName: params.staffName },
    });
  }
}

/**
 * Receive a cashier-created order and start workshop work:
 * assign to the actor (if needed) and advance order_received → assigned.
 */
export async function startWorkshopOrder(params: {
  order: SalesOrderDoc & { id: string };
  actorId: string;
  actorName: string;
  priority?: OrderPriority;
}) {
  if ((params.order.amountPaid ?? 0) <= 0) {
    throw new Error(
      "This order is still pending — take a deposit before starting workshop work.",
    );
  }

  const stage = normalizeWorkshopStage(
    params.order.workshopStage ||
      params.order.workshopProgress?.stage ||
      "order_received",
  );

  if (stage === "order_received" || !params.order.assignedTo) {
    await assignWorkshopStaff({
      order: params.order,
      staffId: params.actorId,
      staffName: params.actorName,
      actorId: params.actorId,
      actorName: params.actorName,
      priority: params.priority || params.order.priority || "normal",
    });
    return;
  }

  // Already past order_received — no-op (use Order progress to advance timeline).
}

export async function addProductionNote(params: {
  orderId: string;
  orderNumber: string;
  note: string;
  actorId: string;
}) {
  await updateDocument(COLLECTIONS.sales_orders, params.orderId, {
    productionNotes: params.note.trim(),
  });
  await writeWorkshopAudit({
    orderId: params.orderId,
    orderNumber: params.orderNumber,
    action: "production_note_added",
    actorId: params.actorId,
    details: { note: params.note.trim() },
  });
}

export async function addProgressImage(params: {
  order: SalesOrderDoc & { id: string };
  url: string;
  caption?: string;
  actorId: string;
}) {
  const image = {
    url: params.url,
    caption: params.caption || "",
    uploadedBy: params.actorId,
    uploadedAt: new Date().toISOString(),
  };
  await updateDocument(COLLECTIONS.sales_orders, params.order.id, {
    progressImages: [...(params.order.progressImages ?? []), image],
  });
  await writeWorkshopAudit({
    orderId: params.order.id,
    orderNumber: params.order.number,
    action: "progress_photo_uploaded",
    actorId: params.actorId,
  });
}
