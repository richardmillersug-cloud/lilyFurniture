"use client";

import type { InstallmentPlanDoc, SalesOrderDoc } from "@/types/firestore";

export type PaymentProgressValues = {
  paid: number;
  total: number;
  percent: number;
  settlementLabel: string;
};

/** Resolve paid / total from order + optional linked installment plan. */
export function resolvePaymentProgress(
  order: Pick<
    SalesOrderDoc,
    "amountPaid" | "grandTotal" | "settlementType" | "installmentPlanId"
  >,
  plan?: Pick<InstallmentPlanDoc, "amountPaid" | "totalAmount" | "status"> | null,
): PaymentProgressValues {
  const total =
    plan && plan.totalAmount > 0
      ? plan.totalAmount
      : Math.max(order.grandTotal ?? 0, 0);
  const paid = plan
    ? Math.max(plan.amountPaid ?? 0, 0)
    : Math.max(order.amountPaid ?? 0, 0);
  const percent =
    total <= 0 ? 0 : Math.min(100, Math.round((paid / total) * 100));
  const fullyPaid =
    plan?.status === "completed" || (total > 0 && paid >= total);

  let settlementLabel = "Pending";

  if (fullyPaid) {
    if (order.settlementType === "credit") {
      settlementLabel = "Credit Balance Cleared";
    } else {
      settlementLabel = "Fully Paid";
    }
  } else if (order.settlementType === "cash") {
    settlementLabel = paid > 0 ? "Partial Payment" : "Cash";
  } else if (order.settlementType === "credit") {
    settlementLabel = paid > 0 ? "Partial Payment" : "Credit";
  } else if (order.settlementType === "installment") {
    if (paid <= 0) settlementLabel = "Installment";
    else if (paid < total * 0.35) settlementLabel = "Deposit Paid";
    else settlementLabel = "Partial Payment";
  } else if (paid > 0) {
    if (paid < total * 0.35) settlementLabel = "Deposit Paid";
    else settlementLabel = "Partial Payment";
  } else {
    settlementLabel = "Pending";
  }

  return { paid, total, percent, settlementLabel };
}

function formatMoney(n: number) {
  return `UGX ${n.toLocaleString()}`;
}

export function PaymentProgress({
  order,
  plan,
  compact = false,
}: {
  order: Pick<
    SalesOrderDoc,
    "amountPaid" | "grandTotal" | "settlementType" | "installmentPlanId"
  >;
  plan?: Pick<InstallmentPlanDoc, "amountPaid" | "totalAmount" | "status"> | null;
  compact?: boolean;
}) {
  const { paid, total, percent, settlementLabel } = resolvePaymentProgress(
    order,
    plan,
  );

  if (compact) {
    return (
      <div className="min-w-[140px] max-w-[220px]">
        <div className="mb-1 flex items-center justify-between gap-2">
          <span className="truncate text-xs font-medium text-[var(--lf-ink)]">
            {settlementLabel}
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
        <p className="mt-1 text-[11px] tabular-nums text-[var(--lf-muted)]">
          {formatMoney(paid)} / {formatMoney(total)}
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-[var(--lf-border)] bg-[var(--lf-cream)] p-5 shadow-[var(--shadow-soft)]">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-[var(--lf-muted)]">
            Payment progress
          </p>
          <p className="mt-1 font-[family-name:var(--font-display)] text-2xl text-[var(--lf-ink)]">
            {settlementLabel}
          </p>
        </div>
        <p className="text-sm font-semibold tabular-nums text-[var(--lf-ink)]">
          {percent}%
        </p>
      </div>
      <div className="relative mt-4 h-3 overflow-hidden rounded-full bg-[var(--lf-cream-dark)]">
        <div
          className="furniture-progress-fill h-full rounded-full btn-gradient-warm"
          style={{ width: `${percent}%` }}
        />
        <div className="furniture-progress-shine pointer-events-none absolute inset-y-0 w-1/3" />
      </div>
      <p className="mt-3 text-sm tabular-nums text-[var(--lf-muted)]">
        Paid {formatMoney(paid)} of {formatMoney(total)}
      </p>
    </div>
  );
}
