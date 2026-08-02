import { z } from "zod";
import {
  optionalNumberField,
  requiredNumberField,
  requiredTextField,
} from "./helpers";
import type { InventoryKind } from "@/types/firestore";

export const INVENTORY_KINDS: {
  value: InventoryKind;
  label: string;
  description: string;
}[] = [
  {
    value: "raw_material",
    label: "Workshop",
    description: "Timber, foam, fabric, hardware, and other Workshop inputs.",
  },
  {
    value: "finished_product",
    label: "Stock",
    description: "Catalog items ready for sale — e.g. GREEN 5×6 BED (G560B).",
  },
];

const quantityFields = {
  branchId: requiredTextField("Branch"),
  quantityOnHand: requiredNumberField("Quantity on hand", { min: 0 }),
  quantityReserved: optionalNumberField({ min: 0 }),
  reorderLevel: optionalNumberField({ min: 0 }),
};

/** Both Workshop and Stock stock lines select a catalog product of the matching kind. */
export const finishedProductInventorySchema = z.object({
  kind: z.literal("finished_product"),
  productId: requiredTextField("Product"),
  ...quantityFields,
});

export const rawMaterialInventorySchema = z.object({
  kind: z.literal("raw_material"),
  productId: requiredTextField("Raw material"),
  ...quantityFields,
});

export const inventorySchema = z.discriminatedUnion("kind", [
  finishedProductInventorySchema,
  rawMaterialInventorySchema,
]);

export type InventoryFormValues = z.infer<typeof inventorySchema>;

/** Treat legacy lines (no kind) as finished goods. */
export function resolveInventoryKind(
  row: { kind?: InventoryKind; productId?: string; materialName?: string },
): InventoryKind {
  if (row.kind === "raw_material" || row.kind === "finished_product") {
    return row.kind;
  }
  if (row.materialName && !row.productId) return "raw_material";
  return "finished_product";
}
