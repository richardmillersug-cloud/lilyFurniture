"use client";

import { CreateFormPage, useFieldError } from "@/components/modules/create-form-page";
import { EntitySelect } from "@/components/ui/entity-select";
import { Field, FormFull, FormGrid, FormSection, fieldInputClass } from "@/components/ui/primitives";
import { generateProformaNumber } from "@/lib/documents/document-number";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { proformaInvoiceSchema } from "@/lib/validation/proforma-invoice";
import { isFinishedCatalogProduct } from "@/lib/validation/product";
import type { InventoryKind } from "@/types/firestore";

function ProformaFields() {
  const numberError = useFieldError("number");
  const customerIdError = useFieldError("customerId");
  const branchIdError = useFieldError("branchId");
  const quotationIdError = useFieldError("quotationId");
  const productIdError = useFieldError("productId");
  const descriptionError = useFieldError("description");
  const quantityError = useFieldError("quantity");
  const unitPriceError = useFieldError("unitPrice");
  const notesError = useFieldError("notes");

  return (
    <>
      <FormSection title="Proforma" description="Customer, branch, and optional quotation link.">
        <FormGrid>
          <Field
            label="Proforma number"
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
          <Field label="Quotation" hint="Optional" error={quotationIdError}>
            <EntitySelect
              name="quotationId"
              collectionName={COLLECTIONS.quotations}
              permission="quotations:read"
              labelField="number"
              orderByField="createdAt"
              placeholder="Link a quotation"
              allowEmpty
              emptyLabel="No quotation"
              error={quotationIdError}
            />
          </Field>
        </FormGrid>
      </FormSection>

      <FormSection title="Line item">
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
              <input name="description" required className={fieldInputClass(descriptionError)} />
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

export default function NewProformaPage() {
  return (
    <CreateFormPage
      title="New proforma invoice"
      description="Issue a proforma for a customer order."
      permission="proforma_invoices:write"
      collectionName={COLLECTIONS.proforma_invoices}
      successHref={(id) => `/proforma-invoices/${id}`}
      cancelHref="/quotations?tab=proformas"
      schema={proformaInvoiceSchema}
      submitLabel="Create proforma"
      buildData={(form) => {
        const unitPrice = Number(form.get("unitPrice") ?? 0);
        const quantity = Number(form.get("quantity") ?? 1);
        const lineTotal = unitPrice * quantity;
        return {
          number: generateProformaNumber(),
          customerId: String(form.get("customerId") ?? ""),
          branchId: String(form.get("branchId") ?? ""),
          quotationId: String(form.get("quotationId") ?? "") || undefined,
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
      <ProformaFields />
    </CreateFormPage>
  );
}
