import { z } from "zod";

/** Non-empty, trimmed text field with a friendly required/length message. */
export function requiredTextField(label: string, opts?: { min?: number; max?: number }) {
  let schema = z.string().trim().min(1, `${label} is required`);
  if (opts?.min && opts.min > 1) {
    schema = schema.min(opts.min, `${label} must be at least ${opts.min} characters`);
  }
  return schema.max(opts?.max ?? 500, `${label} must be under ${opts?.max ?? 500} characters`);
}

/** Optional trimmed text field — empty string / undefined are both fine. */
export function optionalTextField(max = 500) {
  return z.string().max(max, `Must be under ${max} characters`).optional();
}

/** Optional email — accepts blank, otherwise must be a valid address. */
export function optionalEmailField(message = "Enter a valid email address") {
  return z.union([z.literal(""), z.string().trim().email(message)]).optional();
}

/** Required email address. */
export function requiredEmailField(message = "Enter a valid email address") {
  return z.string().trim().min(1, "Email is required").email(message);
}

/**
 * Required numeric field sourced from a raw form string (e.g. `<input type="number">`).
 * Distinguishes "required" from "must be a valid number" / "must be greater than X".
 */
export function requiredNumberField(
  label: string,
  opts?: { min?: number; positive?: boolean },
) {
  return z
    .string()
    .trim()
    .min(1, `${label} is required`)
    .transform((v) => Number(v))
    .refine((v) => Number.isFinite(v), { message: `${label} must be a valid number` })
    .refine((v) => (opts?.positive ? v > 0 : true), {
      message: `${label} must be greater than 0`,
    })
    .refine((v) => (opts?.min !== undefined ? v >= opts.min : true), {
      message: `${label} must be at least ${opts?.min}`,
    });
}

/** Optional numeric field — blank defaults to 0. */
export function optionalNumberField(opts?: { min?: number }) {
  return z
    .string()
    .optional()
    .transform((v) => (v === undefined || v.trim() === "" ? 0 : Number(v)))
    .refine((v) => Number.isFinite(v), { message: "Must be a valid number" })
    .refine((v) => (opts?.min !== undefined ? v >= opts.min : true), {
      message: `Must be at least ${opts?.min}`,
    });
}

/** Flattens the first issue per field path into a simple `{ fieldName: message }` map. */
export function zodIssuesToFieldErrors(
  issues: { path: PropertyKey[]; message: string }[],
): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const issue of issues) {
    const key = String(issue.path[0] ?? "");
    if (key && !errors[key]) {
      errors[key] = issue.message;
    }
  }
  return errors;
}
