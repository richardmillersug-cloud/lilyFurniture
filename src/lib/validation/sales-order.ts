import { z } from "zod";
import { optionalTextField } from "./helpers";
import { lineItemFormSchema } from "./line-item-form";

/** Form fields only — `branchId` is taken from the signed-in user's assignment. */
export const salesOrderSchema = lineItemFormSchema
  .omit({ branchId: true })
  .extend({
    quotationId: optionalTextField(120),
    proformaInvoiceId: optionalTextField(120),
  });

export type SalesOrderFormValues = z.infer<typeof salesOrderSchema>;
