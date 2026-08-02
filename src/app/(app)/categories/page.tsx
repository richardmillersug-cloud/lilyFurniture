"use client";

import { useState } from "react";
import { useAuth } from "@/components/providers/auth-provider";
import { useCollection } from "@/hooks/use-collection";
import { ModuleListPage } from "@/components/modules/module-list-page";
import { ListRowActions } from "@/components/ui/list-row-actions";
import { StatusBadge, btnSecondaryClass } from "@/components/ui/primitives";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { deleteDocument } from "@/lib/firebase/writes";
import type { CategoryDoc } from "@/types/firestore";

function ClearAllCategoriesButton({
  categories,
  loading,
}: {
  categories: (CategoryDoc & { id: string })[];
  loading: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function onClearAll() {
    if (!categories.length) return;
    if (
      !window.confirm(
        `Delete all ${categories.length} categories?\n\nThis cannot be undone. Products that used these categories will keep the old category id until you reassign them.`,
      )
    ) {
      return;
    }

    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const children = categories.filter((c) => c.parentId);
      const parents = categories.filter((c) => !c.parentId);
      let deleted = 0;
      for (const row of [...children, ...parents]) {
        await deleteDocument(COLLECTIONS.categories, row.id);
        deleted += 1;
      }
      setResult(
        `Deleted ${deleted} categor${deleted === 1 ? "y" : "ies"}.`,
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to delete categories",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col items-end gap-1.5">
      <button
        type="button"
        onClick={() => void onClearAll()}
        disabled={busy || loading || categories.length === 0}
        className={`${btnSecondaryClass} !border-[var(--lf-error-border)] !text-[var(--lf-error-fg)] disabled:cursor-not-allowed disabled:opacity-60`}
        title="Delete every category"
      >
        {busy
          ? "Deleting…"
          : loading
            ? "Loading…"
            : categories.length
              ? `Clear all (${categories.length})`
              : "No categories"}
      </button>
      {result ? (
        <span className="text-xs text-[var(--lf-success-fg)]">{result}</span>
      ) : null}
      {error ? (
        <span className="text-xs text-[var(--lf-error-fg)]">{error}</span>
      ) : null}
    </div>
  );
}

function catalogLabel(kind: CategoryDoc["productKind"]) {
  if (kind === "finished_product") return "Stock";
  if (kind === "raw_material") return "Workshop";
  return "Shared";
}

export default function CategoriesPage() {
  const { can, hasRole } = useAuth();
  const { docs: categories, loading: categoriesLoading } = useCollection<CategoryDoc>(
    COLLECTIONS.categories,
    {
      enabled: can("categories:read") || can("products:read"),
      limit: 500,
    },
  );
  const categoryMap = new Map(categories.map((c) => [c.id, c]));
  const canWrite = can("categories:write");
  const canDelete =
    canWrite && (hasRole("admin") || hasRole("super_admin"));

  return (
    <ModuleListPage<CategoryDoc>
      title="Categories"
      description=""
      collectionName={COLLECTIONS.categories}
      anyOf={["categories:read", "products:read"]}
      writePermission="categories:write"
      createHref="/categories/new"
      createLabel="Add category"
      detailHref={(id) => `/categories/${id}`}
      orderByField="name"
      backHref="/workshop"
      backLabel="Back to Workshop"
      searchPlaceholder="Search category name or description…"
      getSearchText={(r) =>
        [
          r.name,
          r.slug,
          r.description,
          catalogLabel(r.productKind),
          r.defaultUnit,
          categoryMap.get(r.parentId ?? "")?.name,
        ]
          .filter(Boolean)
          .join(" ")
      }
      headerActions={
        canDelete ? (
          <ClearAllCategoriesButton
            categories={categories}
            loading={categoriesLoading}
          />
        ) : undefined
      }
      columns={[
        {
          key: "name",
          header: "Category",
          cell: (r) => r.name,
        },
        {
          key: "parent",
          header: "Parent",
          cell: (r) =>
            categoryMap.get(r.parentId ?? "")?.name || "— (top-level)",
        },
        {
          key: "catalog",
          header: "Catalog",
          cell: (r) => catalogLabel(r.productKind),
        },
        {
          key: "unit",
          header: "Default UOM",
          cell: (r) => r.defaultUnit || "—",
        },
        {
          key: "description",
          header: "Includes",
          cell: (r) => r.description || "—",
        },
        { key: "slug", header: "Slug", cell: (r) => r.slug },
        {
          key: "status",
          header: "Status",
          cell: (r) => (
            <StatusBadge status={r.isActive ? "active" : "inactive"} />
          ),
        },
        {
          key: "actions",
          header: "Actions",
          className: "w-[1%] whitespace-nowrap",
          cell: (r) => (
            <ListRowActions
              name={r.name}
              viewHref={`/categories/${r.id}`}
              editHref={canWrite ? `/categories/${r.id}/edit` : undefined}
              onDelete={
                canDelete
                  ? async () => {
                      const hasChildren = categories.some(
                        (c) => c.parentId === r.id,
                      );
                      if (hasChildren) {
                        throw new Error(
                          "Remove or reassign sub-categories before deleting this category.",
                        );
                      }
                      await deleteDocument(COLLECTIONS.categories, r.id);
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
