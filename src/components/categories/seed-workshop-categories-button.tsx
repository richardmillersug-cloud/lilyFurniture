"use client";

import { useState } from "react";
import { useAuth } from "@/components/providers/auth-provider";
import { useCollection } from "@/hooks/use-collection";
import { btnPrimaryClass } from "@/components/ui/primitives";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { seedWorkshopCategories } from "@/lib/categories/seed-default-categories";
import type { CategoryDoc } from "@/types/firestore";

/**
 * Seeds Timber, Foam, Fabrics, Hardware, etc. tagged as raw_material (Workshop).
 */
export function SeedWorkshopCategoriesButton({
  className = btnPrimaryClass,
  label = "Add workshop categories",
}: {
  className?: string;
  label?: string;
}) {
  const { can } = useAuth();
  const canWrite = can("categories:write");
  const { docs: categories, loading } = useCollection<CategoryDoc>(
    COLLECTIONS.categories,
    {
      enabled: canWrite,
      limit: 500,
    },
  );
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!canWrite) return null;

  async function onSeed() {
    if (
      !window.confirm(
        "Add default workshop (raw material) categories?\n\n" +
          "Timber & Wood, Foam, Fabrics, Hardware, Paints, and more — each with recommended units.\n" +
          "Existing categories with the same slug are skipped.",
      )
    ) {
      return;
    }

    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const { created, skipped } = await seedWorkshopCategories(categories);
      setResult(
        created
          ? `Added ${created} categor${created === 1 ? "y" : "ies"}${skipped ? ` (${skipped} already existed)` : ""}.`
          : `All workshop categories already exist (${skipped} skipped).`,
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to add workshop categories",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        type="button"
        onClick={() => void onSeed()}
        disabled={busy || loading}
        className={`${className} disabled:cursor-not-allowed disabled:opacity-60`}
        title="Add Timber, Foam, Fabrics, Hardware, and other workshop raw-material categories"
      >
        {busy ? "Adding…" : loading ? "Loading…" : label}
      </button>
      {result ? (
        <span className="text-xs text-[var(--lf-success-fg)]">{result}</span>
      ) : null}
      {error ? (
        <span className="text-xs text-[var(--lf-error-fg)]">{error}</span>
      ) : null}
    </div>
  );
}
