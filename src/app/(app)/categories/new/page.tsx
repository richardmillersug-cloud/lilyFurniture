"use client";

import { CreateFormPage } from "@/components/modules/create-form-page";
import {
  CategoryFields,
  buildCategoryFormData,
} from "@/components/categories/category-fields";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { categorySchema } from "@/lib/validation/category";

export default function NewCategoryPage() {
  return (
    <CreateFormPage
      title="Add category"
      description="Create a product category."
      permission="categories:write"
      collectionName={COLLECTIONS.categories}
      successHref="/workshop"
      cancelHref="/workshop"
      backLabel="Back to Workshop"
      schema={categorySchema}
      submitLabel="Add category"
      buildData={(form) => buildCategoryFormData(form)}
    >
      <CategoryFields />
    </CreateFormPage>
  );
}
