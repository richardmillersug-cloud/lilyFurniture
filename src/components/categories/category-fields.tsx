"use client";

import { useFieldError } from "@/components/modules/create-form-page";
import { EntitySelect } from "@/components/ui/entity-select";
import {
  Field,
  FormFull,
  FormGrid,
  FormSection,
  fieldInputClass,
} from "@/components/ui/primitives";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { RAW_MATERIAL_UNITS } from "@/lib/categories/default-workshop-categories";
import type { CategoryDoc } from "@/types/firestore";

export type CategoryFormDefaults = Partial<
  Pick<
    CategoryDoc,
    | "name"
    | "slug"
    | "parentId"
    | "description"
    | "isActive"
    | "productKind"
    | "defaultUnit"
  >
> & { id?: string };

export function CategoryFields({
  defaults,
  /** Exclude this category from parent options (edit self / avoid cycles). */
  excludeId,
}: {
  defaults?: CategoryFormDefaults;
  excludeId?: string;
}) {
  const nameError = useFieldError("name");
  const slugError = useFieldError("slug");
  const descriptionError = useFieldError("description");

  return (
    <FormSection
      title="Category"
      description="Organize products in the catalog. Leave parent blank for a top-level category."
    >
      <FormGrid>
        <Field label="Name" required error={nameError}>
          <input
            name="name"
            required
            defaultValue={defaults?.name ?? ""}
            placeholder="e.g. Sofa Sets"
            className={fieldInputClass(nameError)}
          />
        </Field>
        <Field
          label="Slug"
          hint="Leave blank to auto-generate from the name"
          error={slugError}
        >
          <input
            name="slug"
            defaultValue={defaults?.slug ?? ""}
            placeholder="sofa-sets"
            className={fieldInputClass(slugError)}
          />
        </Field>
        <Field
          label="Catalog"
          hint="Stock for finished furniture; Workshop for materials"
        >
          <select
            name="productKind"
            defaultValue={defaults?.productKind ?? "finished_product"}
            className={fieldInputClass()}
          >
            <option value="finished_product">Stock</option>
            <option value="raw_material">Workshop</option>
            <option value="">Shared (both)</option>
          </select>
        </Field>
        <Field
          label="Default unit (UOM)"
          hint="Recommended for raw-material subcategories"
        >
          <select
            name="defaultUnit"
            defaultValue={defaults?.defaultUnit ?? ""}
            className={fieldInputClass()}
          >
            <option value="">None</option>
            {RAW_MATERIAL_UNITS.map((u) => (
              <option key={u.value} value={u.value}>
                {u.label}
              </option>
            ))}
          </select>
        </Field>
        <Field
          label="Parent category"
          hint="Groups this under a top-level category, e.g. Living Room"
        >
          <EntitySelect
            name="parentId"
            collectionName={COLLECTIONS.categories}
            permission="categories:read"
            placeholder="Top-level category (none)"
            allowEmpty
            emptyLabel="Top-level category (none)"
            defaultValue={defaults?.parentId ?? ""}
            excludeIds={excludeId ? [excludeId] : undefined}
          />
        </Field>
        {defaults ? (
          <Field label="Status">
            <select
              name="isActive"
              defaultValue={defaults.isActive === false ? "false" : "true"}
              className={fieldInputClass()}
            >
              <option value="true">Active</option>
              <option value="false">Inactive</option>
            </select>
          </Field>
        ) : null}
        <FormFull>
          <Field
            label="Description"
            hint="Example product types covered by this category"
            error={descriptionError}
          >
            <textarea
              name="description"
              rows={2}
              defaultValue={defaults?.description ?? ""}
              placeholder="e.g. Sofa sets and sectionals"
              className={fieldInputClass(descriptionError)}
            />
          </Field>
        </FormFull>
      </FormGrid>
    </FormSection>
  );
}

export function buildCategoryFormData(
  form: FormData,
  options?: { includeStatus?: boolean; excludeParentId?: string },
): Record<string, unknown> {
  const name = String(form.get("name") ?? "");
  const slug =
    String(form.get("slug") ?? "").trim() ||
    name.toLowerCase().replace(/\s+/g, "-");
  let parentId = String(form.get("parentId") ?? "") || null;
  if (parentId && options?.excludeParentId && parentId === options.excludeParentId) {
    parentId = null;
  }
  const description = String(form.get("description") ?? "").trim();
  const productKindRaw = String(form.get("productKind") ?? "").trim();
  const productKind =
    productKindRaw === "finished_product" || productKindRaw === "raw_material"
      ? productKindRaw
      : null;
  const defaultUnit = String(form.get("defaultUnit") ?? "").trim();
  const data: Record<string, unknown> = {
    name,
    slug,
    parentId,
    productKind,
    defaultUnit: defaultUnit || null,
    ...(description ? { description } : { description: "" }),
  };
  if (options?.includeStatus) {
    data.isActive = String(form.get("isActive") ?? "true") === "true";
  } else {
    data.isActive = true;
  }
  return data;
}
