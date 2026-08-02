import { z } from "zod";

export const bootstrapSuperAdminSchema = z.object({
  email: z.string().email("Valid email is required"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128),
  displayName: z.string().min(2, "Display name is required").max(120),
  companyName: z.string().min(2, "Company name is required").max(160),
  phone: z.string().max(40).optional(),
});

export type BootstrapSuperAdminForm = z.infer<typeof bootstrapSuperAdminSchema>;
