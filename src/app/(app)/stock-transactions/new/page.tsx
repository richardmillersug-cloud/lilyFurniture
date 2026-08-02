"use client";

import { CreateFormPage, useFieldError } from "@/components/modules/create-form-page";
import { useAuth } from "@/components/providers/auth-provider";
import { EntitySelect } from "@/components/ui/entity-select";
import { Field, FormFull, FormGrid, FormSection, fieldInputClass } from "@/components/ui/primitives";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { useCollection } from "@/hooks/use-collection";
import { stockTransactionSchema } from "@/lib/validation/stock-transaction";
import type { ProductDoc } from "@/types/firestore";

function StockTransactionFields() {
  const typeError = useFieldError("type");
  const productIdError = useFieldError("productId");
  const branchIdError = useFieldError("branchId");
  const quantityError = useFieldError("quantity");
  const referenceTypeError = useFieldError("referenceType");
  const referenceIdError = useFieldError("referenceId");
  const notesError = useFieldError("notes");

  return (
    <>
      <FormSection title="Movement" description="Type, product, branch, and quantity.">
        <FormGrid>
          <Field label="Type" required error={typeError}>
            <select name="type" className={fieldInputClass(typeError)} defaultValue="in">
              <option value="in">Stock in</option>
              <option value="out">Stock out</option>
              <option value="adjustment">Adjustment</option>
              <option value="transfer">Transfer</option>
              <option value="sale">Sale</option>
              <option value="return">Return</option>
            </select>
          </Field>
          <Field label="Quantity" required error={quantityError}>
            <input name="quantity" type="number" min={1} required className={fieldInputClass(quantityError)} />
          </Field>
          <Field label="Product" required error={productIdError}>
            <EntitySelect
              name="productId"
              collectionName={COLLECTIONS.products}
              permission="products:read"
              secondaryField="sku"
              placeholder="Select a product"
              required
              error={productIdError}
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
        </FormGrid>
      </FormSection>

      <FormSection title="Reference" description="Optional link to a related document.">
        <FormGrid>
          <Field label="Reference type" error={referenceTypeError}>
            <input name="referenceType" placeholder="sales_order" className={fieldInputClass(referenceTypeError)} />
          </Field>
          <Field label="Reference ID" error={referenceIdError}>
            <input name="referenceId" className={fieldInputClass(referenceIdError)} />
          </Field>
          <FormFull>
            <Field label="Notes" error={notesError}>
              <textarea name="notes" rows={3} className={fieldInputClass(notesError)} />
            </Field>
          </FormFull>
        </FormGrid>
      </FormSection>
    </>
  );
}

export default function NewStockTransactionPage() {
  const { can, profile, user } = useAuth();
  const { docs: products } = useCollection<ProductDoc>(COLLECTIONS.products, {
    enabled: can("products:read"),
    limit: 500,
  });
  const productMap = new Map(products.map((p) => [p.id, p]));
  const actorName =
    profile?.displayName || profile?.email || user?.email || "";

  return (
    <CreateFormPage
      title="Record stock movement"
      description="Append an entry to the stock ledger (cannot be deleted)."
      permission="stock_transactions:write"
      collectionName={COLLECTIONS.stock_transactions}
      successHref="/stock-transactions"
      cancelHref="/stock-transactions"
      schema={stockTransactionSchema}
      submitLabel="Record movement"
      buildData={(form) => {
        const productId = String(form.get("productId") ?? "");
        const product = productMap.get(productId);
        return {
          productId,
          productName: product?.name || undefined,
          branchId: String(form.get("branchId") ?? ""),
          type: String(form.get("type") ?? "in"),
          quantity: Number(form.get("quantity") ?? 0),
          notes: String(form.get("notes") ?? ""),
          referenceType: String(form.get("referenceType") ?? "") || undefined,
          referenceId: String(form.get("referenceId") ?? "") || undefined,
          actorName: actorName || undefined,
        };
      }}
    >
      <StockTransactionFields />
    </CreateFormPage>
  );
}
