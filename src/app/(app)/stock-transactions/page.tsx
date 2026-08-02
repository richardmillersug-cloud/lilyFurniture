"use client";

import { useAuth } from "@/components/providers/auth-provider";
import { useCollection } from "@/hooks/use-collection";
import { ModuleListPage } from "@/components/modules/module-list-page";
import { StatusBadge } from "@/components/ui/primitives";
import { COLLECTIONS } from "@/lib/firebase/collections";
import type {
  BranchDoc,
  ProductDoc,
  StockTransactionDoc,
  UserDoc,
} from "@/types/firestore";

export default function StockTransactionsPage() {
  const { can } = useAuth();
  const { docs: products } = useCollection<ProductDoc>(COLLECTIONS.products, {
    enabled: can("products:read") || can("stock_transactions:read"),
    limit: 500,
  });
  const { docs: users } = useCollection<UserDoc>(COLLECTIONS.users, {
    enabled: can("users:read"),
    limit: 500,
  });
  const { docs: branches } = useCollection<BranchDoc>(COLLECTIONS.branches, {
    enabled: can("branches:read"),
    limit: 100,
  });

  const productMap = new Map(products.map((p) => [p.id, p]));
  const userMap = new Map(users.map((u) => [u.id, u]));
  const branchMap = new Map(branches.map((b) => [b.id, b]));

  function resolveProductName(r: StockTransactionDoc) {
    return (
      productMap.get(r.productId)?.name ||
      r.productName ||
      r.productId ||
      "—"
    );
  }

  function resolveUserName(r: StockTransactionDoc) {
    const uid = r.createdBy;
    if (!uid) return r.actorName || "—";
    const u = userMap.get(uid);
    return u?.displayName || u?.email || r.actorName || uid;
  }

  return (
    <ModuleListPage<StockTransactionDoc>
      title="Stock movements"
      description="Immutable ledger of stock in, out, adjustments, transfers, sales, and returns."
      collectionName={COLLECTIONS.stock_transactions}
      permission="stock_transactions:read"
      writePermission="stock_transactions:write"
      createHref="/stock-transactions/new"
      createLabel="Record movement"
      dateFilter
      searchPlaceholder="Search product, user, notes, type…"
      getSearchText={(r) =>
        [
          r.type,
          resolveProductName(r),
          r.productId,
          productMap.get(r.productId)?.sku,
          branchMap.get(r.branchId)?.name,
          r.branchId,
          r.notes,
          resolveUserName(r),
          r.createdBy,
          r.actorName,
        ]
          .filter(Boolean)
          .join(" ")
      }
      columns={[
        {
          key: "type",
          header: "Type",
          cell: (r) => <StatusBadge status={r.type} />,
        },
        {
          key: "product",
          header: "Product",
          cell: (r) => {
            const p = productMap.get(r.productId);
            const name = resolveProductName(r);
            return (
              <div>
                <div className="text-[var(--lf-ink)]">{name}</div>
                <div className="text-xs text-[var(--lf-muted)]">
                  {[p?.sku, r.productId].filter(Boolean).join(" · ") || "—"}
                </div>
              </div>
            );
          },
          exportValue: (r) => {
            const p = productMap.get(r.productId);
            const name = resolveProductName(r);
            return p?.sku ? `${name} (${p.sku})` : `${name} (${r.productId})`;
          },
        },
        {
          key: "branch",
          header: "Branch",
          cell: (r) => branchMap.get(r.branchId)?.name || r.branchId,
          exportValue: (r) =>
            branchMap.get(r.branchId)?.name || r.branchId || "",
        },
        { key: "qty", header: "Qty", cell: (r) => r.quantity },
        {
          key: "user",
          header: "User",
          cell: (r) => (
            <div>
              <div className="text-[var(--lf-ink)]">{resolveUserName(r)}</div>
              <div className="text-xs text-[var(--lf-muted)]">
                {r.createdBy || "—"}
              </div>
            </div>
          ),
          exportValue: (r) => {
            const name = resolveUserName(r);
            return r.createdBy ? `${name} (${r.createdBy})` : name;
          },
        },
        { key: "notes", header: "Notes", cell: (r) => r.notes || "—" },
      ]}
    />
  );
}
