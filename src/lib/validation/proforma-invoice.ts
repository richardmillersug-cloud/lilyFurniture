import { z } from "zod";
import { optionalTextField } from "./helpers";
import { lineItemFormSchema } from "./line-item-form";

export const proformaInvoiceSchema = lineItemFormSchema.extend({
  quotationId: optionalTextField(120),
});

export type ProformaInvoiceFormValues = z.infer<typeof proformaInvoiceSchema>;
