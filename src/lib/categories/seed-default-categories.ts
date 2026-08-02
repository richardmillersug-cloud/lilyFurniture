"use client";

import { COLLECTIONS } from "@/lib/firebase/collections";
import { createDocument } from "@/lib/firebase/writes";
import {
  DEFAULT_FINISHED_CATEGORIES,
  type DefaultCategoryParent,
} from "@/lib/categories/default-categories";
import { DEFAULT_WORKSHOP_CATEGORIES } from "@/lib/categories/default-workshop-categories";
import type { CategoryDoc, InventoryKind } from "@/types/firestore";

export type SeedDefaultCategoriesResult = {
  created: number;
  skipped: number;
};

/**
 * Creates missing categories from a taxonomy. Safe to re-run — skips existing slugs.
 */
export async function seedCategoryTaxonomy(
  existing: (Pick<CategoryDoc, "slug"> & { id: string })[],
  taxonomy: DefaultCategoryParent[],
  productKind: InventoryKind,
): Promise<SeedDefaultCategoriesResult> {
  const slugToId = new Map(
    existing
      .filter((c) => c.slug)
      .map((c) => [c.slug, c.id] as const),
  );

  let created = 0;
  let skipped = 0;

  for (const parent of taxonomy) {
    let parentId = slugToId.get(parent.slug);
    if (parentId) {
      skipped += 1;
    } else {
      parentId = await createDocument(COLLECTIONS.categories, {
        name: parent.name,
        slug: parent.slug,
        parentId: null,
        productKind,
        isActive: true,
      });
      slugToId.set(parent.slug, parentId);
      created += 1;
    }

    for (const child of parent.children) {
      if (slugToId.has(child.slug)) {
        skipped += 1;
        continue;
      }
      const id = await createDocument(COLLECTIONS.categories, {
        name: child.name,
        slug: child.slug,
        parentId,
        productKind,
        ...(child.defaultUnit ? { defaultUnit: child.defaultUnit } : {}),
        isActive: true,
      });
      slugToId.set(child.slug, id);
      created += 1;
    }
  }

  return { created, skipped };
}

/** Seeds finished-goods (Stock) room categories. */
export async function seedDefaultCategories(
  existing: (Pick<CategoryDoc, "slug"> & { id: string })[],
): Promise<SeedDefaultCategoriesResult> {
  return seedCategoryTaxonomy(
    existing,
    DEFAULT_FINISHED_CATEGORIES,
    "finished_product",
  );
}

/** Seeds workshop raw-material categories with recommended UOMs. */
export async function seedWorkshopCategories(
  existing: (Pick<CategoryDoc, "slug"> & { id: string })[],
): Promise<SeedDefaultCategoriesResult> {
  return seedCategoryTaxonomy(
    existing,
    DEFAULT_WORKSHOP_CATEGORIES,
    "raw_material",
  );
}
