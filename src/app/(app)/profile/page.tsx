"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/components/providers/auth-provider";
import { BranchSelect } from "@/components/branches/branch-select";
import {
  Alert,
  PageHeader,
  Panel,
  StatusBadge,
  btnPrimaryClass,
  btnSecondaryClass,
} from "@/components/ui/primitives";
import { useDocument } from "@/hooks/use-document";
import { primaryBranchId } from "@/lib/auth/user-branch";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { updateDocument } from "@/lib/firebase/writes";
import type { BranchDoc } from "@/types/firestore";

export default function ProfilePage() {
  const { user, profile, isSuperAdmin, can } = useAuth();
  const canAssignBranch = isSuperAdmin || can("users:write");
  const savedBranchId = primaryBranchId(profile);
  const { data: branch } = useDocument<BranchDoc>(
    COLLECTIONS.branches,
    savedBranchId || undefined,
  );

  const [branchId, setBranchId] = useState(savedBranchId);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    setBranchId(savedBranchId);
  }, [savedBranchId]);

  const dirty = branchId !== savedBranchId;
  const branchLabel = savedBranchId
    ? branch
      ? `${branch.name}${branch.code ? ` (${branch.code})` : ""}`
      : savedBranchId
    : "No branch assigned";

  async function saveBranch() {
    if (!user?.uid || !canAssignBranch) return;
    setError(null);
    setMessage(null);
    setSaving(true);
    try {
      await updateDocument(COLLECTIONS.users, user.uid, {
        branchIds: branchId ? [branchId] : [],
      });
      setMessage(
        branchId
          ? "Branch saved. New sales and orders will use this branch."
          : "Branch cleared.",
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save branch");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <PageHeader
        title="My profile"
        description="Your Lilly Furniture account details and assigned access."
        backHref="/dashboard"
        backLabel="Back to Dashboard"
      />
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel className="space-y-3 p-6">
          <h2 className="font-medium">Account</h2>
          <Row label="Name" value={profile?.displayName || "—"} />
          <Row label="Email" value={user?.email || "—"} />
          <Row label="Phone" value={profile?.phone || "—"} />
          <Row
            label="Status"
            value={
              <StatusBadge status={profile?.status || "active"} />
            }
          />
          <Row label="Branch" value={branchLabel} />
          <Row label="User ID" value={user?.uid || "—"} />
        </Panel>

        <Panel className="p-6">
          <h2 className="mb-3 font-medium">Roles & access</h2>
          <p className="mb-3 text-sm text-[var(--lf-muted)]">
            {(profile?.roles ?? [])
              .map((r) => r.replace(/_/g, " "))
              .join(" · ") || "No roles"}
            {isSuperAdmin ? " (full access)" : ""}
          </p>
          <ul className="max-h-72 space-y-1 overflow-y-auto font-mono text-xs text-[var(--lf-muted)]">
            {(profile?.permissions ?? []).map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </Panel>

        {canAssignBranch ? (
          <Panel className="space-y-4 p-6 lg:col-span-2">
            <div>
              <h2 className="font-medium text-[var(--lf-ink)]">My branch</h2>
              <p className="mt-1 text-sm text-[var(--lf-muted)]">
                {isSuperAdmin
                  ? "System Admin: assign the branch used for sales, orders, and stock you create."
                  : "Assign the branch used for sales and orders you create."}
              </p>
            </div>
            <div className="max-w-md">
              <BranchSelect
                value={branchId}
                onChange={setBranchId}
                error={error ?? undefined}
                emptyLabel="No branch"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void saveBranch()}
                disabled={saving || !dirty}
                className={`${btnPrimaryClass} disabled:cursor-not-allowed disabled:opacity-50`}
              >
                {saving ? "Saving…" : "Save branch"}
              </button>
              {dirty ? (
                <button
                  type="button"
                  onClick={() => {
                    setBranchId(savedBranchId);
                    setError(null);
                    setMessage(null);
                  }}
                  disabled={saving}
                  className={btnSecondaryClass}
                >
                  Reset
                </button>
              ) : null}
            </div>
            {message ? <Alert variant="success">{message}</Alert> : null}
            {error ? <Alert variant="error">{error}</Alert> : null}
          </Panel>
        ) : null}
      </div>
    </div>
  );
}

function Row({
  label,
  value,
}: {
  label: string;
  value: React.ReactNode;
}) {
  return (
    <div className="flex justify-between gap-4 border-b border-[var(--lf-border)] py-2 text-sm last:border-0">
      <span className="text-[var(--lf-muted)]">{label}</span>
      <span className="max-w-[65%] break-all text-right text-[var(--lf-ink)]">
        {value}
      </span>
    </div>
  );
}
