"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { CreateFormPage } from "@/components/modules/create-form-page";
import {
  ProductFields,
  buildProductFormData,
} from "@/components/products/product-fields";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { productSchema } from "@/lib/validation/product";
import type { InventoryKind } from "@/types/firestore";

function NewProductForm() {
  const searchParams = useSearchParams();
  const kindParam = searchParams.get("kind");
  const lockedKind: InventoryKind | undefined =
    kindParam === "raw_material" || kindParam === "finished_product"
      ? kindParam
      : undefined;
  const isRaw = lockedKind === "raw_material";
  const navLabel = isRaw ? "Workshop" : "Stock";
  const listHref = isRaw ? "/workshop" : "/inventory/finished-goods";

  return (
    <CreateFormPage
      title={isRaw ? "Add raw material to Workshop" : "Add finished good to Stock"}
      description={
        isRaw
          ? "Add a raw material to the Workshop catalog."
          : "Add a finished good to the Stock catalog."
      }
      permission="products:write"
      collectionName={COLLECTIONS.products}
      successHref={isRaw ? "/workshop" : (id) => `/products/${id}`}
      cancelHref={listHref}
      backLabel={`Back to ${navLabel}`}
      schema={productSchema}
      submitLabel={
        isRaw ? "Add raw material to Workshop" : "Add finished good to Stock"
      }
      buildData={(form) =>
        buildProductFormData(form, {
          defaultKind: lockedKind ?? "finished_product",
        })
      }
    >
      <ProductFields
        lockedKind={lockedKind}
        defaults={lockedKind ? { productKind: lockedKind } : undefined}
      />
    </CreateFormPage>
  );
}

export default function NewProductPage() {
  return (
    <Suspense fallback={<p className="text-[var(--lf-muted)]">Loading…</p>}>
      <NewProductForm />
    </Suspense>
  );
}
