"use client";

import { ModuleDetailPage } from "@/components/modules/module-detail-page";
import { COLLECTIONS } from "@/lib/firebase/collections";

export default function RoleDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <ModuleDetailPage
      params={params}
      collectionName={COLLECTIONS.roles}
      permission="roles:read"
      titleField="name"
      backHref="/roles"
      backLabel="Back to roles"
      fields={[
        { key: "key", label: "Key" },
        { key: "name", label: "Name" },
        { key: "description", label: "Description" },
        {
          key: "permissions",
          label: "Permissions",
          format: (v) =>
            Array.isArray(v) ? (
              <ul className="space-y-1 text-left font-mono text-xs">
                {v.map((p) => (
                  <li key={String(p)}>{String(p)}</li>
                ))}
              </ul>
            ) : (
              "—"
            ),
        },
        {
          key: "isSystem",
          label: "System role",
          format: (v) => (v ? "Yes" : "No"),
        },
      ]}
    />
  );
}
