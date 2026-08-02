"use client";

import Link from "next/link";
import { ModuleListPage } from "@/components/modules/module-list-page";
import { StatusBadge, btnSecondaryClass } from "@/components/ui/primitives";
import { useAuth } from "@/components/providers/auth-provider";
import { useCollection } from "@/hooks/use-collection";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { resolveInventoryKind } from "@/lib/validation/inventory";
import {
  formatSellingPriceRange,
} from "@/lib/validation/product";
import { categoryAppliesToKind } from "@/lib/categories/category-kind";
import type {
  BranchDoc,
  CategoryDoc,
  InventoryDoc,
  InventoryKind,
  ProductDoc,
} from "@/types/firestore";

function isLowStock(r: InventoryDoc) {
  return (
    typeof r.reorderLevel === "number" && r.quantityOnHand <= r.reorderLevel
  );
}

const compactBtn = `${btnSecondaryClass} !px-3 !py-2 text-xs sm:text-sm`;

export function InventoryKindListPage({
  kind,
  title: titleOverride,
  description: descriptionOverride,
}: {
  kind: InventoryKind;
  title?: string;
  description?: string;
}) {
  const { can } = useAuth();
  const { docs: categories } = useCollection<CategoryDoc>(COLLECTIONS.categories, {
    enabled: can("categories:read"),
    limit: 500,
  });
  const { docs: products } = useCollection<ProductDoc>(COLLECTIONS.products, {
    enabled: can("products:read"),
    limit: 500,
  });
  const { docs: branches } = useCollection<BranchDoc>(COLLECTIONS.branches, {
    enabled: can("branches:read"),
    limit: 100,
  });
  const productMap = new Map(products.map((p) => [p.id, p]));
  const branchMap = new Map(branches.map((b) => [b.id, b]));
  const scopedCategories = categories.filter((c) =>
    categoryAppliesToKind(c, kind),
  );
  const categoryMap = new Map(categories.map((c) => [c.id, c]));
  const categoryLabel = (c: CategoryDoc) =>
    c.parentId ? `${categoryMap.get(c.parentId)?.name ?? ""} > ${c.name}` : c.name;

  const isRaw = kind === "raw_material";
  const title =
    titleOverride ?? (isRaw ? "Workshop" : "Stock");
  const description =
    descriptionOverride ??
    (isRaw
      ? "Workshop materials — categories, catalog items, and branch quantities."
      : "Stock furniture — categories, catalog items, and branch quantities.");
  const createHref = isRaw
    ? "/inventory/raw-materials/new"
    : "/inventory/finished-goods/new";
  const createLabel = "Stock management";
  const newProductHref = isRaw
    ? "/products/new?kind=raw_material"
    : "/products/new?kind=finished_product";

  function itemLabel(r: InventoryDoc) {
    if (r.productId) {
      return productMap.get(r.productId)?.name || r.productId;
    }
    return r.materialName || "—";
  }

  function itemSku(r: InventoryDoc) {
    if (r.productId) {
      return productMap.get(r.productId)?.sku || "—";
    }
    return r.materialSku || "—";
  }

  function itemCategory(r: InventoryDoc) {
    const product = r.productId ? productMap.get(r.productId) : undefined;
    const cat = product?.categoryId
      ? categoryMap.get(product.categoryId)
      : undefined;
    return cat ? categoryLabel(cat) : "—";
  }

  const headerActions = (
    <div className="flex flex-wrap items-center gap-2">
      {isRaw ? (
        <Link href="/workshop" className={compactBtn}>
          Workshop catalog
        </Link>
      ) : null}
      {can("categories:read") ? (
        <Link href="/categories" className={compactBtn}>
          Categories
        </Link>
      ) : null}
      {can("products:write") ? (
        <Link href={newProductHref} className={compactBtn}>
          {isRaw ? "Add raw material to Workshop" : "Add finished good to Stock"}
        </Link>
      ) : null}
    </div>
  );

  return (
    <ModuleListPage<InventoryDoc>
      title={title}
      description={description}
      collectionName={COLLECTIONS.inventory}
      permission="inventory:read"
      writePermission="inventory:write"
      createHref={createHref}
      createLabel={createLabel}
      headerActions={headerActions}
      backHref={isRaw ? "/workshop" : "/dashboard"}
      backLabel={isRaw ? "Back to Workshop" : "Back to Dashboard"}
      baseFilter={(r) => resolveInventoryKind(r) === kind}
      searchPlaceholder={
        isRaw
          ? "Search Workshop item, SKU, category, or branch…"
          : "Search Stock item, SKU, category, or branch…"
      }
      getSearchText={(r) => {
        const product = r.productId ? productMap.get(r.productId) : undefined;
        return [
          itemLabel(r),
          itemSku(r),
          itemCategory(r),
          product?.unit || r.unit,
          branchMap.get(r.branchId)?.name,
          r.productId,
          r.branchId,
        ]
          .filter(Boolean)
          .join(" ");
      }}
      dashboardCards={[
        { key: "total", label: isRaw ? "Total materials" : "Total lines" },
        {
          key: "in_stock",
          label: "In stock",
          match: (r) => (r.quantityOnHand ?? 0) > 0 && !isLowStock(r),
        },
        {
          key: "low",
          label: "Low / reorder",
          match: (r) => isLowStock(r) && (r.quantityOnHand ?? 0) > 0,
        },
        {
          key: "out",
          label: "Out of stock",
          match: (r) => (r.quantityOnHand ?? 0) <= 0,
        },
      ]}
      selectFilters={[
        {
          key: "branch",
          label: "Branch",
          options: branches.map((b) => ({ value: b.id, label: b.name })),
          getValue: (r) => r.branchId,
        },
        ...(scopedCategories.length
          ? [
              {
                key: "category",
                label: "Category",
                options: scopedCategories.map((c) => ({
                  value: c.id,
                  label: categoryLabel(c),
                })),
                getValue: (r: InventoryDoc & { id: string }) => {
                  const product = r.productId
                    ? productMap.get(r.productId)
                    : undefined;
                  return product?.categoryId ?? "";
                },
              },
            ]
          : []),
      ]}
      columns={[
        {
          key: "item",
          header: isRaw ? "Workshop item" : "Stock item",
          cell: (r) => itemLabel(r),
          exportValue: (r) => itemLabel(r),
        },
        {
          key: "sku",
          header: "SKU",
          cell: (r) => itemSku(r),
          exportValue: (r) => itemSku(r),
        },
        {
          key: "category",
          header: "Category",
          cell: (r) => itemCategory(r),
          exportValue: (r) => itemCategory(r),
        },
        {
          key: "unit",
          header: "Unit",
          cell: (r) => {
            const product = r.productId ? productMap.get(r.productId) : undefined;
            return product?.unit || r.unit || "—";
          },
        },
        ...(!isRaw
          ? [
              {
                key: "price",
                header: "Selling price",
                cell: (r: InventoryDoc & { id: string }) => {
                  const product = r.productId
                    ? productMap.get(r.productId)
                    : undefined;
                  return product ? formatSellingPriceRange(product) : "—";
                },
              },
            ]
          : []),
        {
          key: "branch",
          header: "Branch",
          cell: (r) => branchMap.get(r.branchId)?.name || r.branchId,
        },
        {
          key: "onHand",
          header: "On hand",
          cell: (r) => r.quantityOnHand ?? 0,
        },
        {
          key: "reserved",
          header: "Reserved",
          cell: (r) => r.quantityReserved ?? 0,
        },
        {
          key: "reorder",
          header: "Reorder level",
          cell: (r) => r.reorderLevel ?? "—",
        },
        {
          key: "status",
          header: "Status",
          cell: (r) => {
            const low = isLowStock(r);
            if (!low) return <StatusBadge status="active" />;
            return (
              <StatusBadge
                status={r.quantityOnHand <= 0 ? "cancelled" : "pending"}
              />
            );
          },
        },
      ]}
    />
  );
}
