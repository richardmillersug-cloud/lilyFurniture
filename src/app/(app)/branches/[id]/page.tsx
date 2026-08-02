"use client";

import { ModuleDetailPage } from "@/components/modules/module-detail-page";
import { COLLECTIONS } from "@/lib/firebase/collections";

export default function BranchDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <ModuleDetailPage
      params={params}
      collectionName={COLLECTIONS.branches}
      permission="branches:read"
      titleField="name"
      backHref="/branches"
      backLabel="Back to branches"
      fields={[
        { key: "code", label: "Code" },
        { key: "name", label: "Name" },
        { key: "address", label: "Address" },
        { key: "phone", label: "Phone" },
        {
          key: "isActive",
          label: "Active",
          format: (v) => (v ? "Yes" : "No"),
        },
      ]}
    />
  );
}
