"use client";

import { ModuleDetailPage } from "@/components/modules/module-detail-page";
import { COLLECTIONS } from "@/lib/firebase/collections";

export default function SupplierDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <ModuleDetailPage
      params={params}
      collectionName={COLLECTIONS.suppliers}
      permission="suppliers:read"
      titleField="name"
      backHref="/suppliers"
      backLabel="Back to suppliers"
      fields={[
        { key: "name", label: "Name" },
        { key: "contactPerson", label: "Contact person" },
        { key: "phone", label: "Phone" },
        { key: "email", label: "Email" },
        { key: "address", label: "Address" },
        { key: "paymentTerms", label: "Payment terms" },
        { key: "notes", label: "Notes" },
        { key: "isActive", label: "Active", format: (v) => (v ? "Yes" : "No") },
      ]}
    />
  );
}
