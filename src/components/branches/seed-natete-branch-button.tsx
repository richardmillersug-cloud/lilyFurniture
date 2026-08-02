"use client";

import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/components/providers/auth-provider";
import { useCollection } from "@/hooks/use-collection";
import { btnSecondaryClass } from "@/components/ui/primitives";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { ensureNateteBranch } from "@/lib/branches/ensure-natete-branch";
import type { BranchDoc } from "@/types/firestore";

/**
 * Ensures Natete exists, and offers a manual re-run button.
 */
export function SeedNateteBranchButton({
  className = `${btnSecondaryClass} !px-3 !py-2 text-xs sm:text-sm`,
  label = "Add Natete branch",
  autoSeed = true,
}: {
  className?: string;
  label?: string;
  /** Create Natete on first load if missing. */
  autoSeed?: boolean;
}) {
  const { can } = useAuth();
  const canWrite = can("branches:write");
  const { docs: branches, loading } = useCollection<BranchDoc>(
    COLLECTIONS.branches,
    {
      enabled: canWrite,
      limit: 200,
    },
  );
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const ranAuto = useRef(false);

  async function runSeed() {
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const outcome = await ensureNateteBranch(branches);
      setResult(
        outcome.status === "created"
          ? "Natete branch added (code NATETE)."
          : "Natete branch already exists.",
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to add Natete branch",
      );
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (!autoSeed || !canWrite || loading || ranAuto.current) return;
    ranAuto.current = true;
    void runSeed();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- seed once when branches first load
  }, [autoSeed, canWrite, loading, branches]);

  if (!canWrite) return null;

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        type="button"
        onClick={() => void runSeed()}
        disabled={busy || loading}
        className={`${className} disabled:cursor-not-allowed disabled:opacity-60`}
        title="Add Natete branch to the system"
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
