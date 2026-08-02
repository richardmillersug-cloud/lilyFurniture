"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@/components/providers/auth-provider";
import { useCollection } from "@/hooks/use-collection";
import { Field, fieldInputClass } from "@/components/ui/primitives";
import { COLLECTIONS } from "@/lib/firebase/collections";
import type { CategoryDoc, InventoryKind } from "@/types/firestore";
import { categoryAppliesToKind } from "@/lib/categories/category-kind";

/**
 * Two dependent dropdowns for picking a category: a top-level "Category"
 * (e.g. Living Room) and a dependent "Sub-category" (e.g. Sofa Sets) whose
 * options update based on the selected category. Submits a single hidden
 * `categoryId` field pointing at whichever level was actually chosen.
 */
export function CategoryFields({
  name = "categoryId",
  categoryError,
  subCategoryError,
  defaultCategoryId = "",
  /** Limit options to categories for this catalog (Stock = finished_product). */
  productKind,
  onCategoryChange,
}: {
  name?: string;
  categoryError?: string;
  subCategoryError?: string;
  defaultCategoryId?: string;
  productKind?: InventoryKind;
  /** Called when the effective category selection changes. */
  onCategoryChange?: (category: (CategoryDoc & { id: string }) | null) => void;
}) {
  const { can } = useAuth();
  const canRead = can("categories:read") || can("products:read");
  const { docs, loading } = useCollection<CategoryDoc>(COLLECTIONS.categories, {
    orderByField: "name",
    enabled: canRead,
    limit: 500,
  });

  const scoped = useMemo(
    () =>
      productKind
        ? docs.filter((d) => categoryAppliesToKind(d, productKind))
        : docs,
    [docs, productKind],
  );

  const topLevel = scoped.filter((d) => !d.parentId && d.isActive !== false);
  const childrenByParent = useMemo(() => {
    const map = new Map<string, (CategoryDoc & { id: string })[]>();
    for (const doc of scoped) {
      if (!doc.parentId || doc.isActive === false) continue;
      map.set(doc.parentId, [...(map.get(doc.parentId) ?? []), doc]);
    }
    return map;
  }, [scoped]);

  const [topId, setTopId] = useState("");
  const [subId, setSubId] = useState("");
  const [initialized, setInitialized] = useState(false);
  const onCategoryChangeRef = useRef(onCategoryChange);
  onCategoryChangeRef.current = onCategoryChange;
  const lastNotifiedId = useRef<string | null>(null);

  useEffect(() => {
    if (initialized || !defaultCategoryId || scoped.length === 0) return;
    const defaultDoc = scoped.find((d) => d.id === defaultCategoryId);
    if (!defaultDoc) return;
    setTopId(defaultDoc.parentId || defaultDoc.id);
    setSubId(defaultDoc.parentId ? defaultDoc.id : "");
    setInitialized(true);
  }, [scoped, defaultCategoryId, initialized]);

  const children = topId ? childrenByParent.get(topId) ?? [] : [];
  const hasChildren = children.length > 0;
  const effectiveCategoryId = hasChildren ? subId : topId;

  useEffect(() => {
    const cb = onCategoryChangeRef.current;
    if (!cb) return;
    if (lastNotifiedId.current === effectiveCategoryId) return;
    lastNotifiedId.current = effectiveCategoryId;
    if (!effectiveCategoryId) {
      cb(null);
      return;
    }
    cb(scoped.find((d) => d.id === effectiveCategoryId) ?? null);
  }, [effectiveCategoryId, scoped]);

  return (
    <>
      <Field label="Category" error={categoryError}>
        <select
          value={topId}
          onChange={(e) => {
            setTopId(e.target.value);
            setSubId("");
          }}
          className={fieldInputClass(categoryError)}
          disabled={!canRead}
        >
          <option value="">{loading ? "Loading…" : "No category"}</option>
          {topLevel.map((top) => (
            <option key={top.id} value={top.id}>
              {top.name}
            </option>
          ))}
        </select>
      </Field>
      <Field
        label="Sub-category"
        hint={
          topId && !hasChildren
            ? "No sub-categories under this category"
            : undefined
        }
        error={subCategoryError}
      >
        <select
          value={subId}
          onChange={(e) => setSubId(e.target.value)}
          className={fieldInputClass(subCategoryError)}
          disabled={!canRead || !topId || !hasChildren}
        >
          <option value="">
            {!topId
              ? "Select a category first"
              : hasChildren
                ? "No sub-category"
                : "—"}
          </option>
          {children.map((child) => (
            <option key={child.id} value={child.id}>
              {child.name}
              {child.defaultUnit ? ` (${child.defaultUnit})` : ""}
            </option>
          ))}
        </select>
      </Field>
      <input type="hidden" name={name} value={effectiveCategoryId} readOnly />
    </>
  );
}
