import { z } from "zod";
import { optionalEmailField, optionalTextField, requiredTextField } from "./helpers";

export const companySettingsSchema = z.object({
  companyName: requiredTextField("Company name", { min: 2 }),
  legalName: optionalTextField(160),
  email: optionalEmailField(),
  phone: optionalTextField(40),
  address: optionalTextField(300),
  currency: requiredTextField("Currency", { max: 10 }),
  timezone: requiredTextField("Timezone", { max: 60 }),
});

export type CompanySettingsFormValues = z.infer<typeof companySettingsSchema>;
