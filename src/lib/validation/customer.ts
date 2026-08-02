import { z } from "zod";
import { optionalEmailField, optionalTextField, requiredTextField } from "./helpers";

export const customerSchema = z.object({
  name: requiredTextField("Customer name", { min: 2 }),
  phone: optionalTextField(40),
  email: optionalEmailField(),
  address: optionalTextField(200),
  notes: optionalTextField(1000),
});

export type CustomerFormValues = z.infer<typeof customerSchema>;
