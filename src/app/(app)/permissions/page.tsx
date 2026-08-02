"use client";

import { ModuleListPage } from "@/components/modules/module-list-page";
import { COLLECTIONS } from "@/lib/firebase/collections";
import type { PermissionDoc } from "@/types/firestore";

export default function PermissionsPage() {
  return (
    <ModuleListPage<PermissionDoc>
      title="Permissions"
      description="Fine-grained capability catalog enforced in Firestore rules and the app."
      collectionName={COLLECTIONS.permissions}
      permission="permissions:read"
      orderByField="key"
      columns={[
        { key: "key", header: "Permission", cell: (r) => r.key },
        { key: "module", header: "Module", cell: (r) => r.module },
        { key: "name", header: "Name", cell: (r) => r.name },
      ]}
    />
  );
}
