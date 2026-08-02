import { z } from "zod";
import { optionalTextField, requiredTextField } from "./helpers";

export const categorySchema = z.object({
  name: requiredTextField("Category name", { min: 2 }),
  slug: optionalTextField(160),
  description: optionalTextField(500),
});

export type CategoryFormValues = z.infer<typeof categorySchema>;
