"use client";

import Link from "next/link";
import { useMemo } from "react";
import { useAuth } from "@/components/providers/auth-provider";
import { useCollection } from "@/hooks/use-collection";
import { ModuleListPage } from "@/components/modules/module-list-page";
import { ListRowActions } from "@/components/ui/list-row-actions";
import { StatusBadge, btnSecondaryClass } from "@/components/ui/primitives";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { deleteDocument } from "@/lib/firebase/writes";
import { resolveProductKind } from "@/lib/validation/product";
import { resolveInventoryKind } from "@/lib/validation/inventory";
import { categoryAppliesToKind } from "@/lib/categories/category-kind";
import type {
  CategoryDoc,
  InventoryDoc,
  ProductDoc,
} from "@/types/firestore";

const compactBtn = `${btnSecondaryClass} !px-3 !py-2 text-xs sm:text-sm`;

type StockTotals = {
  onHand: number;
  reserved: number;
  reorderLevel: number | null;
  branchCount: number;
};

function ProductThumbnail({ product }: { product: ProductDoc }) {
  const url = product.imageUrls?.[0];
  if (!url) {
    return (
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-[var(--lf-border)] bg-[var(--lf-cream-dark)]/60 text-[10px] text-[var(--lf-muted)]">
        No photo
      </div>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={url}
      alt={product.name}
      className="h-10 w-10 shrink-0 rounded-md border border-[var(--lf-border)] object-cover"
    />
  );
}

function stockStatus(stock: StockTotals | undefined) {
  const onHand = stock?.onHand ?? 0;
  const reorder = stock?.reorderLevel;
  if (onHand <= 0) return "out" as const;
  if (typeof reorder === "number" && onHand <= reorder) return "low" as const;
  return "ok" as const;
}

/**
 * Workshop = raw materials in the system (catalog) with stock levels across branches.
 */
export default function WorkshopPage() {
  const { can, hasRole } = useAuth();
  const { docs: categories } = useCollection<CategoryDoc>(COLLECTIONS.categories, {
    enabled: can("categories:read") || can("products:read"),
    limit: 500,
  });
  const { docs: inventory } = useCollection<InventoryDoc>(COLLECTIONS.inventory, {
    enabled: can("inventory:read") || can("products:read"),
    limit: 1000,
  });

  const stockByProduct = useMemo(() => {
    const map = new Map<string, StockTotals>();
    for (const line of inventory) {
      if (resolveInventoryKind(line) !== "raw_material") continue;
      const productId = line.productId;
      if (!productId) continue;
      const prev = map.get(productId) ?? {
        onHand: 0,
        reserved: 0,
        reorderLevel: null,
        branchCount: 0,
      };
      const reorder =
        typeof line.reorderLevel === "number"
          ? prev.reorderLevel == null
            ? line.reorderLevel
            : Math.min(prev.reorderLevel, line.reorderLevel)
          : prev.reorderLevel;
      map.set(productId, {
        onHand: prev.onHand + (line.quantityOnHand ?? 0),
        reserved: prev.reserved + (line.quantityReserved ?? 0),
        reorderLevel: reorder,
        branchCount: prev.branchCount + 1,
      });
    }
    return map;
  }, [inventory]);

  const scopedCategories = categories.filter((c) =>
    categoryAppliesToKind(c, "raw_material"),
  );
  const categoryMap = new Map(categories.map((c) => [c.id, c]));
  const categoryLabel = (c: CategoryDoc) =>
    c.parentId ? `${categoryMap.get(c.parentId)?.name ?? ""} > ${c.name}` : c.name;
  const canWrite = can("products:write");
  const canDelete =
    canWrite && (hasRole("admin") || hasRole("super_admin"));
  const canAddStock = can("inventory:write");

  const headerActions = (
    <div className="flex flex-wrap items-center gap-2">
      {can("categories:read") ? (
        <Link href="/categories" className={compactBtn}>
          Categories
        </Link>
      ) : null}
      {canAddStock ? (
        <Link href="/inventory/raw-materials/new" className={compactBtn}>
          Stock management
        </Link>
      ) : null}
    </div>
  );

  return (
    <ModuleListPage<ProductDoc>
      title="Workshop"
      description="Raw materials in the system with stock levels across branches."
      collectionName={COLLECTIONS.products}
      permission="inventory:read"
      writePermission="products:write"
      createHref="/products/new?kind=raw_material"
      createLabel="Add raw material to Workshop"
      detailHref={(id) => `/products/${id}`}
      orderByField="name"
      backHref="/dashboard"
      backLabel="Back to Dashboard"
      headerActions={headerActions}
      baseFilter={(r) => resolveProductKind(r) === "raw_material"}
      searchPlaceholder="Search material, SKU, or category…"
      getSearchText={(r) => {
        const cat = categoryMap.get(r.categoryId ?? "");
        const stock = stockByProduct.get(r.id);
        return [
          r.name,
          r.sku,
          r.unit,
          cat ? categoryLabel(cat) : undefined,
          stock ? String(stock.onHand) : "0",
        ]
          .filter(Boolean)
          .join(" ");
      }}
      dashboardCards={[
        { key: "total", label: "Total materials" },
        {
          key: "in_stock",
          label: "In stock",
          match: (r) => stockStatus(stockByProduct.get(r.id)) === "ok",
        },
        {
          key: "low",
          label: "Low / reorder",
          match: (r) => stockStatus(stockByProduct.get(r.id)) === "low",
        },
        {
          key: "out",
          label: "Out of stock",
          match: (r) => stockStatus(stockByProduct.get(r.id)) === "out",
        },
      ]}
      selectFilters={[
        {
          key: "category",
          label: "Category",
          options: scopedCategories.map((c) => ({
            value: c.id,
            label: categoryLabel(c),
          })),
          getValue: (r) => r.categoryId ?? "",
        },
        {
          key: "stock",
          label: "Stock level",
          options: [
            { value: "ok", label: "In stock" },
            { value: "low", label: "Low / reorder" },
            { value: "out", label: "Out of stock" },
          ],
          getValue: (r) => stockStatus(stockByProduct.get(r.id)),
        },
      ]}
      columns={[
        {
          key: "name",
          header: "Raw material",
          cell: (r) => (
            <div className="flex items-center gap-3">
              <ProductThumbnail product={r} />
              <span>{r.name}</span>
            </div>
          ),
          exportValue: (r) => r.name,
        },
        { key: "sku", header: "SKU", cell: (r) => r.sku },
        {
          key: "category",
          header: "Category",
          cell: (r) => {
            const cat = categoryMap.get(r.categoryId ?? "");
            return cat ? categoryLabel(cat) : "—";
          },
        },
        {
          key: "unit",
          header: "Unit",
          cell: (r) => r.unit || "—",
        },
        {
          key: "onHand",
          header: "On hand",
          cell: (r) => stockByProduct.get(r.id)?.onHand ?? 0,
          exportValue: (r) => stockByProduct.get(r.id)?.onHand ?? 0,
        },
        {
          key: "reserved",
          header: "Reserved",
          cell: (r) => stockByProduct.get(r.id)?.reserved ?? 0,
          exportValue: (r) => stockByProduct.get(r.id)?.reserved ?? 0,
        },
        {
          key: "branches",
          header: "Branches",
          cell: (r) => stockByProduct.get(r.id)?.branchCount ?? 0,
          exportValue: (r) => stockByProduct.get(r.id)?.branchCount ?? 0,
        },
        {
          key: "stockStatus",
          header: "Stock",
          cell: (r) => {
            const status = stockStatus(stockByProduct.get(r.id));
            if (status === "ok") {
              return <StatusBadge status="in_stock" />;
            }
            if (status === "low") {
              return <StatusBadge status="low_stock" />;
            }
            return <StatusBadge status="out_of_stock" />;
          },
        },
        {
          key: "actions",
          header: "Actions",
          className: "w-[1%] whitespace-nowrap",
          cell: (r) => (
            <ListRowActions
              name={r.name}
              viewHref={`/products/${r.id}`}
              editHref={canWrite ? `/products/${r.id}/edit` : undefined}
              onDelete={
                canDelete
                  ? async () => {
                      await deleteDocument(COLLECTIONS.products, r.id);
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
