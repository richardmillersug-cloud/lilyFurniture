"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { RequirePermission } from "@/components/auth/require-auth";
import { ProductionProgressBar } from "@/components/orders/production-progress";
import { useAuth } from "@/components/providers/auth-provider";
import { useCollection } from "@/hooks/use-collection";
import {
  Alert,
  DataTable,
  EmptyState,
  Field,
  PageHeader,
  btnPrimaryClass,
  btnSecondaryClass,
  filterInputClass,
} from "@/components/ui/primitives";
import {
  ListDashboardCards,
  ListFilterPanel,
} from "@/components/ui/list-page-layout";
import { ListExportButtons } from "@/components/ui/list-export-buttons";
import type { ExportColumn } from "@/lib/export/list-export";
import { COLLECTIONS } from "@/lib/firebase/collections";
import {
  startWorkshopOrder,
  updateWorkshopStage,
} from "@/lib/orders/workshop-actions";
import {
  canSetTimelineStage,
  isOrderReadOnly,
  nextTimelineStage,
  resolveOrderProduction,
  resolveTimelineMilestone,
  stageDef,
} from "@/lib/orders/workshop-progress";
import type { SalesOrderDoc, WorkshopStage } from "@/types/firestore";

type QueueFilter =
  | "order_received"
  | "assigned"
  | "ready_for_delivery"
  | "closed"
  | "all";

function customerLabel(row: SalesOrderDoc) {
  return (
    row.customerSnapshot?.name ||
    (row.isWalkIn ? "Walk-in customer" : row.customerId) ||
    "—"
  );
}

function formatCreated(row: SalesOrderDoc): string {
  const raw = row.createdAt;
  if (raw && typeof (raw as { toDate?: () => Date }).toDate === "function") {
    return (raw as { toDate: () => Date }).toDate().toLocaleDateString();
  }
  return "—";
}

const trackingExportColumns: ExportColumn<SalesOrderDoc & { id: string }>[] = [
  { header: "Order", value: (r) => r.number || r.id },
  { header: "Customer", value: (r) => customerLabel(r) },
  { header: "Channel", value: (r) => r.orderChannel || "" },
  {
    header: "Items",
    value: (r) => {
      const count = r.items?.length ?? 0;
      const first = r.items?.[0]?.description;
      if (!count) return "";
      return first
        ? count > 1
          ? `${first} (+${count - 1})`
          : first
        : String(count);
    },
  },
  {
    header: "Stage",
    value: (r) => stageDef(resolveTimelineMilestone(r)).label,
  },
  {
    header: "Progress %",
    value: (r) => resolveOrderProduction(r).percent,
  },
  { header: "Assigned", value: (r) => r.assignedToName || "" },
  { header: "Received", value: (r) => formatCreated(r) },
];

const actionBtnClass = `${btnSecondaryClass} px-3 py-1.5 text-xs`;
const actionPrimaryClass = `${btnPrimaryClass} px-3 py-1.5 text-xs`;

/**
 * Store manager order progress — four steps until closed.
 */
export function OrderTrackingPage() {
  const { can, user, profile, hasRole } = useAuth();
  const canManage =
    can("sales_orders:write") ||
    can("inventory:write") ||
    hasRole("store_manager") ||
    hasRole("admin") ||
    hasRole("super_admin");
  const isSuperAdmin = hasRole("super_admin");

  const { docs, loading, error } = useCollection<SalesOrderDoc>(
    COLLECTIONS.sales_orders,
    { orderByField: "createdAt" },
  );

  const [search, setSearch] = useState("");
  const [queueFilter, setQueueFilter] = useState<QueueFilter>("all");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionOk, setActionOk] = useState<string | null>(null);

  const activeOrders = useMemo(
    () => docs.filter((o) => o.status !== "cancelled"),
    [docs],
  );

  const counts = useMemo(() => {
    const base: Record<QueueFilter, number> = {
      order_received: 0,
      assigned: 0,
      ready_for_delivery: 0,
      closed: 0,
      all: activeOrders.length,
    };
    for (const o of activeOrders) {
      const milestone = resolveTimelineMilestone(o);
      if (milestone in base && milestone !== "all") {
        base[milestone as Exclude<QueueFilter, "all">] += 1;
      }
    }
    return base;
  }, [activeOrders]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activeOrders.filter((row) => {
      const milestone = resolveTimelineMilestone(row);
      if (queueFilter !== "all" && milestone !== queueFilter) return false;
      if (q) {
        const hay = [
          row.number,
          customerLabel(row),
          row.customerSnapshot?.phone,
          row.assignedToName,
          stageDef(milestone).label,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [activeOrders, queueFilter, search]);

  async function onStart(order: SalesOrderDoc & { id: string }) {
    if (!user?.uid || !canManage) return;
    if (isOrderReadOnly(order)) {
      setActionError("This order is closed and cannot be updated.");
      return;
    }
    const name = profile?.displayName || user.email || "Workshop";
    if (
      !window.confirm(
        `Receive and assign ${order.number}?\n\nAssigned to: ${name}`,
      )
    ) {
      return;
    }
    setActionError(null);
    setActionOk(null);
    setBusyId(order.id);
    try {
      await startWorkshopOrder({
        order,
        actorId: user.uid,
        actorName: name,
      });
      setActionOk(`Assigned ${order.number} to ${name}`);
      setQueueFilter("assigned");
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Could not start order");
    } finally {
      setBusyId(null);
    }
  }

  async function onNextStage(order: SalesOrderDoc & { id: string }) {
    if (!user?.uid || !canManage) return;
    if (isOrderReadOnly(order)) {
      setActionError("This order is closed and cannot be updated.");
      return;
    }
    const next = nextTimelineStage(order);
    if (!next) {
      setActionError("This order is already at the final stage.");
      return;
    }
    if (
      !canSetTimelineStage({
        order,
        next,
        isSuperAdmin,
      })
    ) {
      setActionError("You can only advance one stage at a time.");
      return;
    }
    if (
      !window.confirm(
        `Update ${order.number} to “${stageDef(next).label}”?`,
      )
    ) {
      return;
    }
    setActionError(null);
    setActionOk(null);
    setBusyId(order.id);
    try {
      await updateWorkshopStage({
        order,
        stage: next,
        actorId: user.uid,
        actorName: profile?.displayName || user.email || "",
      });
      setActionOk(`Updated ${order.number} → ${stageDef(next).label}`);
      if (next === "ready_for_delivery" || next === "closed") {
        setQueueFilter(next);
      } else {
        setQueueFilter("assigned");
      }
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Update failed");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <RequirePermission permission="sales_orders:read">
      <PageHeader
        title="Order progress"
        description="Update orders through four stages: Received → Assigned → Ready for Delivery → Closed."
        backHref="/dashboard"
        backLabel="Back to Dashboard"
        action={
          <div className="flex flex-wrap items-center justify-end gap-2">
            <ListExportButtons
              title="Order progress"
              filenameBase="order-progress"
              columns={trackingExportColumns}
              rows={filtered}
              disabled={loading}
            />
            <Link href="/orders" className={btnSecondaryClass}>
              All orders
            </Link>
          </div>
        }
      />

      {error ? <Alert variant="error">{error}</Alert> : null}
      {actionError ? <Alert variant="error">{actionError}</Alert> : null}
      {actionOk ? (
        <p className="mb-3 rounded-md lf-msg-success px-3 py-2 text-sm">
          {actionOk}
        </p>
      ) : null}

      <ListDashboardCards
        cards={[
          { key: "order_received", label: "Order received" },
          { key: "assigned", label: "Assigned" },
          { key: "ready_for_delivery", label: "Ready for delivery" },
          { key: "closed", label: "Closed" },
          { key: "all", label: "All active" },
        ]}
        counts={counts}
        active={queueFilter}
        onSelect={(key) => setQueueFilter((key as QueueFilter) ?? "all")}
      />

      <ListFilterPanel>
        <Field label="Search">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Order number, customer, staff…"
            className={filterInputClass}
          />
        </Field>
      </ListFilterPanel>

      {loading ? (
        <p className="text-[var(--lf-muted)]">Loading…</p>
      ) : (
        <DataTable
          columns={[
            { key: "number", header: "Order" },
            { key: "customer", header: "Customer" },
            { key: "channel", header: "Channel" },
            { key: "items", header: "Items" },
            { key: "stage", header: "Stage" },
            { key: "progress", header: "Progress", className: "min-w-[160px]" },
            { key: "assigned", header: "Assigned" },
            { key: "created", header: "Received" },
            { key: "actions", header: "Actions", className: "min-w-[220px]" },
          ]}
          rows={filtered.map((row) => {
            const milestone = resolveTimelineMilestone(row);
            const next = nextTimelineStage(row);
            const readOnly = isOrderReadOnly(row);
            const atReceived = milestone === "order_received";
            const itemCount = row.items?.length ?? 0;
            const itemPreview =
              row.items?.[0]?.description ||
              (itemCount ? `${itemCount} item(s)` : "—");

            return {
              id: row.id,
              cells: {
                number: (
                  <Link
                    href={`/orders/${row.id}`}
                    className="font-medium text-[var(--lf-accent)] hover:underline"
                  >
                    {row.number || row.id}
                  </Link>
                ),
                customer: (
                  <div className="flex flex-col">
                    <span>{customerLabel(row)}</span>
                    {row.customerSnapshot?.phone ? (
                      <span className="text-xs text-[var(--lf-muted)]">
                        {row.customerSnapshot.phone}
                      </span>
                    ) : null}
                  </div>
                ),
                channel: (row.orderChannel || "—").toString(),
                items: (
                  <div className="max-w-[180px] truncate" title={itemPreview}>
                    {itemPreview}
                    {itemCount > 1 ? (
                      <span className="text-xs text-[var(--lf-muted)]">
                        {" "}
                        +{itemCount - 1}
                      </span>
                    ) : null}
                  </div>
                ),
                stage: stageDef(milestone).label,
                progress: <ProductionProgressBar order={row} timelineOnly />,
                assigned: row.assignedToName || "—",
                created: formatCreated(row),
                actions: (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Link
                      href={`/orders/${row.id}`}
                      className={actionBtnClass}
                    >
                      Open
                    </Link>
                    {canManage && !readOnly && atReceived ? (
                      <button
                        type="button"
                        disabled={busyId === row.id}
                        className={actionPrimaryClass}
                        onClick={() => void onStart(row)}
                      >
                        Assign
                      </button>
                    ) : null}
                    {canManage && !readOnly && !atReceived && next ? (
                      <button
                        type="button"
                        disabled={busyId === row.id}
                        className={actionPrimaryClass}
                        onClick={() => void onNextStage(row)}
                      >
                        Next: {stageDef(next).shortLabel}
                      </button>
                    ) : null}
                  </div>
                ),
              },
            };
          })}
          empty={
            <EmptyState
              title={
                queueFilter === "order_received"
                  ? "No orders waiting to be assigned"
                  : "No orders in this stage"
              }
              description={
                queueFilter === "order_received"
                  ? "New orders appear here until you assign them to workshop staff."
                  : "Try another stage card or search."
              }
            />
          }
        />
      )}
    </RequirePermission>
  );
}
