import type {
  InvoiceStatus,
  DeliveryStatus,
  SalesOrderDoc,
  SalesOrderStatus,
  WorkshopProgress,
  WorkshopStage,
  WorkshopStageHistoryEntry,
} from "@/types/firestore";

export type WorkshopStageDef = {
  key: WorkshopStage;
  label: string;
  shortLabel: string;
  description: string;
  percent: number;
  /** Dashboard card bucket key */
  bucket?:
    | "new"
    | "awaiting_materials"
    | "in_production"
    | "quality"
    | "ready_invoice"
    | "ready_delivery"
    | "delivered";
};

/** Canonical workshop production pipeline (Sales Orders). */
export const WORKSHOP_STAGES: WorkshopStageDef[] = [
  {
    key: "order_received",
    label: "Order Received",
    shortLabel: "Received",
    description: "Customer order captured and waiting in workshop queue",
    percent: 5,
    bucket: "new",
  },
  {
    key: "assigned",
    label: "Assigned",
    shortLabel: "Assigned",
    description: "Assigned to workshop staff",
    percent: 10,
    bucket: "new",
  },
  {
    key: "materials_allocated",
    label: "Materials Allocated",
    shortLabel: "Materials",
    description: "Timber, fabric, and parts reserved",
    percent: 20,
    bucket: "awaiting_materials",
  },
  {
    key: "cutting",
    label: "Cutting",
    shortLabel: "Cutting",
    description: "Cutting and preparation in progress",
    percent: 35,
    bucket: "in_production",
  },
  {
    key: "assembly",
    label: "Assembly",
    shortLabel: "Assembly",
    description: "Frame / carcass assembly",
    percent: 50,
    bucket: "in_production",
  },
  {
    key: "foaming",
    label: "Foaming",
    shortLabel: "Foaming",
    description: "Foam and cushion work",
    percent: 65,
    bucket: "in_production",
  },
  {
    key: "upholstery",
    label: "Upholstery",
    shortLabel: "Upholstery",
    description: "Fabric and upholstery",
    percent: 75,
    bucket: "in_production",
  },
  {
    key: "finishing",
    label: "Finishing",
    shortLabel: "Finishing",
    description: "Sanding, stain, polish, final fit",
    percent: 85,
    bucket: "in_production",
  },
  {
    key: "quality_inspection",
    label: "Quality Inspection",
    shortLabel: "QC",
    description: "Final inspection before release",
    percent: 95,
    bucket: "quality",
  },
  {
    key: "completed",
    label: "Completed",
    shortLabel: "Completed",
    description: "Production finished — ready for cashier invoice",
    percent: 100,
    bucket: "ready_invoice",
  },
  {
    key: "ready_for_invoice",
    label: "Ready for Invoice",
    shortLabel: "Invoice",
    description: "Awaiting cashier invoice / settlement",
    percent: 100,
    bucket: "ready_invoice",
  },
  {
    key: "ready_for_delivery",
    label: "Ready for Delivery",
    shortLabel: "Dispatch",
    description: "Paid / settled — ready to deliver or pickup",
    percent: 100,
    bucket: "ready_delivery",
  },
  {
    key: "delivered",
    label: "Delivered",
    shortLabel: "Delivered",
    description: "Customer has received the order",
    percent: 100,
    bucket: "delivered",
  },
  {
    key: "closed",
    label: "Closed",
    shortLabel: "Closed",
    description: "Order closed — read only",
    percent: 100,
    bucket: "delivered",
  },
];

/**
 * Simplified milestones shown on the production timeline. The detailed
 * WORKSHOP_STAGES pipeline still drives progress %, but the customer-facing
 * timeline only surfaces these four steps.
 */
export const TIMELINE_STAGE_KEYS: WorkshopStage[] = [
  "order_received",
  "assigned",
  "ready_for_delivery",
  "closed",
];

export type TimelineStep = {
  def: WorkshopStageDef;
  status: "done" | "active" | "pending";
};

/**
 * Resolve the four-step timeline for an order. Any detailed production stage
 * between "assigned" and "ready_for_delivery" keeps the timeline on "Assigned".
 * Orders still awaiting a deposit show all steps as pending.
 */
export function resolveTimelineSteps(
  order: Pick<
    SalesOrderDoc,
    | "workshopStage"
    | "productionProgress"
    | "workshopProgress"
    | "status"
    | "amountPaid"
  >,
): TimelineStep[] {
  const milestones = TIMELINE_STAGE_KEYS.map((key) => ({
    key,
    index: stageIndex(key),
    def: stageDef(key),
  }));

  const awaitingDeposit =
    (order.amountPaid ?? 0) <= 0 &&
    !order.workshopStage &&
    !order.workshopProgress?.stage;

  if (awaitingDeposit) {
    return milestones.map((m) => ({
      def: m.def,
      status: "pending" as const,
    }));
  }

  const { stage } = resolveOrderProduction(order);
  const current = stageIndex(stage);

  // Highest milestone whose stage index has been reached.
  let activeIndex = milestones[0]!.index;
  for (const m of milestones) {
    if (current >= m.index) activeIndex = m.index;
  }
  const isClosed = stage === "closed";

  return milestones.map((m) => {
    const reached = current >= m.index;
    const active = m.index === activeIndex && !isClosed;
    return {
      def: m.def,
      status: active ? "active" : reached ? "done" : "pending",
    };
  });
}

/**
 * Which of the four timeline milestones the order currently sits on.
 * Detailed workshop stages between assigned and ready_for_delivery map to "assigned".
 */
export function resolveTimelineMilestone(
  order: Pick<
    SalesOrderDoc,
    "workshopStage" | "productionProgress" | "workshopProgress" | "status"
  >,
): WorkshopStage {
  const { stage } = resolveOrderProduction(order);
  if (stage === "closed") return "closed";
  if (
    stage === "delivered" ||
    stage === "ready_for_delivery" ||
    stage === "ready_for_invoice" ||
    stage === "completed"
  ) {
    return "ready_for_delivery";
  }
  if (stage === "order_received") return "order_received";
  return "assigned";
}

/** True once workshop work has started (assigned or later). */
export function isOrderWorkedOn(
  order: Pick<
    SalesOrderDoc,
    "workshopStage" | "productionProgress" | "workshopProgress" | "status"
  >,
): boolean {
  return resolveTimelineMilestone(order) !== "order_received";
}

/** Map legacy stage keys to the new pipeline. */
const LEGACY_STAGE_MAP: Record<string, WorkshopStage> = {
  received: "order_received",
  materials: "materials_allocated",
  framing: "assembly",
  finishing: "finishing",
  quality: "quality_inspection",
  ready: "ready_for_invoice",
};

export function normalizeWorkshopStage(
  stage: WorkshopStage | string | undefined,
): WorkshopStage {
  if (!stage) return "order_received";
  if (LEGACY_STAGE_MAP[stage]) return LEGACY_STAGE_MAP[stage]!;
  if (WORKSHOP_STAGES.some((s) => s.key === stage)) {
    return stage as WorkshopStage;
  }
  return "order_received";
}

export function stageIndex(stage: WorkshopStage | undefined): number {
  const key = normalizeWorkshopStage(stage);
  const i = WORKSHOP_STAGES.findIndex((s) => s.key === key);
  return i < 0 ? 0 : i;
}

export function stageDef(stage: WorkshopStage | undefined): WorkshopStageDef {
  return WORKSHOP_STAGES[stageIndex(stage)] ?? WORKSHOP_STAGES[0]!;
}

export function progressFromStage(
  stage: WorkshopStage,
  note?: string,
): Omit<WorkshopProgress, "updatedAt" | "updatedBy"> {
  const normalized = normalizeWorkshopStage(stage);
  const def = stageDef(normalized);
  return {
    stage: normalized,
    percent: def.percent,
    ...(note?.trim() ? { note: note.trim() } : {}),
  };
}

export function stageFromOrderStatus(
  status: SalesOrderStatus | string | undefined,
): WorkshopStage {
  switch (status) {
    case "delivered":
      return "delivered";
    case "closed":
      return "closed";
    case "ready":
    case "invoiced":
    case "on_credit":
    case "fulfilled":
      return "ready_for_invoice";
    case "processing":
      return "assembly";
    case "pending":
    case "pending_processing":
    case "draft":
    default:
      return "order_received";
  }
}

/** Resolve current stage + percent from order document (new + legacy fields). */
export function resolveOrderProduction(
  order: Pick<
    SalesOrderDoc,
    "workshopStage" | "productionProgress" | "workshopProgress" | "status"
  >,
): { stage: WorkshopStage; percent: number; note?: string } {
  const raw =
    order.workshopStage ||
    order.workshopProgress?.stage ||
    stageFromOrderStatus(order.status);
  const stage = normalizeWorkshopStage(raw);
  const percent =
    order.productionProgress ??
    order.workshopProgress?.percent ??
    stageDef(stage).percent;
  return {
    stage,
    percent: Math.min(100, Math.max(0, percent)),
    note: order.workshopProgress?.note,
  };
}

export function resolveWorkshopProgress(
  progress: WorkshopProgress | undefined,
  status: SalesOrderStatus | string | undefined,
): WorkshopProgress {
  if (progress?.stage) {
    const stage = normalizeWorkshopStage(progress.stage);
    return {
      ...progress,
      stage,
      percent: progress.percent ?? stageDef(stage).percent,
    };
  }
  return progressFromStage(stageFromOrderStatus(status));
}

export function statusForWorkshopStage(
  stage: WorkshopStage,
): SalesOrderStatus {
  const s = normalizeWorkshopStage(stage);
  if (s === "order_received") return "pending_processing";
  if (s === "ready_for_invoice" || s === "completed") return "ready";
  if (s === "delivered") return "delivered";
  if (s === "closed") return "closed";
  if (s === "ready_for_delivery") return "ready";
  return "processing";
}

export function invoiceStatusForStage(stage: WorkshopStage): InvoiceStatus | undefined {
  const s = normalizeWorkshopStage(stage);
  if (s === "completed" || s === "ready_for_invoice") return "ready_for_invoice";
  if (s === "ready_for_delivery" || s === "delivered" || s === "closed") {
    return undefined; // leave existing invoiced status
  }
  return "pending";
}

export function deliveryStatusForStage(
  stage: WorkshopStage,
): DeliveryStatus | undefined {
  const s = normalizeWorkshopStage(stage);
  if (s === "ready_for_delivery") return "ready";
  if (s === "delivered") return "delivered";
  if (s === "closed") return "closed";
  return undefined;
}

export function nextWorkshopStage(
  stage: WorkshopStage | undefined,
): WorkshopStage | null {
  const i = stageIndex(stage);
  if (i >= WORKSHOP_STAGES.length - 1) return null;
  return WORKSHOP_STAGES[i + 1]!.key;
}

/** Next step on the four-step store-manager timeline. */
export function nextTimelineStage(
  order: Pick<
    SalesOrderDoc,
    "workshopStage" | "productionProgress" | "workshopProgress" | "status"
  >,
): WorkshopStage | null {
  const current = resolveTimelineMilestone(order);
  const i = TIMELINE_STAGE_KEYS.indexOf(current);
  if (i < 0 || i >= TIMELINE_STAGE_KEYS.length - 1) return null;
  return TIMELINE_STAGE_KEYS[i + 1]!;
}

/** Progress % aligned to the four timeline milestones (25 / 50 / 75 / 100). */
export function timelineProgressPercent(
  order: Pick<
    SalesOrderDoc,
    "workshopStage" | "productionProgress" | "workshopProgress" | "status"
  >,
): number {
  const milestone = resolveTimelineMilestone(order);
  const i = TIMELINE_STAGE_KEYS.indexOf(milestone);
  if (i < 0) return 0;
  return Math.round(((i + 1) / TIMELINE_STAGE_KEYS.length) * 100);
}

/** Non–super-admin users may only move forward one timeline step at a time. */
export function canSetTimelineStage(params: {
  order: Pick<
    SalesOrderDoc,
    "workshopStage" | "productionProgress" | "workshopProgress" | "status"
  >;
  next: WorkshopStage;
  isSuperAdmin: boolean;
}): boolean {
  const current = resolveTimelineMilestone(params.order);
  const from = TIMELINE_STAGE_KEYS.indexOf(current);
  const to = TIMELINE_STAGE_KEYS.indexOf(params.next);
  if (to < 0 || from < 0) return false;
  if (params.isSuperAdmin) return to >= from;
  return to === from + 1;
}

/** Non–super-admin users may only move forward one stage at a time. */
export function canSetWorkshopStage(params: {
  current: WorkshopStage;
  next: WorkshopStage;
  isSuperAdmin: boolean;
}): boolean {
  if (params.isSuperAdmin) return true;
  const from = stageIndex(params.current);
  const to = stageIndex(params.next);
  if (to < from) return false;
  return to === from || to === from + 1;
}

export function isOrderReadOnly(order: Pick<SalesOrderDoc, "workshopStage" | "workshopProgress" | "deliveryStatus" | "status">): boolean {
  const stage = resolveOrderProduction(order).stage;
  return (
    stage === "delivered" ||
    stage === "closed" ||
    order.deliveryStatus === "delivered" ||
    order.deliveryStatus === "closed" ||
    order.status === "delivered" ||
    order.status === "closed"
  );
}

export function appendStageHistory(
  existing: WorkshopStageHistoryEntry[] | undefined,
  entry: WorkshopStageHistoryEntry,
): WorkshopStageHistoryEntry[] {
  return [...(existing ?? []), entry];
}

export type DashboardBucket =
  | "total"
  | "new"
  | "in_production"
  | "awaiting_materials"
  | "quality"
  | "ready_invoice"
  | "ready_delivery"
  | "delivered_today"
  | "overdue";

export function orderDashboardBucket(
  order: SalesOrderDoc,
  now = new Date(),
): DashboardBucket[] {
  const { stage } = resolveOrderProduction(order);
  const def = stageDef(stage);
  const buckets: DashboardBucket[] = ["total"];
  if (def.bucket === "new") buckets.push("new");
  if (def.bucket === "in_production") buckets.push("in_production");
  if (def.bucket === "awaiting_materials") buckets.push("awaiting_materials");
  if (def.bucket === "quality") buckets.push("quality");
  if (def.bucket === "ready_invoice") buckets.push("ready_invoice");
  if (def.bucket === "ready_delivery") buckets.push("ready_delivery");

  if (stage === "delivered" || stage === "closed") {
    const completedAt = order.completedAt;
    // Prefer updatedAt for delivered-today heuristic
    const raw = order.updatedAt;
    const d =
      raw && typeof (raw as { toDate?: () => Date }).toDate === "function"
        ? (raw as { toDate: () => Date }).toDate()
        : completedAt &&
            typeof (completedAt as { toDate?: () => Date }).toDate === "function"
          ? (completedAt as { toDate: () => Date }).toDate()
          : null;
    if (d) {
      const sameDay =
        d.getFullYear() === now.getFullYear() &&
        d.getMonth() === now.getMonth() &&
        d.getDate() === now.getDate();
      if (sameDay) buckets.push("delivered_today");
    }
  }

  if (
    order.expectedCompletionDate &&
    stage !== "delivered" &&
    stage !== "closed" &&
    stage !== "ready_for_delivery"
  ) {
    if (order.expectedCompletionDate < now.toISOString().slice(0, 10)) {
      buckets.push("overdue");
    }
  }

  return buckets;
}
