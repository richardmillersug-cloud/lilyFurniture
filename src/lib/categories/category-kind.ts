import type { CategoryDoc, InventoryKind } from "@/types/firestore";

/** Whether a category should appear for a given catalog kind. */
export function categoryAppliesToKind(
  category: Pick<CategoryDoc, "productKind">,
  kind: InventoryKind,
): boolean {
  if (!category.productKind) return true;
  return category.productKind === kind;
}
