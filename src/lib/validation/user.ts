import { z } from "zod";
import { optionalTextField, requiredEmailField, requiredTextField } from "./helpers";

export const userInviteSchema = z.object({
  displayName: requiredTextField("Full name", { min: 2 }),
  email: requiredEmailField(),
  phone: optionalTextField(40),
  password: requiredTextField("Temporary password", { min: 8, max: 128 }),
});

export type UserInviteFormValues = z.infer<typeof userInviteSchema>;
