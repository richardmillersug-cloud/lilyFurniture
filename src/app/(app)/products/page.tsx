"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { useAuth } from "@/components/providers/auth-provider";
import { useCollection } from "@/hooks/use-collection";
import { ModuleListPage } from "@/components/modules/module-list-page";
import { ListRowActions } from "@/components/ui/list-row-actions";
import { StatusBadge } from "@/components/ui/primitives";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { deleteDocument } from "@/lib/firebase/writes";
import {
  formatSellingPriceRange,
  resolveProductKind,
} from "@/lib/validation/product";
import type { CategoryDoc, InventoryKind, ProductDoc } from "@/types/firestore";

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

function ProductsList() {
  const searchParams = useSearchParams();
  const kindParam = searchParams.get("kind");
  const kindFilter: InventoryKind | null =
    kindParam === "raw_material" || kindParam === "finished_product"
      ? kindParam
      : null;

  const { can, hasRole } = useAuth();
  const { docs: categories } = useCollection<CategoryDoc>(COLLECTIONS.categories, {
    enabled: can("categories:read"),
    limit: 200,
  });
  const categoryMap = new Map(categories.map((c) => [c.id, c]));
  const categoryLabel = (c: CategoryDoc) =>
    c.parentId ? `${categoryMap.get(c.parentId)?.name ?? ""} > ${c.name}` : c.name;
  const canWrite = can("products:write");
  const canDelete =
    canWrite && (hasRole("admin") || hasRole("super_admin"));
  /** Cashiers and other non-inventory roles only see finished goods. */
  const finishedOnly = !can("inventory:read");
  const effectiveKind: InventoryKind | null = finishedOnly
    ? "finished_product"
    : kindFilter;

  const isRaw = effectiveKind === "raw_material";
  const title = isRaw
    ? "Workshop"
    : effectiveKind === "finished_product"
      ? "Stock"
      : "Products";
  const description = isRaw
    ? "Catalog items for Workshop — same list as Workshop in the sidebar."
    : effectiveKind === "finished_product"
      ? finishedOnly
        ? "Finished goods available for sale — raw materials are managed in Workshop."
        : "Catalog items for Stock — branch quantities are managed under Stock."
      : "Catalog for Workshop and Stock. Use Workshop and Stock for branch quantities.";

  const createHref = isRaw
    ? "/products/new?kind=raw_material"
    : effectiveKind === "finished_product"
      ? "/products/new?kind=finished_product"
      : "/products/new";
  const createLabel = isRaw
    ? "Add raw material to Workshop"
    : effectiveKind === "finished_product"
      ? "Add finished good to Stock"
      : "Add product";

  return (
    <ModuleListPage<ProductDoc>
      title={title}
      description={description}
      collectionName={COLLECTIONS.products}
      permission="products:read"
      writePermission="products:write"
      createHref={canWrite ? createHref : undefined}
      createLabel={createLabel}
      detailHref={(id) => `/products/${id}`}
      orderByField="name"
      backHref={
        isRaw
          ? "/workshop"
          : effectiveKind === "finished_product"
            ? "/inventory/finished-goods"
            : "/dashboard"
      }
      backLabel={
        isRaw
          ? "Back to Workshop"
          : effectiveKind === "finished_product"
            ? "Back to Stock"
            : "Back to Dashboard"
      }
      baseFilter={
        effectiveKind
          ? (r) => resolveProductKind(r) === effectiveKind
          : undefined
      }
      searchPlaceholder="Search name or SKU…"
      getSearchText={(r) => {
        const cat = categoryMap.get(r.categoryId ?? "");
        return [
          r.name,
          r.sku,
          r.description,
          r.productKind,
          cat ? categoryLabel(cat) : undefined,
        ]
          .filter(Boolean)
          .join(" ");
      }}
      dateFilter
      dashboardCards={[
        { key: "total", label: "Total" },
        {
          key: "active",
          label: "Active",
          match: (r) => r.isActive !== false,
        },
        {
          key: "inactive",
          label: "Inactive",
          match: (r) => r.isActive === false,
        },
        {
          key: "with_images",
          label: "With Images",
          match: (r) => (r.imageUrls?.length ?? 0) > 0,
        },
      ]}
      selectFilters={[
        {
          key: "status",
          label: "Status",
          options: [
            { value: "active", label: "Active" },
            { value: "inactive", label: "Inactive" },
          ],
          getValue: (r) => (r.isActive ? "active" : "inactive"),
        },
        {
          key: "category",
          label: "Category",
          options: categories.map((c) => ({
            value: c.id,
            label: categoryLabel(c),
          })),
          getValue: (r) => r.categoryId ?? "",
        },
        ...(!kindFilter
          ? [
              {
                key: "kind",
                label: "Type",
                options: [
                  { value: "raw_material", label: "Workshop" },
                  { value: "finished_product", label: "Stock" },
                ],
                getValue: (r: ProductDoc & { id: string }) =>
                  resolveProductKind(r),
              },
            ]
          : []),
      ]}
      columns={[
        {
          key: "name",
          header: isRaw ? "Workshop item" : "Product",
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
          key: "kind",
          header: "Type",
          cell: (r) =>
            resolveProductKind(r) === "raw_material"
              ? "Workshop"
              : "Stock",
        },
        {
          key: "category",
          header: "Category",
          cell: (r) => {
            const cat = categoryMap.get(r.categoryId ?? "");
            return cat ? categoryLabel(cat) : "—";
          },
        },
        ...(isRaw
          ? [
              {
                key: "unit",
                header: "Unit",
                cell: (r: ProductDoc & { id: string }) => r.unit || "—",
              },
            ]
          : [
              {
                key: "price",
                header: "Price",
                cell: (r: ProductDoc & { id: string }) =>
                  formatSellingPriceRange(r),
              },
              {
                key: "status",
                header: "Status",
                cell: (r: ProductDoc & { id: string }) => (
                  <StatusBadge status={r.isActive ? "active" : "inactive"} />
                ),
              },
            ]),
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

export default function ProductsPage() {
  return (
    <Suspense fallback={<p className="text-[var(--lf-muted)]">Loading…</p>}>
      <ProductsList />
    </Suspense>
  );
}
