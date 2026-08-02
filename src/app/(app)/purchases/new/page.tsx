"use client";

import { CreateFormPage } from "@/components/modules/create-form-page";
import {
  PurchaseFields,
  buildPurchaseFormData,
  buildPurchasePaymentData,
} from "@/components/purchases/purchase-fields";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { createDocument } from "@/lib/firebase/writes";
import { purchaseSchema } from "@/lib/validation/purchase";

export default function NewPurchasePage() {
  return (
    <CreateFormPage
      title="Record purchase"
      description="Log a supplier invoice for Workshop raw materials and optionally record the payment."
      permission="purchases:write"
      collectionName={COLLECTIONS.purchases}
      successHref="/purchases"
      cancelHref="/purchases"
      schema={purchaseSchema}
      submitLabel="Record purchase"
      buildData={(form) => buildPurchaseFormData(form)}
      afterCreate={async (id, data, form) => {
        const payment = buildPurchasePaymentData(form, id, data);
        if (!payment) return;
        await createDocument(COLLECTIONS.payments, payment);
      }}
    >
      <PurchaseFields rawMaterialsOnly />
    </CreateFormPage>
  );
}
