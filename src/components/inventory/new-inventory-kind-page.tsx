"use client";

import { useMemo, useState } from "react";
import { CreateFormPage, useFieldError } from "@/components/modules/create-form-page";
import { CategoryFields } from "@/components/ui/category-select";
import { EntitySelect } from "@/components/ui/entity-select";
import {
  Field,
  FormGrid,
  FormSection,
  fieldInputClass,
} from "@/components/ui/primitives";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { useCollection } from "@/hooks/use-collection";
import { useAuth } from "@/components/providers/auth-provider";
import {
  finishedProductInventorySchema,
  rawMaterialInventorySchema,
} from "@/lib/validation/inventory";
import { resolveProductKind } from "@/lib/validation/product";
import type { CategoryDoc, InventoryKind } from "@/types/firestore";

function QuantityFields() {
  const quantityOnHandError = useFieldError("quantityOnHand");
  const quantityReservedError = useFieldError("quantityReserved");
  const reorderLevelError = useFieldError("reorderLevel");

  return (
    <FormSection title="Quantities" description="On-hand, reserved, and reorder thresholds.">
      <FormGrid cols={3}>
        <Field label="Quantity on hand" required error={quantityOnHandError}>
          <input
            name="quantityOnHand"
            type="number"
            min={0}
            required
            className={fieldInputClass(quantityOnHandError)}
          />
        </Field>
        <Field label="Quantity reserved" error={quantityReservedError}>
          <input
            name="quantityReserved"
            type="number"
            min={0}
            defaultValue={0}
            className={fieldInputClass(quantityReservedError)}
          />
        </Field>
        <Field label="Reorder level" error={reorderLevelError}>
          <input
            name="reorderLevel"
            type="number"
            min={0}
            defaultValue={5}
            className={fieldInputClass(reorderLevelError)}
          />
        </Field>
      </FormGrid>
    </FormSection>
  );
}

function BranchField() {
  const branchIdError = useFieldError("branchId");
  return (
    <Field label="Branch" required error={branchIdError}>
      <EntitySelect
        name="branchId"
        collectionName={COLLECTIONS.branches}
        permission="branches:read"
        placeholder="Select a branch"
        required
        error={branchIdError}
      />
    </Field>
  );
}

function CatalogProductFields({ kind }: { kind: InventoryKind }) {
  const productIdError = useFieldError("productId");
  const isRaw = kind === "raw_material";
  const navLabel = isRaw ? "Workshop" : "Stock";
  const { can } = useAuth();
  const { docs: categories } = useCollection<CategoryDoc>(COLLECTIONS.categories, {
    enabled: can("categories:read") || can("products:read"),
    limit: 500,
  });

  const [categoryId, setCategoryId] = useState("");
  const [productId, setProductId] = useState("");

  const allowedCategoryIds = useMemo(() => {
    if (!categoryId) return null;
    const ids = new Set<string>([categoryId]);
    for (const c of categories) {
      if (c.parentId === categoryId) ids.add(c.id);
    }
    return ids;
  }, [categoryId, categories]);

  return (
    <>
      <input type="hidden" name="kind" value={kind} readOnly />
      <FormSection
        title={navLabel}
        description={`Choose a category, then pick a catalog item to stock under ${navLabel}.`}
      >
        <FormGrid>
          <CategoryFields
            productKind={kind}
            onCategoryChange={(cat) => {
              const nextId = cat?.id ?? "";
              setCategoryId(nextId);
              setProductId("");
            }}
          />
          <Field
            label={`${navLabel} item`}
            required
            error={productIdError}
            hint={
              !categoryId
                ? "Select a category first"
                : undefined
            }
          >
            <EntitySelect
              key={categoryId || "no-category"}
              name="productId"
              collectionName={COLLECTIONS.products}
              permission="products:read"
              secondaryField="sku"
              placeholder={
                !categoryId
                  ? "Select a category first"
                  : `Select a ${navLabel} item`
              }
              required={Boolean(categoryId)}
              error={productIdError}
              value={productId}
              onChange={setProductId}
              filterDoc={(doc) => {
                if (!allowedCategoryIds) return false;
                if (
                  resolveProductKind({
                    productKind: doc.productKind as InventoryKind | undefined,
                  }) !== kind
                ) {
                  return false;
                }
                const productCategoryId = String(doc.categoryId ?? "");
                return allowedCategoryIds.has(productCategoryId);
              }}
            />
          </Field>
          <BranchField />
        </FormGrid>
      </FormSection>
      <QuantityFields />
    </>
  );
}

export function NewInventoryKindPage({ kind }: { kind: InventoryKind }) {
  const isRaw = kind === "raw_material";
  const navLabel = isRaw ? "Workshop" : "Stock";
  const listHref = isRaw ? "/workshop" : "/inventory/finished-goods";
  const productsHref = isRaw
    ? "/products/new?kind=raw_material"
    : "/products/new?kind=finished_product";

  return (
    <CreateFormPage
      title={
        isRaw
          ? "Stock management"
          : "Add finished good to Stock"
      }
      description={
        isRaw
          ? "Select a Workshop category and catalog item, then set branch quantities."
          : "Select a Stock category and catalog item, then set branch quantities."
      }
      permission="inventory:write"
      collectionName={COLLECTIONS.inventory}
      successHref={listHref}
      cancelHref={listHref}
      backLabel={`Back to ${navLabel}`}
      schema={isRaw ? rawMaterialInventorySchema : finishedProductInventorySchema}
      submitLabel={
        isRaw ? "Save stock" : "Add finished good to Stock"
      }
      buildData={(form) => ({
        kind,
        productId: String(form.get("productId") ?? ""),
        branchId: String(form.get("branchId") ?? ""),
        quantityOnHand: Number(form.get("quantityOnHand") ?? 0),
        quantityReserved: Number(form.get("quantityReserved") ?? 0),
        reorderLevel: Number(form.get("reorderLevel") ?? 0),
      })}
    >
      <p className="mb-4 text-sm text-[var(--lf-muted)]">
        Need a new item?{" "}
        <a
          href={productsHref}
          className="font-medium text-[var(--lf-accent)] hover:underline"
        >
          {isRaw
            ? "Add raw material to Workshop catalog"
            : "Add finished good to Stock catalog"}
        </a>
      </p>
      <CatalogProductFields kind={kind} />
    </CreateFormPage>
  );
}
