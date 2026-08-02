"use client";

import {
  resolveOrderProduction,
  resolveTimelineMilestone,
  resolveTimelineSteps,
  stageDef,
} from "@/lib/orders/workshop-progress";
import type { SalesOrderDoc, WorkshopProgress } from "@/types/firestore";

function SofaSilhouette({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 64 40" fill="none" aria-hidden>
      <path
        d="M8 28V18c0-3.3 2.7-6 6-6h36c3.3 0 6 2.7 6 6v10"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path
        d="M4 28h56v4c0 2.2-1.8 4-4 4H8c-2.2 0-4-1.8-4-4v-4z"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <path
        d="M14 18v6M50 18v6"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <circle cx="18" cy="34" r="2" fill="currentColor" />
      <circle cx="46" cy="34" r="2" fill="currentColor" />
    </svg>
  );
}

export function FurnitureProgress({
  order,
  progress,
  compact = false,
  showLabels = true,
}: {
  order?: Pick<
    SalesOrderDoc,
    | "status"
    | "workshopProgress"
    | "workshopStage"
    | "productionProgress"
    | "amountPaid"
  >;
  progress?: WorkshopProgress;
  compact?: boolean;
  showLabels?: boolean;
}) {
  const resolved = order
    ? resolveOrderProduction(order)
    : {
        stage: progress?.stage ?? "order_received",
        percent: progress?.percent ?? 5,
        note: progress?.note,
      };
  const percent = Math.min(100, Math.max(0, resolved.percent ?? 0));
  const timelineSource = {
    status: (order?.status ?? "pending_processing") as SalesOrderDoc["status"],
    workshopStage: order?.workshopStage ?? progress?.stage,
    productionProgress: order?.productionProgress ?? progress?.percent,
    workshopProgress: order?.workshopProgress ?? progress,
    amountPaid: order?.amountPaid ?? 0,
  };
  const milestone = stageDef(resolveTimelineMilestone(timelineSource));
  const steps = resolveTimelineSteps(timelineSource);

  if (compact) {
    return (
      <div className="min-w-[140px] max-w-[200px]">
        <div className="mb-1 flex items-center justify-between gap-2">
          <span className="truncate text-xs font-medium text-[var(--lf-ink)]">
            {milestone.shortLabel}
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
          <div className="furniture-progress-shine pointer-events-none absolute inset-y-0 w-1/3" />
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-[var(--lf-border)] bg-[var(--lf-cream)] p-5 shadow-[var(--shadow-soft)]">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--lf-muted)]">
            Production progress
          </p>
          <p className="mt-1 font-[family-name:var(--font-display)] text-xl text-[var(--lf-ink)]">
            {milestone.label}
          </p>
          <p className="mt-1 text-sm text-[var(--lf-muted)]">
            {milestone.description}
          </p>
          {resolved.note ? (
            <p className="mt-2 text-sm text-[var(--lf-ink)]">
              Note: {resolved.note}
            </p>
          ) : null}
        </div>
        <div className="furniture-progress-icon flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-[var(--lf-accent)]/10 text-[var(--lf-accent)]">
          <SofaSilhouette className="h-9 w-9" />
        </div>
      </div>

      <div className="relative mb-5 h-3 overflow-hidden rounded-full bg-[var(--lf-cream-dark)]">
        <div
          className="furniture-progress-fill h-full rounded-full btn-gradient-warm transition-[width] duration-700 ease-out"
          style={{ width: `${percent}%` }}
        />
        <div className="furniture-progress-shine pointer-events-none absolute inset-y-0 w-1/3" />
      </div>

      {showLabels ? (
        <ol className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {steps.map(({ def, status }, index) => {
            const done = status === "done";
            const active = status === "active";
            return (
              <li
                key={def.key}
                className={`rounded-xl border px-2.5 py-2 text-center transition-all duration-500 ${
                  active
                    ? "furniture-stage-active border-[var(--lf-accent)] bg-[var(--lf-accent)]/10"
                    : done
                      ? "border-[var(--lf-success-border)] bg-[var(--lf-success-bg)]"
                      : "border-[var(--lf-border)] bg-[var(--lf-cream)]"
                }`}
              >
                <div
                  className={`mx-auto mb-1.5 flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${
                    active
                      ? "btn-gradient-warm text-white"
                      : done
                        ? "bg-[var(--lf-success)] text-white"
                        : "bg-[var(--lf-cream-dark)] text-[var(--lf-muted)]"
                  }`}
                >
                  {done ? "✓" : index + 1}
                </div>
                <p
                  className={`text-[11px] font-semibold leading-tight ${
                    active
                      ? "text-[var(--lf-accent-dark)]"
                      : done
                        ? "text-[var(--lf-success-fg)]"
                        : "text-[var(--lf-muted)]"
                  }`}
                >
                  {def.label}
                </p>
              </li>
            );
          })}
        </ol>
      ) : null}

      <p className="mt-3 text-right text-sm font-semibold tabular-nums text-[var(--lf-accent)]">
        {percent}% complete
      </p>
    </div>
  );
}
