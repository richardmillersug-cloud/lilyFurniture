import { z } from "zod";
import { optionalEmailField, optionalTextField, requiredTextField } from "./helpers";

export const supplierSchema = z.object({
  name: requiredTextField("Supplier name"),
  contactPerson: optionalTextField(200),
  phone: optionalTextField(40),
  email: optionalEmailField(),
  address: optionalTextField(500),
  paymentTerms: optionalTextField(200),
  notes: optionalTextField(1000),
});

export type SupplierFormValues = z.infer<typeof supplierSchema>;
