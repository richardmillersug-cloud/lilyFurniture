"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { RequirePermission } from "@/components/auth/require-auth";
import { useAuth } from "@/components/providers/auth-provider";
import { EntitySelect } from "@/components/ui/entity-select";
import { primaryBranchId } from "@/lib/auth/user-branch";
import {
  Alert,
  Field,
  FormActions,
  FormFull,
  FormGrid,
  FormSection,
  PageHeader,
  fieldInputClass,
  bareFormShellClass,
} from "@/components/ui/primitives";
import { useCollection } from "@/hooks/use-collection";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { createDocument } from "@/lib/firebase/writes";
import {
  ORDER_IMAGE_LIMITS,
  formatBytes,
  validateOrderImageFile,
} from "@/lib/firebase/storage-upload";
import { compressOrderImage } from "@/lib/media/compress-image";
import { fileToDataUrl } from "@/lib/media/file-data-url";
import { generateOrderNumber } from "@/lib/orders/order-number";
import {
  isFinishedCatalogProduct,
} from "@/lib/validation/product";
import type {
  LineItem,
  OrderChannel,
  ProductDoc,
} from "@/types/firestore";

type DraftItem = {
  key: string;
  productId: string;
  name: string;
  details: string;
  quantity: number;
  unitPrice: number;
  imageFile: File | null;
  /** Ready-to-save image URL (data URL) — set during compress so create is instant */
  imageUrl: string | null;
  imagePreview: string | null;
  imageCompressing?: boolean;
};

function newDraftItem(): DraftItem {
  return {
    key: crypto.randomUUID(),
    productId: "",
    name: "",
    details: "",
    quantity: 1,
    unitPrice: 0,
    imageFile: null,
    imageUrl: null,
    imagePreview: null,
  };
}

function itemName(item: DraftItem): string {
  return (item.name ?? "").trim();
}

function itemDetails(item: DraftItem): string {
  return (item.details ?? "").trim();
}

function ChannelToggle({
  channel,
  onChange,
}: {
  channel: OrderChannel;
  onChange: (channel: OrderChannel) => void;
}) {
  const options: { key: OrderChannel; label: string; hint: string }[] = [
    {
      key: "ground",
      label: "Ground order",
      hint: "In-person / showroom order",
    },
    {
      key: "online",
      label: "Online order",
      hint: "Remote order — add item photos",
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
      {options.map((opt) => {
        const active = channel === opt.key;
        return (
          <button
            key={opt.key}
            type="button"
            onClick={() => onChange(opt.key)}
            aria-pressed={active}
            className={`flex items-center gap-3 rounded-xl border p-3.5 text-left transition-all duration-200 ${
              active
                ? "btn-gradient-warm border-transparent text-white shadow-[var(--shadow-medium)]"
                : "border-[var(--lf-border)] bg-[var(--lf-cream)] hover:border-[var(--lf-accent-dark)] hover:shadow-[var(--shadow-soft)]"
            }`}
          >
            <span
              className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition-colors ${
                active
                  ? "border-white bg-white/20"
                  : "border-[var(--lf-border-strong)] bg-white"
              }`}
            >
              {active ? (
                <svg
                  className="h-3 w-3 text-white"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={3}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M4.5 12.75l6 6 9-13.5"
                  />
                </svg>
              ) : null}
            </span>
            <span className="min-w-0 flex-1">
              <span
                className={`block text-sm font-semibold ${
                  active ? "text-white" : "text-[var(--lf-ink)]"
                }`}
              >
                {opt.label}
              </span>
              <span
                className={`block text-xs ${
                  active ? "text-white/85" : "text-[var(--lf-muted)]"
                }`}
              >
                {opt.hint}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

export default function NewOrderPage() {
  const router = useRouter();
  const { profile } = useAuth();
  const branchId = primaryBranchId(profile);
  const { docs: products } = useCollection<ProductDoc>(COLLECTIONS.products, {
    orderByField: "name",
    orderDirection: "asc",
  });
  const sellableProducts = useMemo(
    () => products.filter((p) => isFinishedCatalogProduct(p)),
    [products],
  );

  const [channel, setChannel] = useState<OrderChannel>("ground");
  const [isWalkIn, setIsWalkIn] = useState(false);
  const [customerId, setCustomerId] = useState("");
  const [walkInName, setWalkInName] = useState("");
  const [walkInPhone, setWalkInPhone] = useState("");
  const [walkInEmail, setWalkInEmail] = useState("");
  const [walkInAddress, setWalkInAddress] = useState("");
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<DraftItem[]>([newDraftItem()]);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const grandTotal = useMemo(
    () =>
      items.reduce(
        (sum, item) => sum + Number(item.quantity || 0) * Number(item.unitPrice || 0),
        0,
      ),
    [items],
  );

  function updateItem(key: string, patch: Partial<DraftItem>) {
    setItems((prev) =>
      prev.map((item) => (item.key === key ? { ...item, ...patch } : item)),
    );
  }

  function onProductChange(key: string, productId: string) {
    const product = sellableProducts.find((p) => p.id === productId);
    updateItem(key, {
      productId,
      name: product?.name || "",
      unitPrice: product?.unitPrice ?? 0,
      details: product?.description || "",
    });
  }

  function onItemNameChange(key: string, name: string) {
    // Typing freely marks the line as a custom / workshop piece.
    updateItem(key, { name, productId: "" });
  }

  async function onImageChange(key: string, file: File | null) {
    if (!file) {
      setItems((prev) =>
        prev.map((item) => {
          if (item.key !== key) return item;
          if (item.imagePreview) URL.revokeObjectURL(item.imagePreview);
          return {
            ...item,
            imageFile: null,
            imageUrl: null,
            imagePreview: null,
            imageCompressing: false,
          };
        }),
      );
      return;
    }

    const result = validateOrderImageFile(file);
    if (!result.ok) {
      setError(result.error);
      return;
    }

    setError(null);
    setItems((prev) =>
      prev.map((item) =>
        item.key === key ? { ...item, imageCompressing: true } : item,
      ),
    );

    try {
      const compressed = await compressOrderImage(file);
      const dataUrl = await fileToDataUrl(compressed);
      setItems((prev) =>
        prev.map((item) => {
          if (item.key !== key) return item;
          if (item.imagePreview) URL.revokeObjectURL(item.imagePreview);
          return {
            ...item,
            imageFile: compressed,
            imageUrl: dataUrl,
            imagePreview: dataUrl,
            imageCompressing: false,
          };
        }),
      );
    } catch (err) {
      setItems((prev) =>
        prev.map((item) =>
          item.key === key ? { ...item, imageCompressing: false } : item,
        ),
      );
      setError(err instanceof Error ? err.message : "Could not compress image");
    }
  }

  function addItem() {
    setItems((prev) => [...prev, newDraftItem()]);
  }

  function removeItem(key: string) {
    setItems((prev) => {
      if (prev.length <= 1) return prev;
      const target = prev.find((i) => i.key === key);
      if (target?.imagePreview) URL.revokeObjectURL(target.imagePreview);
      return prev.filter((i) => i.key !== key);
    });
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    if (isWalkIn) {
      if (walkInName.trim().length < 2) {
        setError("Enter the walk-in customer name.");
        return;
      }
    } else if (!customerId) {
      setError("Select a customer, or switch on Walk-in customer.");
      return;
    }

    const validItems = items.filter(
      (item) => itemName(item) && item.quantity > 0 && item.unitPrice >= 0,
    );
    if (!validItems.length) {
      setError("Add at least one item — type the item name even if it is not in the catalog.");
      return;
    }

    if (channel === "online") {
      const missingPhoto = validItems.some(
        (item) => !item.imageUrl && !item.imageFile,
      );
      if (missingPhoto) {
        setError("Online orders need a photo for each item.");
        return;
      }
      if (validItems.some((item) => item.imageCompressing)) {
        setError("Wait for photos to finish compressing, then create the order.");
        return;
      }
    }

    if (!branchId) {
      setError(
        "Your account has no branch assigned. Ask an admin to assign a branch, then try again.",
      );
      return;
    }

    setSubmitting(true);
    try {
      const orderId = crypto.randomUUID();
      let resolvedCustomerId = customerId;
      const snapshot = isWalkIn
        ? {
            name: walkInName.trim(),
            ...(walkInPhone.trim() ? { phone: walkInPhone.trim() } : {}),
            ...(walkInEmail.trim() ? { email: walkInEmail.trim() } : {}),
            ...(walkInAddress.trim() ? { address: walkInAddress.trim() } : {}),
          }
        : undefined;

      if (isWalkIn) {
        resolvedCustomerId = await createDocument(COLLECTIONS.customers, {
          name: snapshot!.name,
          phone: snapshot?.phone ?? "",
          email: snapshot?.email ?? "",
          address: snapshot?.address ?? "",
          notes: "Walk-in customer (created from Orders)",
          isWalkIn: true,
        });
      }

      // Images are already compressed + converted on pick — no network upload wait.
      const lineItems: LineItem[] = validItems.map((item) => {
        const quantity = Number(item.quantity);
        const unitPrice = Number(item.unitPrice);
        const name = itemName(item);
        const details = itemDetails(item);
        const imageUrls = item.imageUrl ? [item.imageUrl] : [];
        return {
          productId: item.productId || "custom",
          description: details ? `${name} — ${details}` : name,
          quantity,
          unitPrice,
          lineTotal: quantity * unitPrice,
          ...(imageUrls.length ? { imageUrls } : {}),
        };
      });

      const subtotal = lineItems.reduce((s, i) => s + i.lineTotal, 0);

      await createDocument(
        COLLECTIONS.sales_orders,
        {
          number: generateOrderNumber(channel),
          customerId: resolvedCustomerId,
          branchId,
          status: "pending",
          invoiceStatus: "pending",
          deliveryStatus: "pending",
          priority: "normal",
          items: lineItems,
          subtotal,
          taxTotal: 0,
          discountTotal: 0,
          grandTotal: subtotal,
          amountPaid: 0,
          notes: notes.trim(),
          orderChannel: channel,
          isWalkIn,
          ...(snapshot ? { customerSnapshot: snapshot } : {}),
        },
        orderId,
      );

      router.replace(`/orders/${orderId}`);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Failed to create order";
      setError(
        /permission|insufficient|Missing or insufficient/i.test(message)
          ? "Could not save the order (permission denied). Sign in again as Cashier or Super Admin and retry."
          : message,
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <RequirePermission permission="sales_orders:create">
      <PageHeader
        title="New order"
        description="Choose ground or online, capture customer details, and add one or more items."
        backHref="/orders"
        backLabel="Back to Orders"
      />

      <form onSubmit={onSubmit} className={bareFormShellClass}>
        <FormSection
          title="Order type"
          description="Ground orders are taken in person. Online orders should include a photo of each item."
        >
          <ChannelToggle channel={channel} onChange={setChannel} />
        </FormSection>

        <FormSection
          title="Customer"
          description="Use an existing account, or record a walking / walk-in customer."
        >
          <label className="mb-4 flex cursor-pointer items-center gap-3 rounded-xl border border-[var(--lf-border)] bg-[var(--lf-cream)] px-4 py-3">
            <input
              type="checkbox"
              checked={isWalkIn}
              onChange={(e) => setIsWalkIn(e.target.checked)}
              className="h-4 w-4 accent-[var(--lf-accent)]"
            />
            <span>
              <span className="block text-sm font-semibold text-[var(--lf-ink)]">
                Walk-in customer
              </span>
              <span className="block text-xs text-[var(--lf-muted)]">
                Customer is not already in the system — capture their details below
              </span>
            </span>
          </label>

          {isWalkIn ? (
            <FormGrid>
              <Field label="Full name" required>
                <input
                  value={walkInName}
                  onChange={(e) => setWalkInName(e.target.value)}
                  required
                  className={fieldInputClass()}
                  placeholder="Customer name"
                />
              </Field>
              <Field label="Phone">
                <input
                  value={walkInPhone}
                  onChange={(e) => setWalkInPhone(e.target.value)}
                  className={fieldInputClass()}
                  placeholder="Phone number"
                />
              </Field>
              <Field label="Email">
                <input
                  type="email"
                  value={walkInEmail}
                  onChange={(e) => setWalkInEmail(e.target.value)}
                  className={fieldInputClass()}
                />
              </Field>
              <Field label="Address">
                <input
                  value={walkInAddress}
                  onChange={(e) => setWalkInAddress(e.target.value)}
                  className={fieldInputClass()}
                />
              </Field>
            </FormGrid>
          ) : (
            <Field label="Customer" required>
              <EntitySelect
                collectionName={COLLECTIONS.customers}
                permission="customers:read"
                placeholder="Select a customer"
                required
                value={customerId}
                onChange={setCustomerId}
              />
            </Field>
          )}
        </FormSection>

        <FormSection
          title="Items"
          description={
            channel === "online"
              ? "Type each piece — catalog items or new work the workshop can make. Add a photo for online orders."
              : "Type each piece — it can be an existing catalog item or a new piece the workshop will make."
          }
        >
          <div className="space-y-4">
            {items.map((item, index) => (
              <div
                key={item.key}
                className="rounded-xl border border-[var(--lf-border)] bg-[var(--lf-cream)] p-4"
              >
                <div className="mb-3 flex items-center justify-between gap-3">
                  <p className="text-sm font-semibold text-[var(--lf-ink)]">
                    Item {index + 1}
                    {!item.productId && itemName(item) ? (
                      <span className="ml-2 text-xs font-medium text-[var(--lf-accent)]">
                        Custom / to make
                      </span>
                    ) : null}
                  </p>
                  {items.length > 1 ? (
                    <button
                      type="button"
                      onClick={() => removeItem(item.key)}
                      className="text-xs font-medium text-[var(--lf-error)] hover:underline"
                    >
                      Remove
                    </button>
                  ) : null}
                </div>

                <FormGrid>
                  <FormFull>
                    <Field
                      label="Item name"
                      required
                      hint="Type freely — existing stock or a new piece to manufacture"
                    >
                      <input
                        value={item.name ?? ""}
                        onChange={(e) => onItemNameChange(item.key, e.target.value)}
                        required
                        className={fieldInputClass()}
                        placeholder="e.g. 6-seater mahogany dining table"
                      />
                    </Field>
                  </FormFull>
                  <FormFull>
                    <Field
                      label="Details"
                      hint="Optional — size, finish, fabric, wood, special instructions"
                    >
                      <textarea
                        rows={2}
                        value={item.details ?? ""}
                        onChange={(e) =>
                          updateItem(item.key, { details: e.target.value })
                        }
                        className={fieldInputClass()}
                        placeholder="e.g. Matte walnut finish, 180cm, cream linen cushions"
                      />
                    </Field>
                  </FormFull>
                  <FormFull>
                    <Field
                      label="Catalog product"
                      hint="Optional — only if this matches an existing product"
                    >
                      <EntitySelect
                        collectionName={COLLECTIONS.products}
                        permission="products:read"
                        secondaryField="sku"
                        placeholder="Link a catalog product (optional)"
                        allowEmpty
                        emptyLabel="None — typed / custom item"
                        value={item.productId}
                        onChange={(value) => onProductChange(item.key, value)}
                        filterDoc={(doc) =>
                          isFinishedCatalogProduct(
                            doc as { productKind?: "raw_material" | "finished_product" },
                          )
                        }
                      />
                    </Field>
                  </FormFull>
                  <Field label="Quantity" required>
                    <input
                      type="number"
                      min={1}
                      value={item.quantity}
                      onChange={(e) =>
                        updateItem(item.key, {
                          quantity: Number(e.target.value) || 1,
                        })
                      }
                      required
                      className={fieldInputClass()}
                    />
                  </Field>
                  <Field label="Unit price" required>
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      value={item.unitPrice}
                      onChange={(e) =>
                        updateItem(item.key, {
                          unitPrice: Number(e.target.value) || 0,
                        })
                      }
                      required
                      className={fieldInputClass()}
                    />
                  </Field>
                  {channel === "online" ? (
                    <FormFull>
                      <Field
                        label="Item photo"
                        required
                        hint="Images only — compressed automatically for a fast upload"
                      >
                        <div className="flex flex-wrap gap-2">
                          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[var(--lf-accent)] px-3.5 py-2.5 text-sm font-medium text-white shadow-[var(--shadow-soft)] transition hover:bg-[var(--lf-accent-dark)]">
                            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                              <path strokeLinecap="round" strokeLinejoin="round" d="M6.827 6.175A2.31 2.31 0 015.186 7.23c-.38.773-.542 1.706-.542 2.677v6.186c0 2.485 2.015 4.5 4.5 4.5h6.712c2.485 0 4.5-2.015 4.5-4.5V9.907c0-.971-.162-1.904-.542-2.677a2.31 2.31 0 00-1.641-1.055l-.854-.171A2.25 2.25 0 0015.95 5.25h-3.9a2.25 2.25 0 00-1.641.755l-.854.17z" />
                              <path strokeLinecap="round" strokeLinejoin="round" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                            </svg>
                            Take photo
                            <input
                              type="file"
                              accept={ORDER_IMAGE_LIMITS.accept}
                              capture="environment"
                              className="sr-only"
                              onChange={(e) => {
                                onImageChange(item.key, e.target.files?.[0] ?? null);
                                e.target.value = "";
                              }}
                            />
                          </label>
                          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[var(--lf-border)] bg-white px-3.5 py-2.5 text-sm font-medium text-[var(--lf-ink)] shadow-[var(--shadow-soft)] transition hover:border-[var(--lf-accent)]/40">
                            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                              <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5" />
                            </svg>
                            Upload image
                            <input
                              type="file"
                              accept={ORDER_IMAGE_LIMITS.accept}
                              className="sr-only"
                              onChange={(e) => {
                                onImageChange(item.key, e.target.files?.[0] ?? null);
                                e.target.value = "";
                              }}
                            />
                          </label>
                          {item.imageFile ? (
                            <button
                              type="button"
                              onClick={() => onImageChange(item.key, null)}
                              className="inline-flex items-center rounded-lg px-3 py-2.5 text-sm font-medium text-[var(--lf-error)] hover:underline"
                            >
                              Remove photo
                            </button>
                          ) : null}
                        </div>
                      </Field>
                      {item.imageCompressing ? (
                        <p className="mt-2 text-xs font-medium text-[var(--lf-accent)]">
                          Compressing photo for fast upload…
                        </p>
                      ) : null}
                      {item.imagePreview ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={item.imagePreview}
                          alt={`Preview for item ${index + 1}`}
                          className="mt-3 h-44 w-full rounded-lg object-cover ring-1 ring-[var(--lf-border)]"
                        />
                      ) : !item.imageCompressing ? (
                        <p className="mt-2 text-xs text-[var(--lf-muted)]">
                          No photo yet — capture or upload one for this item.
                        </p>
                      ) : null}
                      {item.imageFile ? (
                        <p className="mt-1.5 text-xs text-[var(--lf-muted)]">
                          Ready · {formatBytes(item.imageFile.size)}
                        </p>
                      ) : null}
                    </FormFull>
                  ) : null}
                </FormGrid>
              </div>
            ))}

            <button
              type="button"
              onClick={addItem}
              className="inline-flex items-center gap-2 rounded-lg border border-dashed border-[var(--lf-accent)]/50 bg-[var(--lf-accent)]/5 px-4 py-2.5 text-sm font-medium text-[var(--lf-accent)] transition hover:bg-[var(--lf-accent)]/10"
            >
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v12m6-6H6" />
              </svg>
              Add another item
            </button>

            <p className="text-sm font-medium text-[var(--lf-ink)]">
              Order total:{" "}
              <span className="text-[var(--lf-accent)]">
                UGX {grandTotal.toLocaleString()}
              </span>
            </p>
          </div>
        </FormSection>

        <FormSection title="Notes">
          <Field label="Notes">
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className={fieldInputClass()}
              placeholder="Delivery notes, preferences…"
            />
          </Field>
        </FormSection>

        {error ? <Alert variant="error">{error}</Alert> : null}

        <FormActions
          submitting={submitting}
          submitLabel="Create order"
          submittingLabel="Creating…"
          cancelHref="/orders"
        />
      </form>
    </RequirePermission>
  );
}
