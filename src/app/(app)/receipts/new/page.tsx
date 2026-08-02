"use client";

import { serverTimestamp } from "firebase/firestore";
import { CreateFormPage, useFieldError } from "@/components/modules/create-form-page";
import { EntitySelect } from "@/components/ui/entity-select";
import { Field, FormGrid, FormSection, fieldInputClass } from "@/components/ui/primitives";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { receiptSchema } from "@/lib/validation/receipt";

function ReceiptFields() {
  const numberError = useFieldError("number");
  const paymentIdError = useFieldError("paymentId");
  const salesOrderIdError = useFieldError("salesOrderId");
  const customerIdError = useFieldError("customerId");
  const branchIdError = useFieldError("branchId");
  const amountError = useFieldError("amount");

  return (
    <>
      <FormSection title="Receipt" description="Link this receipt to a payment and order.">
        <FormGrid>
          <Field label="Receipt number" hint="Leave blank to auto-generate" error={numberError}>
            <input name="number" className={fieldInputClass(numberError)} />
          </Field>
          <Field label="Amount" required error={amountError}>
            <input name="amount" type="number" min={0} step="0.01" required className={fieldInputClass(amountError)} />
          </Field>
          <Field label="Payment" required error={paymentIdError}>
            <EntitySelect
              name="paymentId"
              collectionName={COLLECTIONS.payments}
              permission="payments:read"
              labelField="number"
              orderByField="createdAt"
              placeholder="Select a payment"
              required
              error={paymentIdError}
            />
          </Field>
          <Field label="Sales order" required error={salesOrderIdError}>
            <EntitySelect
              name="salesOrderId"
              collectionName={COLLECTIONS.sales_orders}
              permission="sales_orders:read"
              labelField="number"
              orderByField="createdAt"
              placeholder="Select a sales order"
              required
              error={salesOrderIdError}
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
    </>
  );
}

export default function NewReceiptPage() {
  return (
    <CreateFormPage
      title="Issue receipt"
      description="Generate a receipt from a recorded payment."
      permission="receipts:write"
      collectionName={COLLECTIONS.receipts}
      successHref={(id) => `/receipts/${id}`}
      cancelHref="/receipts"
      schema={receiptSchema}
      submitLabel="Issue receipt"
      buildData={(form) => ({
        number: String(form.get("number") ?? `RCP-${Date.now()}`),
        paymentId: String(form.get("paymentId") ?? ""),
        salesOrderId: String(form.get("salesOrderId") ?? ""),
        customerId: String(form.get("customerId") ?? ""),
        branchId: String(form.get("branchId") ?? ""),
        amount: Number(form.get("amount") ?? 0),
        issuedAt: serverTimestamp(),
      })}
    >
      <ReceiptFields />
    </CreateFormPage>
  );
}
