"use client";

import { use } from "react";
import { EditFormPage } from "@/components/modules/edit-form-page";
import {
  PurchaseFields,
  buildPurchaseFormData,
} from "@/components/purchases/purchase-fields";
import { RequirePermission } from "@/components/auth/require-auth";
import { useDocument } from "@/hooks/use-document";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { purchaseSchema } from "@/lib/validation/purchase";
import type { PurchaseDoc } from "@/types/firestore";

export default function EditPurchasePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { data, loading, error } = useDocument<PurchaseDoc>(
    COLLECTIONS.purchases,
    id,
  );

  if (loading) {
    return (
      <RequirePermission permission="purchases:write">
        <p className="text-[var(--lf-muted)]">Loading…</p>
      </RequirePermission>
    );
  }

  if (error || !data) {
    return (
      <RequirePermission permission="purchases:write">
        <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {error || "Purchase not found."}
        </p>
      </RequirePermission>
    );
  }

  return (
    <EditFormPage
      title="Edit purchase"
      description={`Update purchase of ${data.itemName || "item"}.`}
      permission="purchases:write"
      collectionName={COLLECTIONS.purchases}
      documentId={id}
      successHref={`/purchases/${id}`}
      cancelHref={`/purchases/${id}`}
      schema={purchaseSchema}
      submitLabel="Save changes"
      buildData={(form) => buildPurchaseFormData(form)}
    >
      <PurchaseFields defaults={data} showPayment={false} />
    </EditFormPage>
  );
}
