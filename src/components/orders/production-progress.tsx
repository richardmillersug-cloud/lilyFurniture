"use client";

import {
  resolveOrderProduction,
  resolveTimelineMilestone,
  resolveTimelineSteps,
  stageDef,
  timelineProgressPercent,
} from "@/lib/orders/workshop-progress";
import type { SalesOrderDoc, WorkshopStageHistoryEntry } from "@/types/firestore";

function formatWhen(value: WorkshopStageHistoryEntry["updatedAt"]): string {
  if (!value) return "—";
  if (typeof value === "string") {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? value : d.toLocaleString();
  }
  if (typeof (value as { toDate?: () => Date }).toDate === "function") {
    return (value as { toDate: () => Date }).toDate().toLocaleString();
  }
  return "—";
}

/** Compact production % bar for tables. */
export function ProductionProgressBar({
  order,
  timelineOnly = false,
}: {
  order: Pick<
    SalesOrderDoc,
    "workshopStage" | "productionProgress" | "workshopProgress" | "status"
  >;
  /** When true, show the four-step timeline label and progress. */
  timelineOnly?: boolean;
}) {
  const { percent: pipelinePercent } = resolveOrderProduction(order);
  const milestone = resolveTimelineMilestone(order);
  const def = stageDef(milestone);
  const percent = timelineOnly ? timelineProgressPercent(order) : pipelinePercent;

  return (
    <div className="min-w-[140px] max-w-[200px]">
      <div className="mb-1 flex items-center justify-between gap-2">
        <span className="truncate text-xs font-medium text-[var(--lf-ink)]">
          {def?.shortLabel ?? "Received"}
        </span>
        <span className="text-xs tabular-nums text-[var(--lf-muted)]">
          {percent}%
        </span>
      </div>
      <div className="relative h-2 overflow-hidden rounded-full bg-[var(--lf-cream-dark)]">
        <div
          className="furniture-progress-fill h-full rounded-full btn-gradient-warm"
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}

/** Full production timeline with history remarks. */
export function ProductionTimeline({
  order,
}: {
  order: SalesOrderDoc;
}) {
  const steps = resolveTimelineSteps(order);
  const historyByStage = new Map<string, WorkshopStageHistoryEntry>();
  for (const entry of order.stageHistory ?? []) {
    historyByStage.set(entry.stage, entry);
  }

  return (
    <ol className="space-y-3">
      {steps.map(({ def, status }) => {
        const done = status === "done";
        const active = status === "active";
        const hist = historyByStage.get(def.key);
        const mark = done ? "✓" : active ? "○" : "□";

        return (
          <li
            key={def.key}
            className={`rounded-xl border px-4 py-3 ${
              active
                ? "border-[var(--lf-accent)] bg-[var(--lf-accent)]/8"
                : done
                  ? "border-[var(--lf-success-border)] bg-[var(--lf-success-bg)]"
                  : "border-[var(--lf-border)] bg-[var(--lf-cream)]"
            }`}
          >
            <div className="flex items-start gap-3">
              <span
                className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                  active
                    ? "btn-gradient-warm text-white"
                    : done
                      ? "bg-[var(--lf-success)] text-white"
                      : "bg-[var(--lf-cream-dark)] text-[var(--lf-muted)]"
                }`}
              >
                {mark}
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-[var(--lf-ink)]">
                  {def.label}
                </p>
                <p className="text-sm text-[var(--lf-muted)]">{def.description}</p>
                {hist ? (
                  <p className="mt-2 text-xs text-[var(--lf-ink)]">
                    {hist.updatedByName || hist.updatedBy} ·{" "}
                    {formatWhen(hist.updatedAt)}
                    {hist.remarks ? ` · ${hist.remarks}` : ""}
                  </p>
                ) : null}
              </div>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
