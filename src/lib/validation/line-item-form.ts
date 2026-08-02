import { z } from "zod";
import { optionalTextField, requiredNumberField, requiredTextField } from "./helpers";

/**
 * Shared shape for the single-line-item documents (quotations, proforma invoices,
 * sales orders) — all collect the same flat form fields before nesting them into
 * an `items` array in `buildData`.
 */
export const lineItemFormSchema = z.object({
  number: optionalTextField(60),
  customerId: requiredTextField("Customer ID"),
  branchId: requiredTextField("Branch ID"),
  productId: requiredTextField("Product ID"),
  description: requiredTextField("Description", { min: 2 }),
  quantity: requiredNumberField("Quantity", { positive: true }),
  unitPrice: requiredNumberField("Unit price", { min: 0 }),
  notes: optionalTextField(1000),
});

export type LineItemFormValues = z.infer<typeof lineItemFormSchema>;
