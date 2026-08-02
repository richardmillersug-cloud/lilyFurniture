import { z } from "zod";
import {
  optionalTextField,
  requiredTextField,
} from "./helpers";
import type { InventoryKind } from "@/types/firestore";

export const PRODUCT_KINDS: {
  value: InventoryKind;
  label: string;
  description: string;
}[] = [
  {
    value: "raw_material",
    label: "Workshop",
    description: "Materials for Workshop — timber, foam, fabric, hardware.",
  },
  {
    value: "finished_product",
    label: "Stock",
    description: "Finished furniture for Stock — e.g. GREEN 5×6 BED.",
  },
];

export const productSchema = z
  .object({
    name: requiredTextField("Product name", { min: 2 }),
    /** System-generated on create; present as hidden field on edit. */
    sku: optionalTextField(40),
    productKind: z.enum(["raw_material", "finished_product"]),
    unit: optionalTextField(20),
    sellingPriceMin: optionalTextField(40),
    sellingPriceMax: optionalTextField(40),
    costPrice: optionalTextField(40),
    currency: optionalTextField(10),
    description: optionalTextField(2000),
  })
  .superRefine((data, ctx) => {
    const costRaw = String(data.costPrice ?? "").trim();
    if (costRaw) {
      const cost = Number(costRaw);
      const costLabel =
        data.productKind === "raw_material" ? "Buying price" : "Cost price";
      if (!Number.isFinite(cost)) {
        ctx.addIssue({
          code: "custom",
          message: `${costLabel} must be a valid number`,
          path: ["costPrice"],
        });
      } else if (cost < 0) {
        ctx.addIssue({
          code: "custom",
          message: `${costLabel} must be at least 0`,
          path: ["costPrice"],
        });
      }
    }

    if (data.productKind === "raw_material") return;

    const minRaw = String(data.sellingPriceMin ?? "").trim();
    const maxRaw = String(data.sellingPriceMax ?? "").trim();
    if (!minRaw) {
      ctx.addIssue({
        code: "custom",
        message: "Selling price (from) is required",
        path: ["sellingPriceMin"],
      });
    }
    if (!maxRaw) {
      ctx.addIssue({
        code: "custom",
        message: "Selling price (to) is required",
        path: ["sellingPriceMax"],
      });
    }
    const currency = String(data.currency ?? "").trim();
    if (!currency) {
      ctx.addIssue({
        code: "custom",
        message: "Currency is required",
        path: ["currency"],
      });
    }

    const min = Number(minRaw);
    const max = Number(maxRaw);
    if (minRaw && !Number.isFinite(min)) {
      ctx.addIssue({
        code: "custom",
        message: "Selling price (from) must be a valid number",
        path: ["sellingPriceMin"],
      });
    } else if (minRaw && min < 0) {
      ctx.addIssue({
        code: "custom",
        message: "Selling price (from) must be at least 0",
        path: ["sellingPriceMin"],
      });
    }
    if (maxRaw && !Number.isFinite(max)) {
      ctx.addIssue({
        code: "custom",
        message: "Selling price (to) must be a valid number",
        path: ["sellingPriceMax"],
      });
    } else if (maxRaw && max < 0) {
      ctx.addIssue({
        code: "custom",
        message: "Selling price (to) must be at least 0",
        path: ["sellingPriceMax"],
      });
    } else if (minRaw && maxRaw && Number.isFinite(min) && Number.isFinite(max) && max < min) {
      ctx.addIssue({
        code: "custom",
        message: "Selling price (to) must be greater than or equal to (from)",
        path: ["sellingPriceMax"],
      });
    }
  });

export type ProductFormValues = z.infer<typeof productSchema>;

/** Legacy products without productKind are finished goods. */
export function resolveProductKind(
  product: { productKind?: InventoryKind } | null | undefined,
): InventoryKind {
  if (product?.productKind === "raw_material") return "raw_material";
  return "finished_product";
}

/** Format product selling range for display, e.g. "UGX 40,000 – 45,000". */
export function formatSellingPriceRange(
  product: {
    currency?: string;
    unitPrice?: number;
    sellingPriceMin?: number;
    sellingPriceMax?: number;
  },
): string {
  const currency = product.currency || "UGX";
  const min = product.sellingPriceMin ?? product.unitPrice ?? 0;
  const max =
    product.sellingPriceMax ??
    product.sellingPriceMin ??
    product.unitPrice ??
    0;
  if (max > min) {
    return `${currency} ${min.toLocaleString()} – ${max.toLocaleString()}`;
  }
  return `${currency} ${min.toLocaleString()}`;
}

/** Finished-goods catalog only — cashiers / selling flows must not pick raw materials. */
export function isFinishedCatalogProduct(product: {
  productKind?: InventoryKind;
}): boolean {
  return resolveProductKind(product) === "finished_product";
}
