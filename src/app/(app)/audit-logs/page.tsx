"use client";

import { ModuleListPage } from "@/components/modules/module-list-page";
import { COLLECTIONS } from "@/lib/firebase/collections";
import type { AuditLogDoc } from "@/types/firestore";

export default function AuditLogsPage() {
  return (
    <ModuleListPage<AuditLogDoc>
      title="Audit logs"
      description="Append-only security and change history. Super Admin and permitted roles only."
      collectionName={COLLECTIONS.audit_logs}
      permission="audit_logs:read"
      columns={[
        { key: "action", header: "Action", cell: (r) => r.action },
        {
          key: "entity",
          header: "Entity",
          cell: (r) => `${r.entityType}/${r.entityId}`,
        },
        { key: "by", header: "By", cell: (r) => r.createdBy },
      ]}
    />
  );
}
