"use client";

import { ModuleDetailPage } from "@/components/modules/module-detail-page";
import { COLLECTIONS } from "@/lib/firebase/collections";

export default function CustomerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <ModuleDetailPage
      params={params}
      collectionName={COLLECTIONS.customers}
      permission="customers:read"
      titleField="name"
      backHref="/customers"
      backLabel="Back to customers"
      fields={[
        { key: "name", label: "Name" },
        { key: "phone", label: "Phone" },
        { key: "email", label: "Email" },
        { key: "address", label: "Address" },
        { key: "notes", label: "Notes" },
      ]}
    />
  );
}
