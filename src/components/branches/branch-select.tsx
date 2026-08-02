"use client";

import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/components/providers/auth-provider";
import { useCollection } from "@/hooks/use-collection";
import { fieldInputClass } from "@/components/ui/primitives";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { ensureNateteBranch } from "@/lib/branches/ensure-natete-branch";
import type { BranchDoc } from "@/types/firestore";

/**
 * Branch picker that always ensures Natete exists, then lists branches.
 */
export function BranchSelect({
  value,
  onChange,
  error,
  allowEmpty = true,
  emptyLabel = "No branch",
  disabled = false,
}: {
  value: string;
  onChange: (value: string) => void;
  error?: string;
  allowEmpty?: boolean;
  emptyLabel?: string;
  disabled?: boolean;
}) {
  const { can } = useAuth();
  const canRead = can("branches:read");
  const canWrite = can("branches:write");
  const { docs, loading, error: loadError } = useCollection<BranchDoc>(
    COLLECTIONS.branches,
    {
      orderByField: "name",
      orderDirection: "asc",
      enabled: canRead,
      limit: 200,
    },
  );
  const [seeding, setSeeding] = useState(false);
  const [seedError, setSeedError] = useState<string | null>(null);
  const [seedNote, setSeedNote] = useState<string | null>(null);
  const seeded = useRef(false);

  async function seedNatete() {
    if (!canWrite) return;
    setSeeding(true);
    setSeedError(null);
    setSeedNote(null);
    try {
      const outcome = await ensureNateteBranch(docs);
      if (outcome.status === "created") {
        setSeedNote("Natete branch created.");
        onChange(outcome.id);
      } else {
        setSeedNote("Natete branch is ready.");
        if (!value) onChange(outcome.id);
      }
    } catch (err) {
      setSeedError(
        err instanceof Error ? err.message : "Could not create Natete branch",
      );
    } finally {
      setSeeding(false);
    }
  }

  useEffect(() => {
    if (!canWrite || loading || seeded.current) return;
    seeded.current = true;
    void seedNatete();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canWrite, loading, docs]);

  const displayError = error || seedError || loadError || undefined;

  return (
    <div className="space-y-2">
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled || !canRead || seeding}
        className={fieldInputClass(displayError)}
      >
        <option value="" disabled={!allowEmpty}>
          {seeding || loading
            ? "Loading branches…"
            : !canRead
              ? "No access"
              : allowEmpty
                ? emptyLabel
                : "Select a branch"}
        </option>
        {docs.map((b) => (
          <option key={b.id} value={b.id}>
            {b.name}
            {b.code ? ` — ${b.code}` : ""}
          </option>
        ))}
      </select>

      {canWrite ? (
        <button
          type="button"
          onClick={() => void seedNatete()}
          disabled={seeding || loading}
          className="text-xs font-medium text-[var(--lf-accent)] hover:underline disabled:opacity-50"
        >
          {seeding ? "Adding Natete…" : "Add / refresh Natete branch"}
        </button>
      ) : null}

      {seedNote ? (
        <p className="text-xs text-[var(--lf-success-fg)]">{seedNote}</p>
      ) : null}
      {displayError ? (
        <p className="text-xs text-[var(--lf-error-fg)]">{displayError}</p>
      ) : null}
      {!loading && !seeding && docs.length === 0 && canWrite ? (
        <p className="text-xs text-[var(--lf-muted)]">
          No branches in the system yet. Click “Add / refresh Natete branch”.
        </p>
      ) : null}
    </div>
  );
}
