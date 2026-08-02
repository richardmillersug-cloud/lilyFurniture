"use client";

import { ModuleListPage } from "@/components/modules/module-list-page";
import { SeedNateteBranchButton } from "@/components/branches/seed-natete-branch-button";
import { StatusBadge } from "@/components/ui/primitives";
import { COLLECTIONS } from "@/lib/firebase/collections";
import type { BranchDoc } from "@/types/firestore";

export default function BranchesPage() {
  return (
    <ModuleListPage<BranchDoc>
      title="Branches"
      description="Showrooms, warehouses, and outlets."
      collectionName={COLLECTIONS.branches}
      permission="branches:read"
      writePermission="branches:write"
      createHref="/branches/new"
      createLabel="Add branch"
      headerActions={<SeedNateteBranchButton />}
      detailHref={(id) => `/branches/${id}`}
      orderByField="name"
      columns={[
        { key: "name", header: "Branch", cell: (r) => r.name },
        { key: "code", header: "Code", cell: (r) => r.code },
        { key: "phone", header: "Phone", cell: (r) => r.phone || "—" },
        {
          key: "status",
          header: "Status",
          cell: (r) => (
            <StatusBadge status={r.isActive ? "active" : "inactive"} />
          ),
        },
      ]}
    />
  );
}
