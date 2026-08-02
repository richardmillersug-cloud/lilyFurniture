import type { z } from "zod";
import { lineItemFormSchema } from "./line-item-form";

export const quotationSchema = lineItemFormSchema;

export type QuotationFormValues = z.infer<typeof quotationSchema>;
