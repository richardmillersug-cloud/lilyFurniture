import type { InventoryKind } from "@/types/firestore";

/**
 * System-generated catalog SKU.
 * Raw materials: RM-20260729-A3F9B
 * Finished goods: FG-20260729-A3F9B
 */
export function generateProductSku(kind: InventoryKind = "finished_product"): string {
  const prefix = kind === "raw_material" ? "RM" : "FG";
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  const suffix = crypto.randomUUID().replace(/-/g, "").slice(0, 5).toUpperCase();
  return `${prefix}-${y}${m}${d}-${suffix}`;
}
