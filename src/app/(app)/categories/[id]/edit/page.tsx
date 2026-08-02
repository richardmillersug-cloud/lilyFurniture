"use client";

import { use } from "react";
import { EditFormPage } from "@/components/modules/edit-form-page";
import {
  CategoryFields,
  buildCategoryFormData,
} from "@/components/categories/category-fields";
import { RequirePermission } from "@/components/auth/require-auth";
import { useDocument } from "@/hooks/use-document";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { categorySchema } from "@/lib/validation/category";
import type { CategoryDoc } from "@/types/firestore";

export default function EditCategoryPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { data, loading, error } = useDocument<CategoryDoc>(
    COLLECTIONS.categories,
    id,
  );

  if (loading) {
    return (
      <RequirePermission permission="categories:write">
        <p className="text-[var(--lf-muted)]">Loading…</p>
      </RequirePermission>
    );
  }

  if (error || !data) {
    return (
      <RequirePermission permission="categories:write">
        <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {error || "Category not found."}
        </p>
      </RequirePermission>
    );
  }

  return (
    <EditFormPage
      title="Edit category"
      description={`Update details for ${data.name}.`}
      permission="categories:write"
      collectionName={COLLECTIONS.categories}
      documentId={id}
      successHref="/workshop"
      cancelHref="/workshop"
      backLabel="Back to Workshop"
      schema={categorySchema}
      submitLabel="Save changes"
      buildData={(form) =>
        buildCategoryFormData(form, {
          includeStatus: true,
          excludeParentId: id,
        })
      }
    >
      <CategoryFields defaults={data} excludeId={id} />
    </EditFormPage>
  );
}
