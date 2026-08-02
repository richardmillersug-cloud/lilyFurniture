"use client";

import Link from "next/link";
import { use } from "react";
import { ModuleDetailPage } from "@/components/modules/module-detail-page";
import { useAuth } from "@/components/providers/auth-provider";
import { btnSecondaryClass } from "@/components/ui/primitives";
import { COLLECTIONS } from "@/lib/firebase/collections";

export default function CategoryDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { can } = useAuth();

  return (
    <ModuleDetailPage
      params={params}
      collectionName={COLLECTIONS.categories}
      permission="categories:read"
      titleField="name"
      backHref="/workshop"
      backLabel="Back to Workshop"
      headerActions={
        can("categories:write") ? (
          <Link href={`/categories/${id}/edit`} className={btnSecondaryClass}>
            Edit
          </Link>
        ) : undefined
      }
      fields={[
        { key: "name", label: "Name" },
        { key: "slug", label: "Slug" },
        { key: "parentId", label: "Parent ID" },
        { key: "description", label: "Includes" },
        {
          key: "isActive",
          label: "Active",
          format: (v) => (v ? "Yes" : "No"),
        },
      ]}
    />
  );
}
