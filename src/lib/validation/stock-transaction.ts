import { z } from "zod";
import { optionalTextField, requiredNumberField, requiredTextField } from "./helpers";

export const stockTransactionTypeValues = [
  "in",
  "out",
  "adjustment",
  "transfer",
  "sale",
  "return",
] as const;

export const stockTransactionSchema = z.object({
  type: z.enum(stockTransactionTypeValues, "Select a movement type"),
  productId: requiredTextField("Product ID"),
  branchId: requiredTextField("Branch ID"),
  quantity: requiredNumberField("Quantity", { positive: true }),
  referenceType: optionalTextField(60),
  referenceId: optionalTextField(120),
  notes: optionalTextField(1000),
});

export type StockTransactionFormValues = z.infer<typeof stockTransactionSchema>;
