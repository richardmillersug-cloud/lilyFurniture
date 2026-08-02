"use client";

import { CreateFormPage, useFieldError } from "@/components/modules/create-form-page";
import { Field, FormFull, FormGrid, FormSection, fieldInputClass } from "@/components/ui/primitives";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { supplierSchema } from "@/lib/validation/supplier";

function SupplierFields() {
  const nameError = useFieldError("name");
  const contactPersonError = useFieldError("contactPerson");
  const phoneError = useFieldError("phone");
  const emailError = useFieldError("email");
  const addressError = useFieldError("address");
  const paymentTermsError = useFieldError("paymentTerms");
  const notesError = useFieldError("notes");

  return (
    <>
      <FormSection title="Supplier" description="Vendor identity and primary contact.">
        <FormGrid>
          <FormFull>
            <Field label="Supplier name" required error={nameError}>
              <input name="name" required placeholder="Company or trader name" className={fieldInputClass(nameError)} />
            </Field>
          </FormFull>
          <Field label="Contact person" error={contactPersonError}>
            <input name="contactPerson" placeholder="Primary contact" className={fieldInputClass(contactPersonError)} />
          </Field>
          <Field label="Phone" error={phoneError}>
            <input name="phone" type="tel" placeholder="+256…" className={fieldInputClass(phoneError)} />
          </Field>
          <Field label="Email" error={emailError}>
            <input name="email" type="email" placeholder="orders@supplier.com" className={fieldInputClass(emailError)} />
          </Field>
          <Field label="Payment terms" hint="e.g. Net 30, 50% deposit" error={paymentTermsError}>
            <input name="paymentTerms" className={fieldInputClass(paymentTermsError)} />
          </Field>
          <FormFull>
            <Field label="Address" error={addressError}>
              <input name="address" className={fieldInputClass(addressError)} />
            </Field>
          </FormFull>
        </FormGrid>
      </FormSection>

      <FormSection title="Notes">
        <Field label="Notes" error={notesError}>
          <textarea name="notes" rows={3} className={fieldInputClass(notesError)} />
        </Field>
      </FormSection>
    </>
  );
}

export default function NewSupplierPage() {
  return (
    <CreateFormPage
      title="Add supplier"
      description="Capture vendor details for purchasing, payables, and installment plans."
      permission="suppliers:write"
      collectionName={COLLECTIONS.suppliers}
      successHref={(id) => `/suppliers/${id}`}
      cancelHref="/suppliers"
      schema={supplierSchema}
      submitLabel="Add supplier"
      buildData={(form) => ({
        name: String(form.get("name") ?? ""),
        contactPerson: String(form.get("contactPerson") ?? ""),
        phone: String(form.get("phone") ?? ""),
        email: String(form.get("email") ?? ""),
        address: String(form.get("address") ?? ""),
        paymentTerms: String(form.get("paymentTerms") ?? ""),
        notes: String(form.get("notes") ?? ""),
        isActive: true,
      })}
    >
      <SupplierFields />
    </CreateFormPage>
  );
}
