import { z } from "zod";
import { optionalTextField, requiredTextField } from "./helpers";

export const branchSchema = z.object({
  name: requiredTextField("Branch name", { min: 2 }),
  code: requiredTextField("Branch code", { min: 2, max: 20 }),
  address: optionalTextField(200),
  phone: optionalTextField(40),
});

export type BranchFormValues = z.infer<typeof branchSchema>;
