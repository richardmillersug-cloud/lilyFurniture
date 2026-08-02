"use client";

import { useState } from "react";
import { useFieldError } from "@/components/modules/create-form-page";
import { CategoryFields } from "@/components/ui/category-select";
import { EntitySelect } from "@/components/ui/entity-select";
import {
  Field,
  FormFull,
  FormGrid,
  FormSection,
  fieldInputClass,
} from "@/components/ui/primitives";
import {
  PRODUCT_IMAGE_LIMITS,
  formatBytes,
  resolveProductImageUrl,
  validateProductImageFile,
} from "@/lib/firebase/storage-upload";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { RAW_MATERIAL_UNITS } from "@/lib/categories/default-workshop-categories";
import { generateProductSku } from "@/lib/products/sku";
import { PRODUCT_KINDS, resolveProductKind } from "@/lib/validation/product";
import type { CategoryDoc, InventoryKind, ProductDoc } from "@/types/firestore";

export type ProductFormDefaults = Partial<
  Pick<
    ProductDoc,
    | "name"
    | "sku"
    | "categoryId"
    | "currency"
    | "description"
    | "sellingPriceMin"
    | "sellingPriceMax"
    | "unitPrice"
    | "costPrice"
    | "supplierId"
    | "unit"
    | "productKind"
    | "imageUrls"
    | "isActive"
  >
>;

function ProductImageField({
  existingUrl,
}: {
  existingUrl?: string;
}) {
  const [preview, setPreview] = useState<string | null>(existingUrl ?? null);
  const [dataUrl, setDataUrl] = useState(existingUrl ?? "");
  const [originalBytes, setOriginalBytes] = useState<number | null>(null);
  const [compressedBytes, setCompressedBytes] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onFileChange(file: File | null) {
    setError(null);
    if (!file) {
      setPreview(existingUrl ?? null);
      setDataUrl(existingUrl ?? "");
      setOriginalBytes(null);
      setCompressedBytes(null);
      return;
    }
    const validation = validateProductImageFile(file);
    if (!validation.ok) {
      setError(validation.error);
      return;
    }
    setBusy(true);
    setOriginalBytes(file.size);
    setCompressedBytes(null);
    try {
      const objectUrl = URL.createObjectURL(file);
      setPreview(objectUrl);
      const { url, bytes } = await resolveProductImageUrl(file);
      setDataUrl(url);
      setCompressedBytes(bytes);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to process image");
      setPreview(existingUrl ?? null);
      setDataUrl(existingUrl ?? "");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Field label="Product photo" error={error ?? undefined}>
      <div className="flex items-start gap-4">
        {preview ? (
          <img
            src={preview}
            alt="Product preview"
            className="h-20 w-20 shrink-0 rounded-lg border border-[var(--lf-border)] object-cover"
          />
        ) : (
          <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-lg border border-dashed border-[var(--lf-border)] text-xs text-[var(--lf-muted)]">
            No photo
          </div>
        )}
        <div className="flex-1 space-y-1.5">
          <input
            type="file"
            accept={PRODUCT_IMAGE_LIMITS.accept}
            onChange={(e) => onFileChange(e.target.files?.[0] ?? null)}
            className={fieldInputClass(error ?? undefined)}
          />
          {busy ? (
            <p className="text-xs text-[var(--lf-muted)]">Compressing photo…</p>
          ) : compressedBytes != null && originalBytes != null ? (
            <p className="text-xs text-emerald-700">
              ✓ Compressed {formatBytes(originalBytes)} → {formatBytes(compressedBytes)}
              {originalBytes > 0
                ? ` (${Math.round((1 - compressedBytes / originalBytes) * 100)}% smaller)`
                : ""}
            </p>
          ) : (
            <p className="text-xs text-[var(--lf-muted)]">
              {PRODUCT_IMAGE_LIMITS.allowedLabels}, up to{" "}
              {formatBytes(PRODUCT_IMAGE_LIMITS.maxBytes)}. Optional
              {existingUrl ? " — leave empty to keep current photo." : " — auto-compressed."}
            </p>
          )}
        </div>
      </div>
      <input type="hidden" name="imageDataUrl" value={dataUrl} readOnly />
    </Field>
  );
}

export function ProductFields({
  defaults,
  lockedKind,
}: {
  defaults?: ProductFormDefaults;
  /** When set (e.g. from Workshop/Stock), hides the kind picker. */
  lockedKind?: InventoryKind;
}) {
  const nameError = useFieldError("name");
  const skuError = useFieldError("sku");
  const categoryError = useFieldError("categoryId");
  const sellingPriceMinError = useFieldError("sellingPriceMin");
  const sellingPriceMaxError = useFieldError("sellingPriceMax");
  const costPriceError = useFieldError("costPrice");
  const currencyError = useFieldError("currency");
  const descriptionError = useFieldError("description");
  const unitError = useFieldError("unit");
  const supplierIdError = useFieldError("supplierId");

  const kind =
    lockedKind ??
    resolveProductKind(defaults) ??
    "finished_product";
  const isRaw = kind === "raw_material";

  const sellingMin =
    defaults?.sellingPriceMin ?? defaults?.unitPrice ?? (isRaw ? 0 : undefined);
  const sellingMax =
    defaults?.sellingPriceMax ??
    defaults?.sellingPriceMin ??
    defaults?.unitPrice ??
    (isRaw ? 0 : undefined);

  const [unit, setUnit] = useState(defaults?.unit ?? (isRaw ? "PCS" : ""));

  function onCategoryChange(cat: (CategoryDoc & { id: string }) | null) {
    if (!isRaw) return;
    if (cat?.defaultUnit) setUnit(cat.defaultUnit);
  }

  return (
    <>
      <input type="hidden" name="productKind" value={kind} readOnly />
      <FormSection
        title={isRaw ? "Workshop details" : "Stock details"}
        description={
          isRaw
            ? "Name, category, and identifiers for Workshop materials."
            : "Name, category, and catalog identifiers for Stock furniture."
        }
      >
        <FormGrid>
          {!lockedKind ? (
            <FormFull>
              <Field label="Catalog type" required>
                <select
                  name="productKindSelect"
                  defaultValue={kind}
                  className={fieldInputClass()}
                  onChange={(e) => {
                    const form = e.currentTarget.form;
                    const hidden = form?.elements.namedItem(
                      "productKind",
                    ) as HTMLInputElement | null;
                    if (hidden) hidden.value = e.target.value;
                  }}
                >
                  {PRODUCT_KINDS.map((k) => (
                    <option key={k.value} value={k.value}>
                      {k.label}
                    </option>
                  ))}
                </select>
              </Field>
            </FormFull>
          ) : null}
          <FormFull>
            <Field
              label={isRaw ? "Workshop item name" : "Stock item name"}
              required
              error={nameError}
            >
              <input
                name="name"
                required
                defaultValue={defaults?.name ?? ""}
                placeholder={
                  isRaw ? "e.g. Oak timber, foam sheets" : "e.g. GREEN 5×6 BED"
                }
                className={fieldInputClass(nameError)}
              />
            </Field>
          </FormFull>
          <Field
            label="SKU"
            hint={
              defaults?.sku
                ? "System generated — cannot be changed"
                : "Assigned automatically when you save"
            }
            error={skuError}
          >
            {defaults?.sku ? (
              <>
                <input type="hidden" name="sku" value={defaults.sku} readOnly />
                <input
                  value={defaults.sku}
                  readOnly
                  className={`${fieldInputClass(skuError)} cursor-default bg-[var(--lf-surface-muted,#f5f5f4)]`}
                />
              </>
            ) : (
              <input
                type="text"
                name="sku"
                value=""
                readOnly
                placeholder="Will be generated on save"
                className={`${fieldInputClass(skuError)} cursor-default bg-[var(--lf-surface-muted,#f5f5f4)]`}
              />
            )}
          </Field>
          <CategoryFields
            categoryError={categoryError}
            defaultCategoryId={defaults?.categoryId ?? ""}
            productKind={kind}
            onCategoryChange={onCategoryChange}
          />
          {isRaw ? (
            <Field
              label="Unit of measure"
              error={unitError}
              hint="Suggested from subcategory — change if needed"
            >
              <select
                name="unit"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className={fieldInputClass(unitError)}
              >
                {RAW_MATERIAL_UNITS.map((u) => (
                  <option key={u.value} value={u.value}>
                    {u.label}
                  </option>
                ))}
                {unit &&
                !RAW_MATERIAL_UNITS.some((u) => u.value === unit) ? (
                  <option value={unit}>{unit}</option>
                ) : null}
              </select>
            </Field>
          ) : (
            <Field label="Currency" required error={currencyError}>
              <input
                name="currency"
                defaultValue={defaults?.currency ?? "UGX"}
                className={fieldInputClass(currencyError)}
              />
            </Field>
          )}
          {isRaw ? (
            <Field
              label="Buying price"
              error={costPriceError}
              hint="Optional — default purchase cost (UGX)"
            >
              <input
                name="costPrice"
                type="number"
                min={0}
                step="1"
                defaultValue={
                  defaults?.costPrice != null && defaults.costPrice > 0
                    ? defaults.costPrice
                    : ""
                }
                placeholder="Optional"
                className={fieldInputClass(costPriceError)}
              />
            </Field>
          ) : null}
          {isRaw ? (
            <Field
              label="Supplier"
              error={supplierIdError}
              hint="Optional — preferred supplier for this material"
            >
              <EntitySelect
                name="supplierId"
                collectionName={COLLECTIONS.suppliers}
                permission="suppliers:read"
                placeholder="Select a supplier"
                allowEmpty
                emptyLabel="No supplier"
                error={supplierIdError}
                defaultValue={defaults?.supplierId ?? ""}
              />
            </Field>
          ) : null}
          {!isRaw && defaults ? (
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
        </FormGrid>
      </FormSection>

      <FormSection
        title="Photo"
        description={
          isRaw
            ? "Optional photo of the material packing or sample."
            : "A clear product photo helps sales and stock teams pick the right item."
        }
      >
        <FormFull>
          <ProductImageField existingUrl={defaults?.imageUrls?.[0]} />
        </FormFull>
      </FormSection>

      {!isRaw ? (
        <FormSection
          title="Pricing"
          description="Set a selling price range (e.g. 40,000 – 45,000) and optional cost price."
        >
          <FormGrid>
            <Field
              label="Selling price (from)"
              required
              error={sellingPriceMinError}
              hint="Lowest selling price"
            >
              <input
                name="sellingPriceMin"
                type="number"
                min={0}
                step="1"
                required
                defaultValue={sellingMin ?? ""}
                placeholder="40000"
                className={fieldInputClass(sellingPriceMinError)}
              />
            </Field>
            <Field
              label="Selling price (to)"
              required
              error={sellingPriceMaxError}
              hint="Highest selling price"
            >
              <input
                name="sellingPriceMax"
                type="number"
                min={0}
                step="1"
                required
                defaultValue={sellingMax ?? ""}
                placeholder="45000"
                className={fieldInputClass(sellingPriceMaxError)}
              />
            </Field>
            <Field label="Cost price" error={costPriceError}>
              <input
                name="costPrice"
                type="number"
                min={0}
                step="1"
                defaultValue={defaults?.costPrice ?? ""}
                placeholder="0"
                className={fieldInputClass(costPriceError)}
              />
            </Field>
          </FormGrid>
        </FormSection>
      ) : null}

      {!isRaw ? (
        <FormSection title="Description">
          <Field label="Description" error={descriptionError}>
            <textarea
              name="description"
              rows={4}
              defaultValue={defaults?.description ?? ""}
              placeholder="Materials, dimensions, finish…"
              className={fieldInputClass(descriptionError)}
            />
          </Field>
        </FormSection>
      ) : null}
    </>
  );
}

/** Shared builder for create/update product payloads from form data. */
export function buildProductFormData(
  form: FormData,
  options?: { includeStatus?: boolean; defaultKind?: InventoryKind },
): Record<string, unknown> {
  const imageDataUrl = String(form.get("imageDataUrl") ?? "");
  const categoryId = String(form.get("categoryId") ?? "");
  const productKind = (String(form.get("productKind") ?? "") ||
    options?.defaultKind ||
    "finished_product") as InventoryKind;
  const isRaw = productKind === "raw_material";
  const sellingPriceMin = isRaw
    ? 0
    : Number(form.get("sellingPriceMin") ?? 0);
  const sellingPriceMax = isRaw
    ? 0
    : Number(form.get("sellingPriceMax") ?? 0);
  const unit = String(form.get("unit") ?? "").trim();
  const existingSku = String(form.get("sku") ?? "").trim().toUpperCase();
  const data: Record<string, unknown> = {
    name: String(form.get("name") ?? ""),
    sku: existingSku || generateProductSku(productKind),
    description: isRaw ? "" : String(form.get("description") ?? ""),
    productKind,
    sellingPriceMin,
    sellingPriceMax,
    unitPrice: sellingPriceMin,
    costPrice: Number(form.get("costPrice") ?? 0) || 0,
    currency: isRaw
      ? "UGX"
      : String(form.get("currency") ?? "UGX"),
    imageUrls: imageDataUrl ? [imageDataUrl] : [],
  };
  if (unit) data.unit = unit;
  if (categoryId) {
    data.categoryId = categoryId;
  }
  if (isRaw) {
    data.supplierId = String(form.get("supplierId") ?? "").trim();
  }
  if (options?.includeStatus) {
    data.isActive = isRaw
      ? true
      : String(form.get("isActive") ?? "true") === "true";
  } else {
    data.isActive = true;
  }
  return data;
}
