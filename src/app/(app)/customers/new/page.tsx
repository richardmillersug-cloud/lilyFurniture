"use client";

import { CreateFormPage, useFieldError } from "@/components/modules/create-form-page";
import { Field, FormFull, FormGrid, FormSection, fieldInputClass } from "@/components/ui/primitives";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { customerSchema } from "@/lib/validation/customer";

function CustomerFields() {
  const nameError = useFieldError("name");
  const phoneError = useFieldError("phone");
  const emailError = useFieldError("email");
  const addressError = useFieldError("address");
  const notesError = useFieldError("notes");

  return (
    <>
      <FormSection title="Contact" description="Primary customer details for quotes and payments.">
        <FormGrid>
          <FormFull>
            <Field label="Customer name" required error={nameError}>
              <input name="name" required placeholder="Full name or business name" className={fieldInputClass(nameError)} />
            </Field>
          </FormFull>
          <Field label="Phone" error={phoneError}>
            <input name="phone" type="tel" placeholder="+256…" className={fieldInputClass(phoneError)} />
          </Field>
          <Field label="Email" error={emailError}>
            <input name="email" type="email" placeholder="name@example.com" className={fieldInputClass(emailError)} />
          </Field>
          <FormFull>
            <Field label="Address" error={addressError}>
              <input name="address" placeholder="Street, city" className={fieldInputClass(addressError)} />
            </Field>
          </FormFull>
        </FormGrid>
      </FormSection>

      <FormSection title="Notes">
        <Field label="Notes" error={notesError}>
          <textarea name="notes" rows={3} placeholder="Preferences, delivery notes…" className={fieldInputClass(notesError)} />
        </Field>
      </FormSection>
    </>
  );
}

export default function NewCustomerPage() {
  return (
    <CreateFormPage
      title="Add customer"
      description="Capture contact details for sales and cashier workflows."
      permission="customers:write"
      collectionName={COLLECTIONS.customers}
      successHref={(id) => `/customers/${id}`}
      cancelHref="/customers"
      schema={customerSchema}
      submitLabel="Add customer"
      buildData={(form) => ({
        name: String(form.get("name") ?? ""),
        email: String(form.get("email") ?? ""),
        phone: String(form.get("phone") ?? ""),
        address: String(form.get("address") ?? ""),
        notes: String(form.get("notes") ?? ""),
      })}
    >
      <CustomerFields />
    </CreateFormPage>
  );
}
