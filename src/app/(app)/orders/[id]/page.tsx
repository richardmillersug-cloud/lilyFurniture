"use client";

import { use, useMemo, useState } from "react";
import Link from "next/link";
import { RequirePermission } from "@/components/auth/require-auth";
import { FurnitureProgress } from "@/components/orders/furniture-progress";
import { ProductionTimeline } from "@/components/orders/production-progress";
import { useAuth } from "@/components/providers/auth-provider";
import { useCollection } from "@/hooks/use-collection";
import { useDocument } from "@/hooks/use-document";
import {
  Alert,
  Field,
  PageHeader,
  Panel,
  StatusBadge,
  btnPrimaryClass,
  btnSecondaryClass,
  fieldInputClass,
} from "@/components/ui/primitives";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { compressOrderImage } from "@/lib/media/compress-image";
import { fileToDataUrl } from "@/lib/media/file-data-url";
import {
  addProductionNote,
  addProgressImage,
  assignWorkshopStaff,
  updateWorkshopStage,
} from "@/lib/orders/workshop-actions";
import {
  WORKSHOP_STAGES,
  canSetWorkshopStage,
  isOrderReadOnly,
  nextWorkshopStage,
  resolveOrderProduction,
  stageDef,
} from "@/lib/orders/workshop-progress";
import type {
  OrderPriority,
  SalesOrderDoc,
  UserDoc,
  WorkshopStage,
} from "@/types/firestore";

function Row({
  label,
  value,
}: {
  label: string;
  value: React.ReactNode;
}) {
  return (
    <div className="flex justify-between gap-4 border-b border-[var(--lf-border)] py-2.5 text-sm last:border-0">
      <span className="text-[var(--lf-muted)]">{label}</span>
      <span className="max-w-[65%] text-right font-medium text-[var(--lf-ink)]">
        {value}
      </span>
    </div>
  );
}

function paymentLabel(data: SalesOrderDoc) {
  if (data.settlementType === "cash") return "Cash";
  if (data.settlementType === "credit") return "Credit";
  if (data.settlementType === "installment") return "Installment";
  return "—";
}

export default function SalesOrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { can, user, profile, hasRole } = useAuth();
  const canManage =
    can("inventory:write") ||
    hasRole("store_manager") ||
    hasRole("super_admin") ||
    hasRole("admin");
  const isSuperAdmin = hasRole("super_admin");

  const { data, loading, error } = useDocument<SalesOrderDoc>(
    COLLECTIONS.sales_orders,
    id,
  );
  const { docs: users } = useCollection<UserDoc>(COLLECTIONS.users, {
    orderByField: "createdAt",
  });

  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [stage, setStage] = useState<WorkshopStage>("order_received");
  const [remarks, setRemarks] = useState("");
  const [note, setNote] = useState("");
  const [staffId, setStaffId] = useState("");
  const [priority, setPriority] = useState<OrderPriority>("normal");
  const [expected, setExpected] = useState("");

  const staffOptions = useMemo(
    () => users.filter((u) => u.status === "active"),
    [users],
  );

  const order = data ? { ...data, id } : null;
  const production = order ? resolveOrderProduction(order) : null;
  const readOnly = order ? isOrderReadOnly(order) : false;
  const next = production ? nextWorkshopStage(production.stage) : null;
  const balance = order
    ? Math.max((order.grandTotal ?? 0) - (order.amountPaid ?? 0), 0)
    : 0;

  async function onStageSave() {
    if (!order || !user?.uid) return;
    if (
      !canSetWorkshopStage({
        current: production!.stage,
        next: stage,
        isSuperAdmin,
      })
    ) {
      setErr("You can only advance one stage at a time (Super Admin may skip).");
      return;
    }
    if (!window.confirm(`Set stage to ${stageDef(stage).label}?`)) return;
    setBusy(true);
    setErr(null);
    try {
      await updateWorkshopStage({
        order,
        stage,
        remarks,
        actorId: user.uid,
        actorName: profile?.displayName || "",
      });
      setMsg("Workshop stage updated.");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Update failed");
    } finally {
      setBusy(false);
    }
  }

  async function onAssign() {
    if (!order || !user?.uid || !staffId) return;
    const staff = staffOptions.find((u) => u.id === staffId);
    if (!staff) return;
    setBusy(true);
    setErr(null);
    try {
      await assignWorkshopStaff({
        order,
        staffId: staff.id,
        staffName: staff.displayName || staff.email,
        actorId: user.uid,
        actorName: profile?.displayName || "",
        priority,
        expectedCompletionDate: expected || undefined,
      });
      setMsg(`Assigned to ${staff.displayName || staff.email}`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Assign failed");
    } finally {
      setBusy(false);
    }
  }

  async function onNote() {
    if (!order || !user?.uid || !note.trim()) return;
    setBusy(true);
    try {
      await addProductionNote({
        orderId: order.id,
        orderNumber: order.number,
        note,
        actorId: user.uid,
      });
      setMsg("Production note saved.");
      setNote("");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Save failed");
    } finally {
      setBusy(false);
    }
  }

  async function onPhoto(file: File | null) {
    if (!order || !user?.uid || !file) return;
    setBusy(true);
    setErr(null);
    try {
      const compressed = await compressOrderImage(file);
      const url = await fileToDataUrl(compressed);
      await addProgressImage({
        order,
        url,
        caption: file.name,
        actorId: user.uid,
      });
      setMsg("Progress photo uploaded.");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setBusy(false);
    }
  }

  async function runQuick(target: WorkshopStage) {
    if (!order || !user?.uid || !production) return;
    if (
      !canSetWorkshopStage({
        current: production.stage,
        next: target,
        isSuperAdmin,
      })
    ) {
      setErr(
        isSuperAdmin
          ? "Invalid stage."
          : "Advance stages in order, or ask Super Admin to skip.",
      );
      return;
    }
    if (!window.confirm(`Set to ${stageDef(target).label}?`)) return;
    setBusy(true);
    setErr(null);
    try {
      await updateWorkshopStage({
        order,
        stage: target,
        actorId: user.uid,
        actorName: profile?.displayName || "",
      });
      setMsg(`Updated to ${stageDef(target).label}`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Update failed");
    } finally {
      setBusy(false);
    }
  }

  function printJobCard() {
    window.print();
  }

  return (
    <RequirePermission permission="sales_orders:read">
      <div className="print:bg-white">
        <PageHeader
          title={data?.number || "Order"}
          description="Order details — workshop production, payment progress, invoice and receipt."
          backHref="/orders"
          backLabel="Back to Orders"
          action={
            <div className="flex flex-wrap gap-2 print:hidden">
              <Link href={`/orders/${id}/receipt`} className={btnSecondaryClass}>
                View receipt
              </Link>
              {can("payments:write") &&
              order &&
              order.status !== "cancelled" &&
              (order.amountPaid ?? 0) <= 0 ? (
                <Link
                  href={`/payments/new?orderId=${id}${
                    order.customerId
                      ? `&customerId=${encodeURIComponent(order.customerId)}`
                      : ""
                  }`}
                  className={btnPrimaryClass}
                >
                  Record deposit
                </Link>
              ) : null}
              {can("payments:write") &&
              order &&
              !order.settlementType &&
              order.status !== "invoiced" &&
              order.status !== "on_credit" &&
              order.status !== "cancelled" &&
              (order.invoiceStatus === "ready_for_invoice" ||
                production?.stage === "completed" ||
                production?.stage === "ready_for_invoice") ? (
                <Link
                  href={`/orders/${id}/invoice`}
                  className={btnPrimaryClass}
                >
                  Create invoice / receipt
                </Link>
              ) : null}
              <button
                type="button"
                className={btnSecondaryClass}
                onClick={printJobCard}
              >
                Print job card
              </button>
              {order && canManage && !readOnly && next ? (
                <button
                  type="button"
                  disabled={busy}
                  className={btnPrimaryClass}
                  onClick={() =>
                    void updateWorkshopStage({
                      order,
                      stage: next,
                      actorId: user?.uid || "",
                      actorName: profile?.displayName || "",
                    }).then(() => setMsg(`Advanced to ${stageDef(next).label}`))
                  }
                >
                  Next: {stageDef(next).shortLabel}
                </button>
              ) : null}
            </div>
          }
        />

        {loading ? <p className="text-[var(--lf-muted)]">Loading…</p> : null}
        {error ? (
          <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </p>
        ) : null}
        {err ? (
          <div className="mb-4">
            <Alert variant="error">{err}</Alert>
          </div>
        ) : null}
        {msg ? (
          <div className="mb-4 print:hidden">
            <Alert>{msg}</Alert>
          </div>
        ) : null}

        {order && production ? (
          <div className="relative space-y-6">
            <div className="pointer-events-none absolute inset-0 z-0 hidden items-center justify-center overflow-hidden print:flex">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/brand/lilly-logo.png?v=brand-2026-clean-v3"
                alt=""
                className="h-[50%] max-h-[360px] w-auto opacity-[0.07] object-contain"
              />
            </div>
            <div className="relative z-[1] space-y-6">
            <FurnitureProgress order={order} />

            <div className="grid gap-6 lg:grid-cols-2">
              <Panel className="space-y-0 p-6">
                <h2 className="mb-3 font-[family-name:var(--font-display)] text-xl text-[var(--lf-ink)]">
                  Customer information
                </h2>
                <Row
                  label="Customer"
                  value={
                    order.customerSnapshot?.name ||
                    (order.isWalkIn ? "Walk-in customer" : order.customerId) ||
                    "—"
                  }
                />
                <Row
                  label="Phone"
                  value={order.customerSnapshot?.phone || "—"}
                />
                <Row
                  label="Address"
                  value={order.customerSnapshot?.address || "—"}
                />
                <Row
                  label="Order type"
                  value={
                    order.orderChannel === "online"
                      ? "Online"
                      : order.orderChannel === "ground"
                        ? "Ground"
                        : "—"
                  }
                />
                <Row
                  label="Walk-in"
                  value={order.isWalkIn ? "Yes" : "No"}
                />
                <Row
                  label="Status"
                  value={
                    <StatusBadge status={order.status || "pending_processing"} />
                  }
                />
              </Panel>

              <Panel className="space-y-0 p-6">
                <h2 className="mb-3 font-[family-name:var(--font-display)] text-xl text-[var(--lf-ink)]">
                  Workshop information
                </h2>
                <Row
                  label="Assigned staff"
                  value={order.assignedToName || "Unassigned"}
                />
                <Row
                  label="Priority"
                  value={(order.priority || "normal").toUpperCase()}
                />
                <Row
                  label="Expected completion"
                  value={order.expectedCompletionDate || "—"}
                />
                <Row
                  label="Stage"
                  value={stageDef(production.stage).label}
                />
                <Row
                  label="Production %"
                  value={`${production.percent}%`}
                />
                <Row
                  label="Production notes"
                  value={order.productionNotes || "—"}
                />
              </Panel>
            </div>

            <Panel className="overflow-x-auto p-6">
              <h2 className="mb-4 font-[family-name:var(--font-display)] text-xl text-[var(--lf-ink)]">
                Ordered furniture
              </h2>
              <table className="min-w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[var(--lf-border)] text-xs uppercase tracking-wide text-[var(--lf-muted)]">
                    <th className="py-2 pr-3">Product</th>
                    <th className="py-2 pr-3">Qty</th>
                    <th className="py-2 pr-3">Unit price</th>
                    <th className="py-2 pr-3">Total</th>
                    <th className="py-2">Images</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--lf-border)]">
                  {(order.items ?? []).map((item, i) => (
                    <tr key={`${item.description}-${i}`}>
                      <td className="py-3 pr-3">
                        <p className="font-medium">{item.description}</p>
                      </td>
                      <td className="py-3 pr-3">{item.quantity}</td>
                      <td className="py-3 pr-3">
                        UGX {(item.unitPrice ?? 0).toLocaleString()}
                      </td>
                      <td className="py-3 pr-3">
                        UGX {(item.lineTotal ?? 0).toLocaleString()}
                      </td>
                      <td className="py-3">
                        <div className="flex flex-wrap gap-2">
                          {(item.imageUrls ?? []).map((url) => (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              key={url.slice(0, 40)}
                              src={url}
                              alt=""
                              className="h-12 w-12 rounded-lg object-cover"
                            />
                          ))}
                          {(item.imageUrls ?? []).length === 0 ? "—" : null}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Panel>

            <div className="grid gap-6 lg:grid-cols-2">
              <Panel className="p-6">
                <h2 className="mb-4 font-[family-name:var(--font-display)] text-xl text-[var(--lf-ink)]">
                  Production timeline
                </h2>
                <ProductionTimeline order={order} />
              </Panel>

              <div className="space-y-6">
                <Panel className="space-y-0 p-6">
                  <h2 className="mb-3 font-[family-name:var(--font-display)] text-xl text-[var(--lf-ink)]">
                    Payment summary
                    <span className="ml-2 text-xs font-normal uppercase tracking-wide text-[var(--lf-muted)]">
                      Read only
                    </span>
                  </h2>
                  <Row label="Settlement type" value={paymentLabel(order)} />
                  <Row
                    label="Amount paid"
                    value={`UGX ${(order.amountPaid ?? 0).toLocaleString()}`}
                  />
                  <Row
                    label="Balance"
                    value={`UGX ${balance.toLocaleString()}`}
                  />
                  <Row
                    label="Invoice status"
                    value={
                      order.invoiceStatus ||
                      (order.settlementType ? "invoiced" : "pending")
                    }
                  />
                  <Row
                    label="Receipt"
                    value={order.receiptId ? "Issued" : "None"}
                  />
                </Panel>

                <Panel className="space-y-0 p-6">
                  <h2 className="mb-3 font-[family-name:var(--font-display)] text-xl text-[var(--lf-ink)]">
                    Delivery information
                  </h2>
                  <Row
                    label="Method"
                    value={
                      order.delivery?.method === "home_delivery"
                        ? "Home delivery"
                        : order.delivery?.method === "transport_company"
                          ? "Transport company"
                          : order.delivery?.method === "pickup"
                            ? "Pickup"
                            : "—"
                    }
                  />
                  <Row label="Driver" value={order.delivery?.driver || "—"} />
                  <Row label="Vehicle" value={order.delivery?.vehicle || "—"} />
                  <Row
                    label="Transport company"
                    value={order.delivery?.transportCompany || "—"}
                  />
                  <Row
                    label="Delivery date"
                    value={order.delivery?.deliveryDate || "—"}
                  />
                  <Row label="Notes" value={order.delivery?.notes || "—"} />
                  <Row
                    label="Delivery status"
                    value={order.deliveryStatus || "pending"}
                  />
                </Panel>
              </div>
            </div>

            {(order.progressImages ?? []).length > 0 ? (
              <Panel className="p-6">
                <h2 className="mb-4 font-[family-name:var(--font-display)] text-xl text-[var(--lf-ink)]">
                  Progress photos
                </h2>
                <div className="flex flex-wrap gap-3">
                  {order.progressImages!.map((img, i) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      key={`${img.url.slice(0, 24)}-${i}`}
                      src={img.url}
                      alt={img.caption || "Progress"}
                      className="h-28 w-28 rounded-xl object-cover"
                    />
                  ))}
                </div>
              </Panel>
            ) : null}

            {canManage && !readOnly ? (
              <Panel className="space-y-4 p-6 print:hidden">
                <h2 className="font-[family-name:var(--font-display)] text-xl text-[var(--lf-ink)]">
                  Workshop actions
                </h2>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Assign staff">
                    <select
                      value={staffId}
                      onChange={(e) => setStaffId(e.target.value)}
                      className={fieldInputClass()}
                    >
                      <option value="">Select…</option>
                      {staffOptions.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.displayName || u.email}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Priority">
                    <select
                      value={priority}
                      onChange={(e) =>
                        setPriority(e.target.value as OrderPriority)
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
                      value={expected}
                      onChange={(e) => setExpected(e.target.value)}
                      className={fieldInputClass()}
                    />
                  </Field>
                  <div className="flex items-end">
                    <button
                      type="button"
                      disabled={busy || !staffId}
                      className={btnPrimaryClass}
                      onClick={() => void onAssign()}
                    >
                      Assign staff
                    </button>
                  </div>
                </div>

                <div className="grid gap-3 border-t border-[var(--lf-border)] pt-4 sm:grid-cols-2">
                  <Field label="Update workshop stage">
                    <select
                      value={stage}
                      onChange={(e) =>
                        setStage(e.target.value as WorkshopStage)
                      }
                      className={fieldInputClass()}
                    >
                      {WORKSHOP_STAGES.map((s) => (
                        <option key={s.key} value={s.key}>
                          {s.label} ({s.percent}%)
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Remarks">
                    <input
                      value={remarks}
                      onChange={(e) => setRemarks(e.target.value)}
                      className={fieldInputClass()}
                    />
                  </Field>
                  <div className="flex flex-wrap gap-2 sm:col-span-2">
                    <button
                      type="button"
                      disabled={busy}
                      className={btnPrimaryClass}
                      onClick={() => void onStageSave()}
                    >
                      Save stage
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      className={btnSecondaryClass}
                      onClick={() =>
                        void runQuick("completed")
                      }
                    >
                      Mark completed / ready for invoice
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      className={btnSecondaryClass}
                      onClick={() => void runQuick("ready_for_delivery")}
                    >
                      Mark ready for delivery
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      className={btnSecondaryClass}
                      onClick={() => void runQuick("delivered")}
                    >
                      Mark delivered
                    </button>
                  </div>
                </div>

                <div className="grid gap-3 border-t border-[var(--lf-border)] pt-4 sm:grid-cols-2">
                  <Field label="Production notes">
                    <input
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      className={fieldInputClass()}
                      placeholder="Add production note…"
                    />
                  </Field>
                  <div className="flex items-end gap-2">
                    <button
                      type="button"
                      disabled={busy || !note.trim()}
                      className={btnSecondaryClass}
                      onClick={() => void onNote()}
                    >
                      Save note
                    </button>
                    <label className={`${btnSecondaryClass} cursor-pointer`}>
                      Upload progress photo
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="hidden"
                        onChange={(e) =>
                          void onPhoto(e.target.files?.[0] ?? null)
                        }
                      />
                    </label>
                  </div>
                </div>
              </Panel>
            ) : null}
          </div>
          </div>
        ) : null}
      </div>
    </RequirePermission>
  );
}
