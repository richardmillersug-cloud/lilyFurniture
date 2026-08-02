"use client";

import Link from "next/link";
import {
  BarChartWidget,
  DonutChartWidget,
  GroupedBarChartWidget,
} from "@/components/dashboard/charts";
import {
  DashboardTable,
  formatUgx,
  KpiCard,
  LiveBadge,
} from "@/components/dashboard/kpi";
import { useSuperAdminMetrics } from "@/components/dashboard/hooks/use-super-admin-metrics";
import type { SuperAdminMetrics } from "@/components/dashboard/types";
import { PageHeader, btnPrimaryClass, btnSecondaryClass } from "@/components/ui/primitives";

function exportCsv(metrics: SuperAdminMetrics) {
  const lines = [
    "Section,Label,Value",
    `KPI,Revenue MTD,${metrics.revenueMtd}`,
    `KPI,Net profit margin %,${metrics.netProfitMargin}`,
    `KPI,OTIF %,${metrics.otifPercent}`,
    `KPI,Active users,${metrics.activeUsers}`,
    ...metrics.revenueVsProfit.map(
      (r) => `Revenue vs profit,${r.label},${r.primary},${r.secondary}`,
    ),
    ...metrics.salesByCashier.map((r) => `Sales by cashier,${r.name},${r.value}`),
    ...metrics.salesByCategory.map((r) => `Sales by category,${r.name},${r.value}`),
  ];
  const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `lily-executive-report-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export function SuperAdminDashboard({ displayName }: { displayName?: string }) {
  const { metrics, loading, updatedAt } = useSuperAdminMetrics(true);

  return (
    <div className="space-y-8">
      <PageHeader
        title={`Executive${displayName ? ` · ${displayName.split(" ")[0]}` : ""}`}
        description="Business health, team productivity, and system activity."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <LiveBadge updatedAt={updatedAt} />
            <button
              type="button"
              className={btnSecondaryClass}
              onClick={() => exportCsv(metrics)}
            >
              Export full report (CSV)
            </button>
            <Link href="/users" className={btnPrimaryClass}>
              User management
            </Link>
          </div>
        }
      />

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label="Total revenue (MTD)"
          value={formatUgx(metrics.revenueMtd)}
          status="good"
          tooltip="Customer payments received this calendar month."
          href="/payments"
          loading={loading}
        />
        <KpiCard
          label="Net profit margin"
          value={`${metrics.netProfitMargin}%`}
          status={metrics.netProfitMargin >= 20 ? "good" : metrics.netProfitMargin >= 10 ? "warn" : "critical"}
          target="Benchmark: ≥ 20%"
          tooltip="(Revenue − estimated COGS) ÷ Revenue for the month."
          loading={loading}
        />
        <KpiCard
          label="OTIF %"
          value={`${metrics.otifPercent}%`}
          status={metrics.otifPercent >= 90 ? "good" : metrics.otifPercent >= 70 ? "warn" : "critical"}
          target="On-Time In-Full · Target ≥ 90%"
          tooltip="Share of delivered/closed orders completed on or before expected date."
          href="/orders"
          loading={loading}
        />
        <KpiCard
          label="Active users"
          value={metrics.activeUsers}
          tooltip="Staff accounts with status = active."
          href="/users"
          loading={loading}
        />
      </section>

      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <GroupedBarChartWidget
          title="Revenue vs gross profit (6 months)"
          data={metrics.revenueVsProfit}
          primaryLabel="Revenue"
          secondaryLabel="Gross profit"
          money
          tooltip="Monthly incoming payments vs estimated gross profit."
          loading={loading}
        />
        <BarChartWidget
          title="Sales performance by cashier"
          data={metrics.salesByCashier}
          money
          tooltip="Order value created by each staff member this month."
          loading={loading}
        />
      </section>

      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <DonutChartWidget
          title="Sales by product category"
          data={metrics.salesByCategory}
          tooltip="MTD order line totals by category (max 5 slices)."
          loading={loading}
        />
        <div className="rounded-2xl border border-[var(--lf-border)] bg-[var(--lf-cream)] p-4">
          <h3 className="mb-3 text-[11px] font-semibold uppercase tracking-wide text-[var(--lf-accent)]">
            Shortcuts
          </h3>
          <div className="flex flex-wrap gap-2">
            <Link href="/users" className={btnPrimaryClass}>
              User management
            </Link>
            <Link href="/audit-logs" className={btnSecondaryClass}>
              Audit logs
            </Link>
            <Link href="/settings" className={btnSecondaryClass}>
              Company settings
            </Link>
            <Link href="/reports" className={btnSecondaryClass}>
              Reports
            </Link>
            <button
              type="button"
              className={btnSecondaryClass}
              onClick={() => {
                exportCsv(metrics);
                window.print();
              }}
            >
              Export PDF (print)
            </button>
          </div>
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-bold uppercase tracking-[0.15em] text-[var(--lf-accent-dark)]">
            System activity log
          </h2>
          <Link href="/audit-logs" className="text-xs font-semibold text-[var(--lf-accent-dark)] hover:underline">
            Full audit trail →
          </Link>
        </div>
        <DashboardTable
          columns={[
            { key: "when", header: "When" },
            { key: "action", header: "Action" },
            { key: "actor", header: "Actor" },
            { key: "entity", header: "Entity" },
          ]}
          rows={metrics.activityLog.map((a) => ({
            id: a.id,
            cells: {
              when: a.when,
              action: a.action,
              actor: a.actor,
              entity: a.entity,
            },
          }))}
          empty="No recent audit events."
        />
      </section>
    </div>
  );
}
