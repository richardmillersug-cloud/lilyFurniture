"use client";

import { CreateFormPage, useFieldError } from "@/components/modules/create-form-page";
import { EntitySelect } from "@/components/ui/entity-select";
import { Field, FormFull, FormGrid, FormSection, fieldInputClass } from "@/components/ui/primitives";
import { generateQuotationNumber } from "@/lib/documents/document-number";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { quotationSchema } from "@/lib/validation/quotation";
import { isFinishedCatalogProduct } from "@/lib/validation/product";
import type { InventoryKind } from "@/types/firestore";

function QuotationFields() {
  const numberError = useFieldError("number");
  const customerIdError = useFieldError("customerId");
  const branchIdError = useFieldError("branchId");
  const productIdError = useFieldError("productId");
  const descriptionError = useFieldError("description");
  const quantityError = useFieldError("quantity");
  const unitPriceError = useFieldError("unitPrice");
  const notesError = useFieldError("notes");

  return (
    <>
      <FormSection title="Quotation" description="Customer, branch, and document number.">
        <FormGrid>
          <Field
            label="Quotation number"
            hint="Assigned automatically when you save"
            error={numberError}
          >
            <input
              value=""
              readOnly
              placeholder="Will be generated on save"
              className={`${fieldInputClass(numberError)} cursor-default bg-[var(--lf-surface-muted,#f5f5f4)]`}
            />
          </Field>
          <Field label="Branch" required error={branchIdError}>
            <EntitySelect
              name="branchId"
              collectionName={COLLECTIONS.branches}
              permission="branches:read"
              placeholder="Select a branch"
              required
              error={branchIdError}
            />
          </Field>
          <FormFull>
            <Field label="Customer" required error={customerIdError}>
              <EntitySelect
                name="customerId"
                collectionName={COLLECTIONS.customers}
                permission="customers:read"
                placeholder="Select a customer"
                required
                error={customerIdError}
              />
            </Field>
          </FormFull>
        </FormGrid>
      </FormSection>

      <FormSection title="Line item" description="First item on this quote — more can be added later.">
        <FormGrid>
          <FormFull>
            <Field label="Product" required error={productIdError}>
              <EntitySelect
                name="productId"
                collectionName={COLLECTIONS.products}
                permission="products:read"
                secondaryField="sku"
                placeholder="Select a finished good"
                required
                error={productIdError}
                filterDoc={(doc) =>
                  isFinishedCatalogProduct(
                    doc as { productKind?: InventoryKind },
                  )
                }
              />
            </Field>
          </FormFull>
          <FormFull>
            <Field label="Description" required error={descriptionError}>
              <input name="description" required placeholder="Line description" className={fieldInputClass(descriptionError)} />
            </Field>
          </FormFull>
          <Field label="Quantity" required error={quantityError}>
            <input name="quantity" type="number" min={1} defaultValue={1} required className={fieldInputClass(quantityError)} />
          </Field>
          <Field label="Unit price" required error={unitPriceError}>
            <input name="unitPrice" type="number" min={0} step="0.01" required className={fieldInputClass(unitPriceError)} />
          </Field>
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

export default function NewQuotationPage() {
  return (
    <CreateFormPage
      title="New quotation"
      description="Draft a quote. Line items can be expanded later."
      permission="quotations:create"
      collectionName={COLLECTIONS.quotations}
      successHref={(id) => `/quotations/${id}`}
      cancelHref="/quotations"
      schema={quotationSchema}
      submitLabel="Create quotation"
      buildData={(form) => {
        const unitPrice = Number(form.get("unitPrice") ?? 0);
        const quantity = Number(form.get("quantity") ?? 1);
        const lineTotal = unitPrice * quantity;
        return {
          number: generateQuotationNumber(),
          customerId: String(form.get("customerId") ?? ""),
          branchId: String(form.get("branchId") ?? ""),
          status: "draft",
          items: [
            {
              productId: String(form.get("productId") ?? ""),
              description: String(form.get("description") ?? ""),
              quantity,
              unitPrice,
              lineTotal,
            },
          ],
          subtotal: lineTotal,
          taxTotal: 0,
          discountTotal: 0,
          grandTotal: lineTotal,
          notes: String(form.get("notes") ?? ""),
        };
      }}
    >
      <QuotationFields />
    </CreateFormPage>
  );
}
