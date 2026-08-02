"use client";

import { createContext, useContext, useState, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import type { ZodType } from "zod";
import { RequirePermission } from "@/components/auth/require-auth";
import { createDocument } from "@/lib/firebase/writes";
import type { Permission } from "@/lib/auth/permissions";
import { zodIssuesToFieldErrors } from "@/lib/validation/helpers";
import { resolveBackLabel } from "@/lib/navigation-back";
import {
  Alert,
  FormActions,
  PageHeader,
  bareFormShellClass,
} from "@/components/ui/primitives";

export const FieldErrorContext = createContext<Record<string, string>>({});

/** Reads the inline validation message for a given form field name, if any. */
export function useFieldError(name: string): string | undefined {
  const errors = useContext(FieldErrorContext);
  return errors[name];
}

export function CreateFormPage({
  title,
  description,
  permission,
  collectionName,
  successHref,
  cancelHref,
  backLabel,
  buildData,
  schema,
  submitLabel = "Save",
  afterCreate,
  children,
}: {
  title: string;
  description: string;
  permission: Permission;
  collectionName: string;
  successHref: string | ((id: string) => string);
  cancelHref: string;
  /** Header back-link label (defaults from cancel destination). */
  backLabel?: string;
  buildData: (form: FormData) => Record<string, unknown>;
  /** Optional zod schema validated against the raw form fields before saving. */
  schema?: ZodType;
  submitLabel?: string;
  /** Optional side-effect after the document is created (e.g. update linked order). */
  afterCreate?: (
    id: string,
    data: Record<string, unknown>,
    form: FormData,
  ) => void | Promise<void>;
  children: ReactNode;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setFieldErrors({});

    const form = new FormData(event.currentTarget);

    if (schema) {
      const raw = Object.fromEntries(form.entries());
      const result = schema.safeParse(raw);
      if (!result.success) {
        setFieldErrors(zodIssuesToFieldErrors(result.error.issues));
        setError("Please fix the highlighted fields and try again.");
        return;
      }
    }

    setSubmitting(true);
    try {
      const data = buildData(form);
      const id = await createDocument(collectionName, data);
      if (afterCreate) {
        await afterCreate(id, data, form);
      }
      const href =
        typeof successHref === "function" ? successHref(id) : successHref;
      router.replace(href);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <RequirePermission permission={permission}>
      <PageHeader
        title={title}
        description={description}
        backHref={cancelHref}
        backLabel={resolveBackLabel(cancelHref, backLabel)}
      />
      <form onSubmit={onSubmit} className={bareFormShellClass}>
        <FieldErrorContext.Provider value={fieldErrors}>
          <div className="space-y-5">{children}</div>
        </FieldErrorContext.Provider>
        {error ? <Alert variant="error">{error}</Alert> : null}
        <FormActions
          submitting={submitting}
          submitLabel={submitLabel}
          cancelHref={cancelHref}
        />
      </form>
    </RequirePermission>
  );
}
