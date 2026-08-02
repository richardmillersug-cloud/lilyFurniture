"use client";

import { useAuth } from "@/components/providers/auth-provider";
import { useCollection } from "@/hooks/use-collection";
import { ModuleListPage } from "@/components/modules/module-list-page";
import { ListRowActions } from "@/components/ui/list-row-actions";
import { StatusBadge } from "@/components/ui/primitives";
import { COLLECTIONS } from "@/lib/firebase/collections";
import {
  formatMoney,
  purchaseItemsSummary,
  resolvePurchaseItems,
} from "@/lib/validation/purchase";
import { deleteDocument } from "@/lib/firebase/writes";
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

export default function PurchasesPage() {
  const { can, hasRole } = useAuth();
  const { docs: suppliers } = useCollection<SupplierDoc>(COLLECTIONS.suppliers, {
    enabled: can("suppliers:read"),
    limit: 500,
  });
  const { docs: branches } = useCollection<BranchDoc>(COLLECTIONS.branches, {
    enabled: can("branches:read"),
    limit: 100,
  });
  const supplierMap = new Map(suppliers.map((s) => [s.id, s]));
  const branchMap = new Map(branches.map((b) => [b.id, b]));

  const canWrite = can("purchases:write");
  const canDelete = canWrite && (hasRole("admin") || hasRole("super_admin"));

  return (
    <ModuleListPage<PurchaseDoc>
      title="Purchases"
      description="Supplier invoices for Workshop raw materials — record what you bought and optionally the payment."
      collectionName={COLLECTIONS.purchases}
      permission="purchases:read"
      writePermission="purchases:write"
      createHref="/purchases/new"
      createLabel="Record purchase"
      detailHref={(id) => `/purchases/${id}`}
      orderByField="createdAt"
      dateFilter
      searchPlaceholder="Search item, SKU, supplier, or invoice reference…"
      getSearchText={(r) => {
        const items = resolvePurchaseItems(r);
        return [
          r.reference,
          supplierMap.get(r.supplierId)?.name,
          branchMap.get(r.branchId ?? "")?.name,
          ...items.flatMap((i) => [i.itemName, i.itemSku]),
        ]
          .filter(Boolean)
          .join(" ");
      }}
      dashboardCards={[
        { key: "total", label: "Total purchases" },
        {
          key: "ordered",
          label: "Ordered",
          match: (r) => r.status === "ordered",
        },
        {
          key: "received",
          label: "Received",
          match: (r) => r.status === "received",
        },
        {
          key: "raw",
          label: "Has raw materials",
          match: (r) =>
            resolvePurchaseItems(r).some((i) => i.itemKind === "raw_material"),
        },
      ]}
      selectFilters={[
        {
          key: "status",
          label: "Status",
          options: [
            { value: "ordered", label: "Ordered" },
            { value: "received", label: "Received" },
            { value: "cancelled", label: "Cancelled" },
          ],
          getValue: (r) => r.status,
        },
        {
          key: "supplier",
          label: "Supplier",
          options: suppliers.map((s) => ({ value: s.id, label: s.name })),
          getValue: (r) => r.supplierId,
        },
      ]}
      numberRangeFilters={[
        {
          key: "total",
          label: "Invoice total",
          getValue: (r) => r.totalCost ?? 0,
        },
      ]}
      columns={[
        {
          key: "item",
          header: "Items",
          cell: (r) => {
            const items = resolvePurchaseItems(r);
            return (
              <div className="flex flex-col">
                <span>{purchaseItemsSummary(r)}</span>
                <span className="text-xs text-[var(--lf-muted)]">
                  {items.length} line{items.length === 1 ? "" : "s"}
                  {r.reference ? ` · ${r.reference}` : ""}
                </span>
              </div>
            );
          },
        },
        {
          key: "supplier",
          header: "Supplier",
          cell: (r) => supplierMap.get(r.supplierId)?.name || "—",
        },
        {
          key: "totalCost",
          header: "Invoice total",
          cell: (r) => formatMoney(r.totalCost ?? 0, r.currency),
        },
        {
          key: "date",
          header: "Date",
          cell: (r) => r.purchaseDate || "—",
        },
        {
          key: "status",
          header: "Status",
          cell: (r) => (
            <StatusBadge status={STATUS_BADGE[r.status] ?? "pending"} />
          ),
        },
        {
          key: "actions",
          header: "Actions",
          className: "w-[1%] whitespace-nowrap",
          cell: (r) => (
            <ListRowActions
              name={purchaseItemsSummary(r)}
              viewHref={`/purchases/${r.id}`}
              editHref={canWrite ? `/purchases/${r.id}/edit` : undefined}
              onDelete={
                canDelete
                  ? async () => {
                      await deleteDocument(COLLECTIONS.purchases, r.id);
                    }
                  : undefined
              }
            />
          ),
        },
      ]}
    />
  );
}
