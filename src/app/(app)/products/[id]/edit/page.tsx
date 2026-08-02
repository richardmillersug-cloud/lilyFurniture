"use client";

import { use } from "react";
import { EditFormPage } from "@/components/modules/edit-form-page";
import {
  ProductFields,
  buildProductFormData,
} from "@/components/products/product-fields";
import { RequirePermission } from "@/components/auth/require-auth";
import { useDocument } from "@/hooks/use-document";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { productSchema } from "@/lib/validation/product";
import type { ProductDoc } from "@/types/firestore";

export default function EditProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { data, loading, error } = useDocument<ProductDoc>(
    COLLECTIONS.products,
    id,
  );

  if (loading) {
    return (
      <RequirePermission permission="products:write">
        <p className="text-[var(--lf-muted)]">Loading…</p>
      </RequirePermission>
    );
  }

  if (error || !data) {
    return (
      <RequirePermission permission="products:write">
        <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {error || "Product not found."}
        </p>
      </RequirePermission>
    );
  }

  const kindLabel =
    data.productKind === "raw_material" ? "Workshop" : "Stock";
  const listHref =
    data.productKind === "raw_material"
      ? "/workshop"
      : "/inventory/finished-goods";

  return (
    <EditFormPage
      title={`Edit ${kindLabel} item`}
      description={`Update catalog details for ${data.name}.`}
      permission="products:write"
      collectionName={COLLECTIONS.products}
      documentId={id}
      successHref={listHref}
      cancelHref={listHref}
      backLabel={`Back to ${kindLabel}`}
      schema={productSchema}
      submitLabel="Save changes"
      buildData={(form) => buildProductFormData(form, { includeStatus: true })}
    >
      <ProductFields
        defaults={data}
        lockedKind={
          data.productKind === "raw_material" ||
          data.productKind === "finished_product"
            ? data.productKind
            : "finished_product"
        }
      />
    </EditFormPage>
  );
}
