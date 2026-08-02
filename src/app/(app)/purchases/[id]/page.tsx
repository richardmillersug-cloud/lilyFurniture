"use client";

import { use } from "react";
import Link from "next/link";
import { RequirePermission } from "@/components/auth/require-auth";
import { useAuth } from "@/components/providers/auth-provider";
import { useDocument } from "@/hooks/use-document";
import { COLLECTIONS } from "@/lib/firebase/collections";
import {
  formatMoney,
  purchaseItemsSummary,
  resolvePurchaseItems,
} from "@/lib/validation/purchase";
import {
  PageHeader,
  Panel,
  StatusBadge,
  btnSecondaryClass,
} from "@/components/ui/primitives";
import type {
  BranchDoc,
  PurchaseDoc,
  PurchaseStatus,
  SupplierDoc,
} from "@/types/firestore";

const STATUS_BADGE: Record<PurchaseStatus, "active" | "pending" | "cancelled"> = {
  received: "active",
  ordered: "pending",
  cancelled: "cancelled",
};

export default function PurchaseDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { can } = useAuth();
  const { data, loading, error } = useDocument<PurchaseDoc>(
    COLLECTIONS.purchases,
    id,
  );
  const { data: supplier } = useDocument<SupplierDoc>(
    COLLECTIONS.suppliers,
    can("suppliers:read") ? data?.supplierId : undefined,
  );
  const { data: branch } = useDocument<BranchDoc>(
    COLLECTIONS.branches,
    can("branches:read") ? data?.branchId ?? undefined : undefined,
  );

  const items = resolvePurchaseItems(data);

  return (
    <RequirePermission permission="purchases:read">
      <PageHeader
        title={data ? purchaseItemsSummary(data) : "Purchase"}
        description={
          data
            ? `${items.length} line${items.length === 1 ? "" : "s"} · ${formatMoney(
                data.totalCost ?? 0,
                data.currency,
              )}`
            : "Supplier invoice"
        }
        backHref="/purchases"
        backLabel="Back to Purchases"
        action={
          data ? (
            <div className="flex flex-wrap gap-2">
              {can("payments:write") ? (
                <Link
                  href={`/payments/new?party=supplier&supplierId=${encodeURIComponent(data.supplierId)}&purchaseReference=${encodeURIComponent(data.reference || id)}`}
                  className={btnSecondaryClass}
                >
                  Record payment
                </Link>
              ) : null}
              {can("purchases:write") ? (
                <Link href={`/purchases/${id}/edit`} className={btnSecondaryClass}>
                  Edit
                </Link>
              ) : null}
            </div>
          ) : undefined
        }
      />
      {loading ? <p className="text-[var(--lf-muted)]">Loading…</p> : null}
      {error ? (
        <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      ) : null}
      {!loading && !data ? (
        <p className="text-[var(--lf-muted)]">Purchase not found.</p>
      ) : null}
      {data ? (
        <div className="grid gap-4 lg:grid-cols-[1fr_1.4fr]">
          <Panel className="space-y-0 p-6">
            <Row
              label="Supplier"
              value={supplier?.name || data.supplierId || "—"}
            />
            <Row label="Branch" value={branch?.name || "—"} />
            <Row label="Invoice / PO" value={data.reference || "—"} />
            <Row label="Purchase date" value={data.purchaseDate || "—"} />
            <Row
              label="Status"
              value={
                <StatusBadge status={STATUS_BADGE[data.status] ?? "pending"} />
              }
            />
            <Row
              label="Invoice total"
              value={formatMoney(data.totalCost ?? 0, data.currency)}
            />
            <Row label="Notes" value={data.notes || "—"} />
          </Panel>

          <Panel className="overflow-hidden p-0">
            <div className="border-b border-[var(--lf-border)] px-5 py-3">
              <h2 className="text-sm font-semibold text-[var(--lf-ink)]">
                Invoice lines
              </h2>
              <p className="text-xs text-[var(--lf-muted)]">
                Items listed on the supplier invoice
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead className="bg-[var(--lf-accent)] text-xs uppercase tracking-wide text-white">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">Item</th>
                    <th className="px-4 py-2.5 font-semibold">Type</th>
                    <th className="px-4 py-2.5 font-semibold">Qty</th>
                    <th className="px-4 py-2.5 font-semibold">Unit cost</th>
                    <th className="px-4 py-2.5 font-semibold">Line total</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item, idx) => (
                    <tr
                      key={`${item.itemName}-${idx}`}
                      className="border-t border-[var(--lf-border)]"
                    >
                      <td className="px-4 py-3">
                        <div className="font-medium text-[var(--lf-ink)]">
                          {item.itemName}
                        </div>
                        {item.itemSku ? (
                          <div className="text-xs text-[var(--lf-muted)]">
                            {item.itemSku}
                          </div>
                        ) : null}
                      </td>
                      <td className="px-4 py-3 text-[var(--lf-muted)]">
                        {item.itemKind === "raw_material"
                          ? "Raw material"
                          : "Finished good"}
                      </td>
                      <td className="px-4 py-3">
                        {item.quantity}
                        {item.unit ? ` ${item.unit}` : ""}
                      </td>
                      <td className="px-4 py-3">
                        {formatMoney(item.unitCost, data.currency)}
                      </td>
                      <td className="px-4 py-3 font-medium">
                        {formatMoney(item.lineTotal, data.currency)}
                      </td>
                    </tr>
                  ))}
                  {!items.length ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-4 py-6 text-center text-[var(--lf-muted)]"
                      >
                        No line items
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          </Panel>
        </div>
      ) : null}
    </RequirePermission>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4 border-b border-[var(--lf-border)] py-2.5 text-sm last:border-0">
      <span className="text-[var(--lf-muted)]">{label}</span>
      <span className="max-w-[60%] text-right text-[var(--lf-ink)]">{value}</span>
    </div>
  );
}
