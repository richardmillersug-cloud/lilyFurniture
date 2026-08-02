"use client";

import Link from "next/link";
import {
  HeatmapWidget,
  StackedBarChartWidget,
  ThresholdBarChartWidget,
} from "@/components/dashboard/charts";
import {
  DashboardTable,
  formatUgx,
  KpiCard,
  LiveBadge,
  StatusIndicator,
} from "@/components/dashboard/kpi";
import { useStockManagerMetrics } from "@/components/dashboard/hooks/use-stock-manager-metrics";
import { PageHeader, btnPrimaryClass, btnSecondaryClass } from "@/components/ui/primitives";

export function StockManagerDashboard({ displayName }: { displayName?: string }) {
  const { metrics, loading, updatedAt } = useStockManagerMetrics(true);

  return (
    <div className="space-y-8">
      <PageHeader
        title={`Stock manager${displayName ? ` · ${displayName.split(" ")[0]}` : ""}`}
        description="Inventory health, reorder urgency, and order production tracking."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <LiveBadge updatedAt={updatedAt} />
            <Link href="/tracking" className={btnPrimaryClass}>
              Order progress
            </Link>
          </div>
        }
      />

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label="Total SKUs"
          value={metrics.totalSkus}
          tooltip="Distinct product / material codes on hand across branches."
          href="/inventory"
          loading={loading}
        />
        <KpiCard
          label="Out of stock"
          value={metrics.outOfStockCount}
          status={metrics.outOfStockCount > 0 ? "critical" : "good"}
          target="Target: 0"
          tooltip="Inventory lines with quantity on hand ≤ 0."
          href="/inventory"
          loading={loading}
        />
        <KpiCard
          label="Inventory turnover"
          value={metrics.inventoryTurnover}
          hint="Movements ÷ average on-hand (proxy)"
          tooltip="Simplified turnover: stock movements divided by total on-hand units."
          loading={loading}
        />
        <KpiCard
          label="Shrinkage / waste %"
          value={`${metrics.shrinkagePercent}%`}
          status={metrics.shrinkagePercent > 5 ? "warn" : "good"}
          target="Target: ≤ 5%"
          tooltip="Negative stock adjustments as a share of on-hand quantity."
          loading={loading}
        />
      </section>

      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <StackedBarChartWidget
          title="Inventory value by category"
          data={metrics.valueByCategory}
          tooltip="Raw materials vs WIP estimate vs finished goods value (cost × qty)."
          loading={loading}
        />
        <ThresholdBarChartWidget
          title="Low stock alert (below reorder)"
          data={metrics.lowStockAlerts}
          tooltip="Items at or below reorder level, sorted by urgency."
          loading={loading}
          action={
            <Link
              href="/purchases/new"
              className="inline-flex items-center rounded-lg bg-[var(--lf-accent)] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[var(--lf-accent-dark)]"
            >
              Generate purchase order
            </Link>
          }
        />
      </section>

      <section>
        <HeatmapWidget
          title="Stock movement by weekday"
          data={metrics.movementHeatmap}
          tooltip="Receiving / shipping intensity by day and time band — spot bottlenecks."
          loading={loading}
        />
      </section>

      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-bold uppercase tracking-[0.15em] text-[var(--lf-accent-dark)]">
            Critical reorder list
          </h2>
          <div className="flex gap-2">
            <Link href="/purchases/new" className={btnPrimaryClass}>
              Generate purchase order
            </Link>
            <Link href="/stock-transactions/new" className={btnSecondaryClass}>
              Record movement
            </Link>
          </div>
        </div>
        <DashboardTable
          columns={[
            { key: "name", header: "Item" },
            { key: "sku", header: "SKU" },
            { key: "onHand", header: "On hand", align: "right" },
            { key: "reorder", header: "Reorder", align: "right" },
            { key: "lead", header: "Lead time" },
            { key: "cost", header: "Unit cost", align: "right" },
            { key: "supplier", header: "Supplier" },
            { key: "status", header: "Status" },
          ]}
          rows={metrics.criticalReorder.map((r) => ({
            id: r.id,
            cells: {
              name: r.name,
              sku: r.sku,
              onHand: r.onHand,
              reorder: r.reorderLevel,
              lead: `${r.leadTimeDays} days`,
              cost: formatUgx(r.unitCost),
              supplier: r.supplier,
              status: (
                <StatusIndicator
                  status={r.onHand <= 0 ? "critical" : "warn"}
                  label={r.onHand <= 0 ? "Out of stock" : "Low"}
                />
              ),
            },
          }))}
          empty="No items below reorder level — inventory looks healthy."
        />
      </section>
    </div>
  );
}
