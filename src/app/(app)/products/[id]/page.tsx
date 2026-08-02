"use client";

import { use } from "react";
import Link from "next/link";
import { RequirePermission } from "@/components/auth/require-auth";
import { useAuth } from "@/components/providers/auth-provider";
import { useDocument } from "@/hooks/use-document";
import { COLLECTIONS } from "@/lib/firebase/collections";
import type { ProductDoc, SupplierDoc } from "@/types/firestore";
import {
  PageHeader,
  Panel,
  StatusBadge,
  btnSecondaryClass,
} from "@/components/ui/primitives";
import {
  formatSellingPriceRange,
  resolveProductKind,
} from "@/lib/validation/product";

export default function ProductDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { can } = useAuth();
  const { data, loading, error } = useDocument<ProductDoc>(
    COLLECTIONS.products,
    id,
  );
  const { data: category } = useDocument<{ name: string; parentId?: string | null }>(
    COLLECTIONS.categories,
    can("categories:read") ? data?.categoryId : undefined,
  );
  const { data: parentCategory } = useDocument<{ name: string }>(
    COLLECTIONS.categories,
    can("categories:read") ? category?.parentId ?? undefined : undefined,
  );
  const { data: supplier } = useDocument<SupplierDoc>(
    COLLECTIONS.suppliers,
    can("suppliers:read") ? data?.supplierId : undefined,
  );
  const categoryLabel = category
    ? parentCategory
      ? `${parentCategory.name} > ${category.name}`
      : category.name
    : "—";

  const image = data?.imageUrls?.[0];
  const isRaw = resolveProductKind(data) === "raw_material";
  const blockedRaw = isRaw && !can("inventory:read");

  return (
    <RequirePermission permission="products:read">
      <PageHeader
        title={
          blockedRaw
            ? "Access denied"
            : data?.name || (isRaw ? "Workshop" : "Stock")
        }
        description={
          blockedRaw
            ? "Raw materials are only available in Workshop."
            : `SKU: ${data?.sku || "—"}`
        }
        backHref={
          blockedRaw
            ? "/dashboard"
            : isRaw
              ? "/workshop"
              : "/inventory/finished-goods"
        }
        backLabel={
          blockedRaw
            ? "Back to Dashboard"
            : isRaw
              ? "Back to Workshop"
              : "Back to Stock"
        }
        action={
          !blockedRaw && can("products:write") && data ? (
            <Link href={`/products/${id}/edit`} className={btnSecondaryClass}>
              Edit
            </Link>
          ) : undefined
        }
      />
      {blockedRaw ? (
        <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          Cashiers can only view finished goods. Raw materials are managed by
          Workshop / store managers.
        </p>
      ) : null}
      {loading ? <p className="text-[var(--lf-muted)]">Loading…</p> : null}
      {error ? (
        <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      ) : null}
      {!loading && !data && !blockedRaw ? (
        <p className="text-[var(--lf-muted)]">Product not found.</p>
      ) : null}
      {data && !blockedRaw ? (
        <div className="grid gap-4 lg:grid-cols-[220px_1fr]">
          <Panel className="flex items-center justify-center p-4">
            {image ? (
              <img
                src={image}
                alt={data.name}
                className="aspect-square w-full rounded-lg object-cover"
              />
            ) : (
              <div className="flex aspect-square w-full items-center justify-center rounded-lg border border-dashed border-[var(--lf-border)] text-sm text-[var(--lf-muted)]">
                No photo
              </div>
            )}
          </Panel>
          <Panel className="space-y-3 p-6">
            <Row label="Name" value={data.name} />
            <Row label="SKU" value={data.sku} />
            <Row label="Category" value={categoryLabel} />
            {isRaw && data.unit ? <Row label="Unit" value={data.unit} /> : null}
            {isRaw ? (
              <>
                <Row
                  label="Buying price"
                  value={
                    data.costPrice != null && data.costPrice > 0
                      ? `UGX ${data.costPrice.toLocaleString()}`
                      : "—"
                  }
                />
                <Row
                  label="Supplier"
                  value={
                    supplier?.name || (data.supplierId ? data.supplierId : "—")
                  }
                />
              </>
            ) : (
              <>
                <Row
                  label="Selling price"
                  value={formatSellingPriceRange(data)}
                />
                <Row
                  label="Cost price"
                  value={
                    data.costPrice != null
                      ? `${data.currency || "UGX"} ${data.costPrice.toLocaleString()}`
                      : "—"
                  }
                />
                <Row label="Description" value={data.description || "—"} />
                <Row
                  label="Status"
                  value={
                    <StatusBadge status={data.isActive ? "active" : "inactive"} />
                  }
                />
              </>
            )}
          </Panel>
        </div>
      ) : null}
    </RequirePermission>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4 border-b border-[var(--lf-border)] py-2 text-sm last:border-0">
      <span className="text-[var(--lf-muted)]">{label}</span>
      <span className="max-w-[60%] text-right text-[var(--lf-ink)]">
        {value}
      </span>
    </div>
  );
}
