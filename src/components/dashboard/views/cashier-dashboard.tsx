"use client";

import Link from "next/link";
import { useState } from "react";
import {
  BarChartWidget,
  DonutChartWidget,
  GroupedBarChartWidget,
  HorizontalBarChartWidget,
} from "@/components/dashboard/charts";
import {
  DashboardTable,
  formatUgx,
  KpiCard,
  LiveBadge,
  StatusIndicator,
} from "@/components/dashboard/kpi";
import { useCashierMetrics } from "@/components/dashboard/hooks/use-cashier-metrics";
import { PageHeader, btnPrimaryClass, btnSecondaryClass } from "@/components/ui/primitives";

export function CashierDashboard({ displayName }: { displayName?: string }) {
  const { metrics, loading, updatedAt } = useCashierMetrics(true);
  const [reconcileMsg, setReconcileMsg] = useState<string | null>(null);
  const [actualInput, setActualInput] = useState("");

  function runReconcile() {
    const actual = Number(actualInput);
    if (!Number.isFinite(actual) || actual < 0) {
      setReconcileMsg("Enter a valid cash drawer count.");
      return;
    }
    const diff = actual - metrics.cashDrawerExpected;
    if (Math.abs(diff) < 1) {
      setReconcileMsg("Drawer balanced — expected matches actual.");
    } else if (diff > 0) {
      setReconcileMsg(
        `Over by ${formatUgx(diff)}. Expected ${formatUgx(metrics.cashDrawerExpected)}.`,
      );
    } else {
      setReconcileMsg(
        `Short by ${formatUgx(Math.abs(diff))}. Expected ${formatUgx(metrics.cashDrawerExpected)}.`,
      );
    }
  }

  return (
    <div className="space-y-8">
      <PageHeader
        title={`Cashier${displayName ? ` · ${displayName.split(" ")[0]}` : ""}`}
        description="Today’s sales, peak hours, and cash drawer reconciliation."
        action={<LiveBadge updatedAt={updatedAt} />}
      />

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label="Total sales (today)"
          value={formatUgx(metrics.totalSalesToday)}
          status="good"
          tooltip="Sum of order totals created today (excludes cancelled)."
          href="/orders"
          loading={loading}
        />
        <KpiCard
          label="Transaction count"
          value={metrics.transactionCount}
          hint="Orders created today"
          tooltip="Number of sales orders created today."
          href="/orders"
          loading={loading}
        />
        <KpiCard
          label="Average order value"
          value={formatUgx(metrics.averageOrderValue)}
          target="AOV = Total sales ÷ transactions"
          tooltip="Average order value for today’s orders."
          loading={loading}
        />
        <KpiCard
          label="Returns / refunds"
          value={formatUgx(metrics.returnsAmount)}
          status={metrics.returnsAmount > 0 ? "warn" : "good"}
          hint="Cancelled order value today"
          tooltip="Total of orders cancelled today (proxy for refunds)."
          loading={loading}
        />
      </section>

      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <GroupedBarChartWidget
          title="Sales by hour — today vs yesterday"
          data={metrics.salesByHour}
          primaryLabel="Today"
          secondaryLabel="Yesterday"
          money
          tooltip="Peak trading hours for staffing and upsell timing."
          loading={loading}
        />
        <HorizontalBarChartWidget
          title="Top 5 selling products (qty)"
          data={metrics.topProducts}
          tooltip="Units sold today — use for quick upsell prompts."
          loading={loading}
        />
      </section>

      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-bold uppercase tracking-[0.15em] text-[var(--lf-accent-dark)]">
            Recent transactions
          </h2>
          <Link href="/orders" className="text-xs font-semibold text-[var(--lf-accent-dark)] hover:underline">
            All orders →
          </Link>
        </div>
        <DashboardTable
          columns={[
            { key: "number", header: "Order" },
            { key: "customer", header: "Customer" },
            { key: "amount", header: "Amount", align: "right" },
            { key: "status", header: "Status" },
            { key: "when", header: "When" },
          ]}
          rows={metrics.recentTransactions.map((t) => ({
            id: t.id,
            cells: {
              number: (
                <Link href={`/orders/${t.id}`} className="font-medium hover:underline">
                  {t.number}
                </Link>
              ),
              customer: t.customer,
              amount: formatUgx(t.amount),
              status: (
                <StatusIndicator
                  status={
                    t.status === "Completed"
                      ? "good"
                      : t.status === "Refunded"
                        ? "critical"
                        : "warn"
                  }
                  label={t.status}
                />
              ),
              when: t.createdAt,
            },
          }))}
          empty="No transactions yet today."
        />
      </section>

      <section className="rounded-2xl border border-[var(--lf-border)] bg-[var(--lf-cream)] p-4 sm:p-6">
        <h2 className="text-sm font-bold uppercase tracking-[0.15em] text-[var(--lf-accent-dark)]">
          Quick reconcile
        </h2>
        <p className="mt-1 text-sm text-[var(--lf-accent)]">
          Compare cash drawer expected (cash payments today) vs. counted actual.
        </p>
        <div className="mt-4 flex flex-wrap items-end gap-3">
          <div>
            <p className="text-xs font-semibold text-[var(--lf-accent)]">Expected</p>
            <p className="font-[family-name:var(--font-display)] text-2xl text-[var(--lf-accent-dark)]">
              {formatUgx(metrics.cashDrawerExpected)}
            </p>
          </div>
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-semibold text-[var(--lf-accent-dark)]">Actual count</span>
            <input
              type="number"
              min={0}
              value={actualInput}
              onChange={(e) => setActualInput(e.target.value)}
              className="w-40 rounded-xl border border-[var(--lf-border)] bg-white px-3 py-2 text-[var(--lf-accent-dark)]"
              placeholder="0"
            />
          </label>
          <button type="button" className={btnSecondaryClass} onClick={runReconcile}>
            Quick reconcile
          </button>
          <Link href="/close-cash" className={btnPrimaryClass}>
            Close cash
          </Link>
          <Link href="/payments/new" className={btnSecondaryClass}>
            Record payment
          </Link>
        </div>
        {reconcileMsg ? (
          <p className="mt-3 text-sm font-medium text-[var(--lf-accent-dark)]" role="status">
            {reconcileMsg}
          </p>
        ) : null}
      </section>
    </div>
  );
}
