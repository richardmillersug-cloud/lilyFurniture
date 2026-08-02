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
  StatusBadge,
  btnPrimaryClass,
  btnSecondaryClass,
  fieldInputClass,
  filterDateInputClass,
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
  assignWorkshopStaff,
  updateWorkshopStage,
} from "@/lib/orders/workshop-actions";
import {
  TIMELINE_STAGE_KEYS,
  WORKSHOP_STAGES,
  canSetWorkshopStage,
  isOrderReadOnly,
  isOrderWorkedOn,
  nextWorkshopStage,
  orderDashboardBucket,
  resolveOrderProduction,
  resolveTimelineMilestone,
  stageDef,
} from "@/lib/orders/workshop-progress";
import type {
  OrderPriority,
  SalesOrderDoc,
  UserDoc,
  WorkshopStage,
} from "@/types/firestore";

type DashKey =
  | "total"
  | "new"
  | "in_production"
  | "awaiting_materials"
  | "quality"
  | "ready_invoice"
  | "ready_delivery"
  | "delivered_today"
  | "overdue";

/** Store-manager Orders page cards (4-step timeline + all worked on). */
type OrdersDashKey =
  | "worked_on"
  | "assigned"
  | "ready_for_delivery"
  | "closed";

function customerLabel(row: SalesOrderDoc) {
  return (
    row.customerSnapshot?.name ||
    (row.isWalkIn ? "Walk-in customer" : row.customerId) ||
    "—"
  );
}

function paymentStatusLabel(row: SalesOrderDoc): string {
  if (row.settlementType === "cash") return "Cash · Paid";
  if (row.settlementType === "credit") return "On credit";
  if (row.settlementType === "installment") {
    const total = row.grandTotal || 0;
    const paid = row.amountPaid || 0;
    if (total > 0 && paid >= total) return "Installment · Paid";
    return `Installment · UGX ${paid.toLocaleString()}`;
  }
  if ((row.amountPaid || 0) > 0) return "Partial";
  return "Unpaid";
}

function invoiceStatusLabel(row: SalesOrderDoc): string {
  if (row.settlementType || row.status === "invoiced" || row.status === "on_credit") {
    return row.status === "on_credit" ? "On credit" : "Invoiced";
  }
  if (row.invoiceStatus === "ready_for_invoice") return "Ready for invoice";
  return "Pending";
}

function deliveryStatusLabel(row: SalesOrderDoc): string {
  const { stage } = resolveOrderProduction(row);
  const ds = row.deliveryStatus;
  if (ds === "delivered" || stage === "delivered") return "Delivered";
  if (ds === "closed" || stage === "closed") return "Closed";
  if (ds === "out_for_delivery") return "Out for delivery";
  if (
    ds === "ready" ||
    ds === "ready_for_delivery" ||
    stage === "ready_for_delivery"
  ) {
    return "Ready";
  }
  return "Pending";
}

function formatCreated(row: SalesOrderDoc): string {
  const raw = row.createdAt;
  if (raw && typeof (raw as { toDate?: () => Date }).toDate === "function") {
    return (raw as { toDate: () => Date }).toDate().toLocaleDateString();
  }
  return "—";
}

const salesOrderExportColumns: ExportColumn<SalesOrderDoc & { id: string }>[] =
  [
    { header: "Order", value: (r) => r.number || r.id },
    { header: "Customer", value: (r) => customerLabel(r) },
    { header: "Channel", value: (r) => r.orderChannel || "" },
    {
      header: "Stage",
      value: (r) => stageDef(resolveOrderProduction(r).stage).label,
    },
    {
      header: "Progress %",
      value: (r) => resolveOrderProduction(r).percent,
    },
    { header: "Priority", value: (r) => r.priority || "normal" },
    { header: "Invoice", value: (r) => invoiceStatusLabel(r) },
    { header: "Payment", value: (r) => paymentStatusLabel(r) },
    { header: "Delivery", value: (r) => deliveryStatusLabel(r) },
    { header: "Total", value: (r) => r.grandTotal ?? 0 },
  ];

function canInvoiceOrder(row: SalesOrderDoc) {
  const status = row.status || "";
  if (
    status === "invoiced" ||
    status === "on_credit" ||
    status === "cancelled" ||
    row.settlementType
  ) {
    return false;
  }
  const { stage } = resolveOrderProduction(row);
  return (
    row.invoiceStatus === "ready_for_invoice" ||
    stage === "completed" ||
    stage === "ready_for_invoice"
  );
}

export default function OrdersPage() {
  const { can, user, profile, hasRole } = useAuth();
  const canManage =
    can("inventory:write") ||
    hasRole("store_manager") ||
    hasRole("super_admin") ||
    hasRole("admin");
  const canWritePayments = can("payments:write");
  const isSuperAdmin = hasRole("super_admin");
  const isStoreManager = hasRole("store_manager") && !hasRole("admin") && !hasRole("super_admin");

  const { docs, loading, error } = useCollection<SalesOrderDoc>(
    COLLECTIONS.sales_orders,
    { orderByField: "createdAt" },
  );
  const { docs: users } = useCollection<UserDoc>(COLLECTIONS.users, {
    orderByField: "createdAt",
  });

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [stageFilter, setStageFilter] = useState("");
  const [staffFilter, setStaffFilter] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");
  const [channelFilter, setChannelFilter] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [dashFilter, setDashFilter] = useState<DashKey | null>(null);
  const [ordersDashFilter, setOrdersDashFilter] =
    useState<OrdersDashKey>("worked_on");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionOk, setActionOk] = useState<string | null>(null);
  const [panelOrderId, setPanelOrderId] = useState<string | null>(null);
  const [panelMode, setPanelMode] = useState<"assign" | "stage" | null>(null);
  const [assignStaffId, setAssignStaffId] = useState("");
  const [assignPriority, setAssignPriority] = useState<OrderPriority>("normal");
  const [assignDate, setAssignDate] = useState("");
  const [stageSelect, setStageSelect] = useState<WorkshopStage>("order_received");
  const [stageRemarks, setStageRemarks] = useState("");

  const staffOptions = useMemo(
    () =>
      users.filter(
        (u) =>
          u.status === "active" &&
          (u.roles?.includes("store_manager") ||
            u.roles?.includes("admin") ||
            u.roles?.includes("super_admin") ||
            u.roles?.includes("cashier")),
      ),
    [users],
  );

  const counts = useMemo(() => {
    const base: Record<DashKey, number> = {
      total: 0,
      new: 0,
      in_production: 0,
      awaiting_materials: 0,
      quality: 0,
      ready_invoice: 0,
      ready_delivery: 0,
      delivered_today: 0,
      overdue: 0,
    };
    for (const o of docs) {
      if (o.status === "cancelled") continue;
      for (const b of orderDashboardBucket(o)) {
        base[b] += 1;
      }
    }
    return base;
  }, [docs]);

  const ordersCounts = useMemo(() => {
    const base: Record<OrdersDashKey, number> = {
      worked_on: 0,
      assigned: 0,
      ready_for_delivery: 0,
      closed: 0,
    };
    for (const o of docs) {
      if (o.status === "cancelled") continue;
      if (!isOrderWorkedOn(o)) continue;
      base.worked_on += 1;
      const milestone = resolveTimelineMilestone(o);
      if (milestone === "assigned") base.assigned += 1;
      else if (milestone === "ready_for_delivery") base.ready_for_delivery += 1;
      else if (milestone === "closed") base.closed += 1;
    }
    return base;
  }, [docs]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return docs.filter((row) => {
      if (row.status === "cancelled") return false;
      const { stage } = resolveOrderProduction(row);
      const milestone = resolveTimelineMilestone(row);

      if (isStoreManager) {
        // Orders page: only list orders that have been worked on.
        if (!isOrderWorkedOn(row)) return false;
        if (ordersDashFilter === "assigned" && milestone !== "assigned") {
          return false;
        }
        if (
          ordersDashFilter === "ready_for_delivery" &&
          milestone !== "ready_for_delivery"
        ) {
          return false;
        }
        if (ordersDashFilter === "closed" && milestone !== "closed") {
          return false;
        }
      } else if (dashFilter) {
        if (!orderDashboardBucket(row).includes(dashFilter)) return false;
      }

      if (statusFilter && (row.status || "") !== statusFilter) return false;
      if (stageFilter) {
        if (isStoreManager) {
          if (milestone !== stageFilter) return false;
        } else if (stage !== stageFilter) {
          return false;
        }
      }
      if (staffFilter && row.assignedTo !== staffFilter) return false;
      if (priorityFilter && (row.priority || "normal") !== priorityFilter) {
        return false;
      }
      if (channelFilter && (row.orderChannel || "") !== channelFilter) {
        return false;
      }
      if (dateFrom || dateTo) {
        const created = row.createdAt;
        const d =
          created && typeof (created as { toDate?: () => Date }).toDate === "function"
            ? (created as { toDate: () => Date }).toDate()
            : null;
        if (d) {
          const iso = d.toISOString().slice(0, 10);
          if (dateFrom && iso < dateFrom) return false;
          if (dateTo && iso > dateTo) return false;
        }
      }
      if (q) {
        const hay = [
          row.number,
          customerLabel(row),
          row.customerSnapshot?.phone,
          row.customerId,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    docs,
    search,
    statusFilter,
    stageFilter,
    staffFilter,
    priorityFilter,
    channelFilter,
    dateFrom,
    dateTo,
    dashFilter,
    ordersDashFilter,
    isStoreManager,
  ]);

  const panelOrder = filtered.find((o) => o.id === panelOrderId) ?? null;

  async function runStageUpdate(
    order: SalesOrderDoc & { id: string },
    stage: WorkshopStage,
    remarks?: string,
  ) {
    if (!user?.uid) return;
    if (isOrderReadOnly(order)) {
      setActionError("Delivered / closed orders are read-only.");
      return;
    }
    const current = resolveOrderProduction(order).stage;
    if (
      !canSetWorkshopStage({
        current,
        next: stage,
        isSuperAdmin,
      })
    ) {
      setActionError("You can only advance one stage at a time.");
      return;
    }
    if (!window.confirm(`Update ${order.number} to “${stageDef(stage).label}”?`)) {
      return;
    }
    setActionError(null);
    setActionOk(null);
    setBusyId(order.id);
    try {
      await updateWorkshopStage({
        order,
        stage,
        remarks,
        actorId: user.uid,
        actorName: profile?.displayName || user.email || "",
      });
      setActionOk(`Updated ${order.number} → ${stageDef(stage).label}`);
      setPanelMode(null);
      setPanelOrderId(null);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Update failed");
    } finally {
      setBusyId(null);
    }
  }

  async function runAssign() {
    if (!panelOrder || !user?.uid || !assignStaffId) return;
    const staff = staffOptions.find((u) => u.id === assignStaffId);
    if (!staff) return;
    setBusyId(panelOrder.id);
    setActionError(null);
    try {
      await assignWorkshopStaff({
        order: panelOrder,
        staffId: staff.id,
        staffName: staff.displayName || staff.email,
        actorId: user.uid,
        actorName: profile?.displayName || "",
        priority: assignPriority,
        expectedCompletionDate: assignDate || undefined,
      });
      setActionOk(`Assigned ${panelOrder.number} to ${staff.displayName}`);
      setPanelMode(null);
      setPanelOrderId(null);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Assign failed");
    } finally {
      setBusyId(null);
    }
  }

  const cards: { key: DashKey; label: string }[] = [
    { key: "total", label: "Total Orders" },
    { key: "new", label: "New Orders" },
    { key: "in_production", label: "In Production" },
    { key: "ready_invoice", label: "Ready for Invoice" },
  ];

  const ordersCards: { key: OrdersDashKey; label: string }[] = [
    { key: "worked_on", label: "All worked on" },
    { key: "assigned", label: "Assigned" },
    { key: "ready_for_delivery", label: "Ready for delivery" },
    { key: "closed", label: "Closed" },
  ];

  const stageOptions = isStoreManager
    ? TIMELINE_STAGE_KEYS.filter((k) => k !== "order_received").map((key) =>
        stageDef(key),
      )
    : WORKSHOP_STAGES;

  return (
    <RequirePermission permission="sales_orders:read">
      <PageHeader
        title="Orders"
        description={
          isStoreManager
            ? "All orders worked on in the workshop — assigned through closed."
            : canManage
              ? "Create and manage customer orders, workshop production, and payment status through invoice."
              : "Create orders, track payment progress (pending, deposit, paid), and issue invoice / receipt."
        }
        backHref="/dashboard"
        backLabel="Back to Dashboard"
        action={
          <div className="flex flex-wrap items-center justify-end gap-2">
            <ListExportButtons
              title="Orders"
              filenameBase="orders"
              columns={salesOrderExportColumns}
              rows={filtered}
              disabled={loading}
            />
            {can("sales_orders:create") || can("sales_orders:write") ? (
              <Link href="/orders/new" className={btnPrimaryClass}>
                New order
              </Link>
            ) : null}
          </div>
        }
      />

      {error ? (
        <p className="mb-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      ) : null}
      {actionError ? (
        <div className="mb-4">
          <Alert variant="error">{actionError}</Alert>
        </div>
      ) : null}
      {actionOk ? (
        <div className="mb-4">
          <Alert variant="success">{actionOk}</Alert>
        </div>
      ) : null}

      {isStoreManager ? (
        <ListDashboardCards
          cards={ordersCards}
          counts={ordersCounts}
          active={ordersDashFilter}
          onSelect={(key) => setOrdersDashFilter(key ?? "worked_on")}
        />
      ) : (
        <ListDashboardCards
          cards={cards}
          counts={counts}
          active={dashFilter}
          onSelect={setDashFilter}
        />
      )}

      <ListFilterPanel>
        <Field label="Search" className="sm:col-span-2">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className={filterInputClass}
            placeholder="Order #, customer, phone…"
          />
        </Field>
        <Field label="Workshop stage">
          <select
            value={stageFilter}
            onChange={(e) => setStageFilter(e.target.value)}
            className={filterInputClass}
          >
            <option value="">All stages</option>
            {stageOptions.map((s) => (
              <option key={s.key} value={s.key}>
                {s.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Channel">
          <select
            value={channelFilter}
            onChange={(e) => setChannelFilter(e.target.value)}
            className={filterInputClass}
          >
            <option value="">All</option>
            <option value="ground">Ground</option>
            <option value="online">Online</option>
          </select>
        </Field>
        <Field label="Priority">
          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className={filterInputClass}
          >
            <option value="">All</option>
            <option value="low">Low</option>
            <option value="normal">Normal</option>
            <option value="high">High</option>
            <option value="urgent">Urgent</option>
          </select>
        </Field>
        <Field label="Assigned staff">
          <select
            value={staffFilter}
            onChange={(e) => setStaffFilter(e.target.value)}
            className={filterInputClass}
          >
            <option value="">All staff</option>
            {staffOptions.map((u) => (
              <option key={u.id} value={u.id}>
                {u.displayName || u.email}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Status">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className={filterInputClass}
          >
            <option value="">All</option>
            <option value="pending_processing">Pending processing</option>
            <option value="processing">Processing</option>
            <option value="ready">Ready</option>
            <option value="invoiced">Invoiced</option>
            <option value="on_credit">On credit</option>
            <option value="delivered">Delivered</option>
          </select>
        </Field>
        <Field label="From date" className="w-auto">
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className={filterDateInputClass}
          />
        </Field>
        <Field label="To date" className="w-auto">
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className={filterDateInputClass}
          />
        </Field>
      </ListFilterPanel>

      {panelMode && panelOrder && canManage ? (
        <div className="mb-4 rounded-2xl border border-[var(--lf-border)] bg-[var(--lf-cream)] p-4 shadow-[var(--shadow-soft)]">
          <div className="mb-3 flex items-center justify-between gap-2">
            <p className="font-semibold text-[var(--lf-ink)]">
              {panelMode === "assign" ? "Assign staff" : "Update workshop stage"}{" "}
              — {panelOrder.number}
            </p>
            <button
              type="button"
              className={btnSecondaryClass}
              onClick={() => {
                setPanelMode(null);
                setPanelOrderId(null);
              }}
            >
              Close
            </button>
          </div>
          {panelMode === "assign" ? (
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="Staff" required>
                <select
                  value={assignStaffId}
                  onChange={(e) => setAssignStaffId(e.target.value)}
                  className={fieldInputClass()}
                >
                  <option value="">Select staff…</option>
                  {staffOptions.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.displayName || u.email}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Priority">
                <select
                  value={assignPriority}
                  onChange={(e) =>
                    setAssignPriority(e.target.value as OrderPriority)
                  }
                  className={fieldInputClass()}
                >
                  <option value="low">Low</option>
                  <option value="normal">Normal</option>
                  <option value="high">High</option>
                  <option value="urgent">Urgent</option>
                </select>
              </Field>
              <Field label="Expected completion">
                <input
                  type="date"
                  value={assignDate}
                  onChange={(e) => setAssignDate(e.target.value)}
                  className={fieldInputClass()}
                />
              </Field>
              <div className="sm:col-span-3">
                <button
                  type="button"
                  disabled={!assignStaffId || busyId === panelOrder.id}
                  className={btnPrimaryClass}
                  onClick={() => void runAssign()}
                >
                  {busyId === panelOrder.id ? "Saving…" : "Save assignment"}
                </button>
              </div>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Stage">
                <select
                  value={stageSelect}
                  onChange={(e) =>
                    setStageSelect(e.target.value as WorkshopStage)
                  }
                  className={fieldInputClass()}
                >
                  {(isStoreManager
                    ? TIMELINE_STAGE_KEYS.map((key) => stageDef(key))
                    : WORKSHOP_STAGES
                  ).map((s) => (
                    <option key={s.key} value={s.key}>
                      {s.label}
                      {isStoreManager ? "" : ` (${s.percent}%)`}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Remarks">
                <input
                  value={stageRemarks}
                  onChange={(e) => setStageRemarks(e.target.value)}
                  className={fieldInputClass()}
                  placeholder="Production note for this stage…"
                />
              </Field>
              <div className="sm:col-span-2">
                <button
                  type="button"
                  disabled={busyId === panelOrder.id}
                  className={btnPrimaryClass}
                  onClick={() =>
                    void runStageUpdate(panelOrder, stageSelect, stageRemarks)
                  }
                >
                  {busyId === panelOrder.id ? "Saving…" : "Update stage"}
                </button>
              </div>
            </div>
          )}
        </div>
      ) : null}

      {loading ? (
        <p className="text-[var(--lf-muted)]">Loading…</p>
      ) : (
        <DataTable
          columns={[
            { key: "number", header: "Order Number" },
            { key: "customer", header: "Customer" },
            { key: "channel", header: "Channel" },
            { key: "items", header: "Furniture Items", className: "min-w-[160px]" },
            { key: "staff", header: "Assigned Staff" },
            { key: "stage", header: "Workshop Stage", className: "min-w-[120px]" },
            {
              key: "progress",
              header: "Production Progress",
              className: "min-w-[160px]",
            },
            { key: "priority", header: "Priority" },
            { key: "expected", header: "Expected Completion" },
            { key: "invoice", header: "Invoice Status" },
            { key: "payment", header: "Payment Status" },
            { key: "delivery", header: "Delivery Status" },
            { key: "created", header: "Created Date" },
            { key: "actions", header: "Actions", className: "min-w-[220px]" },
          ]}
          rows={filtered.map((row) => {
            const { stage } = resolveOrderProduction(row);
            const displayStage = isStoreManager
              ? resolveTimelineMilestone(row)
              : stage;
            const next = nextWorkshopStage(stage);
            const readOnly = isOrderReadOnly(row);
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
                  <div>
                    <p>{customerLabel(row)}</p>
                    {row.customerSnapshot?.phone ? (
                      <p className="text-xs text-[var(--lf-muted)]">
                        {row.customerSnapshot.phone}
                      </p>
                    ) : null}
                  </div>
                ),
                channel:
                  row.orderChannel === "online"
                    ? "Online"
                    : row.orderChannel === "ground"
                      ? "Ground"
                      : "—",
                items: (
                  <span className="line-clamp-2 text-xs">
                    {(row.items ?? [])
                      .map((i) => `${i.description} ×${i.quantity}`)
                      .join("; ") || "—"}
                  </span>
                ),
                staff: row.assignedToName || "Unassigned",
                stage: (
                  <StatusBadge status={stageDef(displayStage).shortLabel} />
                ),
                progress: <ProductionProgressBar order={row} />,
                priority: (
                  <span
                    className={
                      row.priority === "urgent" || row.priority === "high"
                        ? "font-semibold text-[var(--lf-warning-fg)]"
                        : ""
                    }
                  >
                    {(row.priority || "normal").toUpperCase()}
                  </span>
                ),
                expected: row.expectedCompletionDate || "—",
                invoice: invoiceStatusLabel(row),
                payment: (
                  <span className="text-[var(--lf-muted)]">
                    {paymentStatusLabel(row)}
                  </span>
                ),
                delivery: deliveryStatusLabel(row),
                created: formatCreated(row),
                actions: (
                  <div className="flex flex-wrap gap-1.5">
                    <Link
                      href={`/orders/${row.id}`}
                      className={btnSecondaryClass}
                    >
                      View
                    </Link>
                    {canWritePayments && (row.amountPaid ?? 0) <= 0 ? (
                      <Link
                        href={`/payments/new?orderId=${row.id}${
                          row.customerId
                            ? `&customerId=${encodeURIComponent(row.customerId)}`
                            : ""
                        }`}
                        className={btnPrimaryClass}
                      >
                        Deposit
                      </Link>
                    ) : null}
                    {canWritePayments && canInvoiceOrder(row) ? (
                      <Link
                        href={`/orders/${row.id}/invoice`}
                        className={btnPrimaryClass}
                      >
                        Invoice
                      </Link>
                    ) : null}
                    {canWritePayments ? (
                      <Link
                        href={`/orders/${row.id}/receipt`}
                        className={btnSecondaryClass}
                      >
                        Receipt
                      </Link>
                    ) : null}
                    {!isStoreManager && canManage && !readOnly ? (
                      <>
                        <button
                          type="button"
                          className={btnSecondaryClass}
                          onClick={() => {
                            setPanelOrderId(row.id);
                            setPanelMode("assign");
                            setAssignStaffId(row.assignedTo || "");
                            setAssignPriority(row.priority || "normal");
                            setAssignDate(row.expectedCompletionDate || "");
                          }}
                        >
                          Assign
                        </button>
                        <button
                          type="button"
                          className={btnSecondaryClass}
                          onClick={() => {
                            setPanelOrderId(row.id);
                            setPanelMode("stage");
                            setStageSelect(stage);
                            setStageRemarks("");
                          }}
                        >
                          Stage
                        </button>
                        {next ? (
                          <button
                            type="button"
                            disabled={busyId === row.id}
                            className={btnPrimaryClass}
                            onClick={() => void runStageUpdate(row, next)}
                          >
                            Next
                          </button>
                        ) : null}
                      </>
                    ) : null}
                  </div>
                ),
              },
            };
          })}
          empty={
            <EmptyState
              title={isStoreManager ? "No orders worked on yet" : "No orders yet"}
              description={
                isStoreManager
                  ? "Orders appear here after you receive them in Workshop and start production."
                  : "Create a ground or online order, or sell from the POS register."
              }
              action={
                can("sales_orders:create")
                  ? { href: "/orders/new", label: "New order" }
                  : undefined
              }
            />
          }
        />
      )}
    </RequirePermission>
  );
}
