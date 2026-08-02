"use client";

import { CreateFormPage, useFieldError } from "@/components/modules/create-form-page";
import { Field, FormFull, FormGrid, FormSection, fieldInputClass } from "@/components/ui/primitives";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { branchSchema } from "@/lib/validation/branch";

function BranchFields() {
  const nameError = useFieldError("name");
  const codeError = useFieldError("code");
  const addressError = useFieldError("address");
  const phoneError = useFieldError("phone");

  return (
    <FormSection title="Branch details" description="Location identity used across inventory and sales.">
      <FormGrid>
        <Field label="Branch name" required error={nameError}>
          <input name="name" required placeholder="e.g. Kampala Showroom" className={fieldInputClass(nameError)} />
        </Field>
        <Field label="Code" hint="Short unique code, e.g. KLA-01" required error={codeError}>
          <input name="code" required placeholder="KLA-01" className={fieldInputClass(codeError)} />
        </Field>
        <FormFull>
          <Field label="Address" error={addressError}>
            <input name="address" placeholder="Street, city" className={fieldInputClass(addressError)} />
          </Field>
        </FormFull>
        <Field label="Phone" error={phoneError}>
          <input name="phone" type="tel" placeholder="+256…" className={fieldInputClass(phoneError)} />
        </Field>
      </FormGrid>
    </FormSection>
  );
}

export default function NewBranchPage() {
  return (
    <CreateFormPage
      title="Add branch"
      description="Register a new Lilly Furniture location."
      permission="branches:write"
      collectionName={COLLECTIONS.branches}
      successHref={(id) => `/branches/${id}`}
      cancelHref="/branches"
      schema={branchSchema}
      submitLabel="Add branch"
      buildData={(form) => ({
        name: String(form.get("name") ?? ""),
        code: String(form.get("code") ?? "").toUpperCase(),
        address: String(form.get("address") ?? ""),
        phone: String(form.get("phone") ?? ""),
        isActive: true,
      })}
    >
      <BranchFields />
    </CreateFormPage>
  );
}
