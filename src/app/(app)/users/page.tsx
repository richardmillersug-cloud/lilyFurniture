"use client";

import Link from "next/link";
import { ModuleListPage } from "@/components/modules/module-list-page";
import { AssignRolesButton } from "@/components/users/assign-roles-button";
import { StatusBadge } from "@/components/ui/primitives";
import { COLLECTIONS } from "@/lib/firebase/collections";
import type { UserDoc } from "@/types/firestore";

const compactLink =
  "inline-flex items-center rounded-lg border border-[var(--lf-border)] bg-[var(--lf-cream)] px-2.5 py-1.5 text-xs font-semibold text-[var(--lf-ink-secondary)] transition hover:border-[var(--lf-border-strong)]";

export default function UsersPage() {
  return (
    <ModuleListPage<UserDoc>
      title="Users"
      description="Staff accounts and access. Use Assign roles to give a user one or more roles."
      collectionName={COLLECTIONS.users}
      permission="users:read"
      writePermission="users:write"
      createHref="/users/new"
      createLabel="Create user"
      detailHref={(id) => `/users/${id}`}
      searchPlaceholder="Search name, email, or role…"
      getSearchText={(r) =>
        [r.displayName, r.email, ...(r.roles ?? [])].filter(Boolean).join(" ")
      }
      columns={[
        {
          key: "name",
          header: "Name",
          cell: (r) => r.displayName || r.email,
          exportValue: (r) => r.displayName || r.email,
        },
        {
          key: "email",
          header: "Email",
          cell: (r) => r.email,
        },
        {
          key: "roles",
          header: "Roles",
          cell: (r) =>
            (r.roles ?? []).map((x) => x.replace(/_/g, " ")).join(", ") || "—",
          exportValue: (r) =>
            (r.roles ?? []).map((x) => x.replace(/_/g, " ")).join(", "),
        },
        {
          key: "status",
          header: "Status",
          cell: (r) => <StatusBadge status={r.status || "active"} />,
          exportValue: (r) => r.status || "active",
        },
        {
          key: "actions",
          header: "Actions",
          className: "min-w-[200px]",
          cell: (r) => (
            <div className="flex flex-wrap items-center gap-1.5">
              <Link href={`/users/${r.id}`} className={compactLink}>
                View
              </Link>
              <AssignRolesButton user={r} />
            </div>
          ),
        },
      ]}
    />
  );
}
