"use client";

import { ModuleListPage } from "@/components/modules/module-list-page";
import { COLLECTIONS } from "@/lib/firebase/collections";
import type { RoleDoc } from "@/types/firestore";

export default function RolesPage() {
  return (
    <ModuleListPage<RoleDoc>
      title="Roles"
      description="System roles and their permission bundles. Super Admins manage this catalog."
      collectionName={COLLECTIONS.roles}
      permission="roles:read"
      detailHref={(id) => `/roles/${id}`}
      orderByField="name"
      columns={[
        { key: "name", header: "Role", cell: (r) => r.name },
        { key: "key", header: "Key", cell: (r) => r.key },
        {
          key: "perms",
          header: "Permissions",
          cell: (r) => `${(r.permissions ?? []).length} granted`,
        },
        {
          key: "system",
          header: "Type",
          cell: (r) => (r.isSystem ? "System" : "Custom"),
        },
      ]}
    />
  );
}
