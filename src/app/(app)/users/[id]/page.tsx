"use client";

import { use, useEffect, useMemo, useState } from "react";
import { RequirePermission } from "@/components/auth/require-auth";
import { useAuth } from "@/components/providers/auth-provider";
import { RoleMultiSelect } from "@/components/users/role-multi-select";
import { BranchSelect } from "@/components/branches/branch-select";
import { useDocument } from "@/hooks/use-document";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { updateDocument } from "@/lib/firebase/writes";
import { primaryBranchId } from "@/lib/auth/user-branch";
import {
  ROLE_KEYS,
  normalizeRoles,
  permissionsForRoles,
  type RoleKey,
} from "@/lib/auth/permissions";
import type { UserDoc } from "@/types/firestore";
import {
  Alert,
  PageHeader,
  Panel,
  StatusBadge,
  btnPrimaryClass,
  btnSecondaryClass,
} from "@/components/ui/primitives";

function AccountStatusAction({ id, data }: { id: string; data: UserDoc }) {
  const { can, user } = useAuth();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!can("users:write")) return null;

  const isSelf = user?.uid === id;
  const isActive = (data.status || "active") === "active";
  const nextStatus = isActive ? "inactive" : "active";

  async function toggleStatus() {
    setError(null);
    setSaving(true);
    try {
      await updateDocument(COLLECTIONS.users, id, { status: nextStatus });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update status");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col items-end gap-1.5">
      <button
        type="button"
        onClick={toggleStatus}
        disabled={saving || isSelf}
        title={isSelf ? "You can't deactivate your own account" : undefined}
        className={`rounded-lg px-4 py-2 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50 ${
          isActive
            ? "border border-[var(--lf-error-border)] lf-msg-error hover:opacity-90"
            : "border border-[var(--lf-success-border)] lf-msg-success hover:opacity-90"
        }`}
      >
        {saving
          ? "Saving…"
          : isActive
            ? "Deactivate account (end session)"
            : "Activate account"}
      </button>
      {error ? <span className="text-xs text-[var(--lf-error-fg)]">{error}</span> : null}
    </div>
  );
}

function AssignRolesPanel({
  id,
  data,
}: {
  id: string;
  data: UserDoc;
}) {
  const { can, isSuperAdmin, user } = useAuth();
  const canWrite = can("users:write");
  const isSelf = user?.uid === id;

  const savedRoles = useMemo(
    () => normalizeRoles(data.roles ?? []),
    [data.roles],
  );

  const [selectedRoles, setSelectedRoles] = useState<RoleKey[]>(savedRoles);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    setSelectedRoles(savedRoles);
  }, [savedRoles]);

  const assignableRoles = ROLE_KEYS.filter(
    (r) => r !== "super_admin" || isSuperAdmin,
  );

  const dirty =
    selectedRoles.length !== savedRoles.length ||
    selectedRoles.some((r) => !savedRoles.includes(r));

  if (!canWrite) {
    return (
      <Panel className="space-y-3 p-6">
        <h2 className="font-medium text-[var(--lf-ink)]">Roles</h2>
        <p className="text-sm text-[var(--lf-muted)]">
          {(data.roles ?? []).map((r) => r.replace(/_/g, " ")).join(", ") ||
            "—"}
        </p>
      </Panel>
    );
  }

  async function saveRoles() {
    setError(null);
    setMessage(null);

    if (!selectedRoles.length) {
      setError("Select at least one role");
      return;
    }
    if (selectedRoles.includes("super_admin") && !isSuperAdmin) {
      setError("Only Super Admins can assign the Super Admin role");
      return;
    }
    if (
      isSelf &&
      savedRoles.includes("super_admin") &&
      !selectedRoles.includes("super_admin")
    ) {
      setError("You can’t remove the Super Admin role from your own account");
      return;
    }

    setSaving(true);
    try {
      const permissions = permissionsForRoles(selectedRoles);
      await updateDocument(COLLECTIONS.users, id, {
        roles: selectedRoles,
        permissions,
      });
      setMessage(
        `Saved ${selectedRoles.length} role${selectedRoles.length === 1 ? "" : "s"} and synced permissions.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update roles");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Panel className="space-y-4 p-6">
      <div>
        <h2 className="font-medium text-[var(--lf-ink)]">Roles</h2>
        <p className="mt-1 text-sm text-[var(--lf-muted)]">
          Assign one or more roles. Permissions update automatically from the
          selected roles.
        </p>
      </div>

      <RoleMultiSelect
        selected={selectedRoles}
        onChange={setSelectedRoles}
        assignableRoles={assignableRoles}
        error={error}
      />

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => void saveRoles()}
          disabled={saving || !dirty}
          className={`${btnPrimaryClass} disabled:cursor-not-allowed disabled:opacity-50`}
        >
          {saving ? "Saving…" : "Save roles"}
        </button>
        {dirty ? (
          <button
            type="button"
            onClick={() => {
              setSelectedRoles(savedRoles);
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
    </Panel>
  );
}

function AssignBranchPanel({ id, data }: { id: string; data: UserDoc }) {
  const { can } = useAuth();
  const canWrite = can("users:write");
  const savedBranchId = primaryBranchId(data);
  const [branchId, setBranchId] = useState(savedBranchId);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    setBranchId(savedBranchId);
  }, [savedBranchId]);

  const dirty = branchId !== savedBranchId;

  if (!canWrite) {
    return (
      <Panel className="space-y-3 p-6">
        <h2 className="font-medium text-[var(--lf-ink)]">Branch</h2>
        <p className="text-sm text-[var(--lf-muted)]">
          {savedBranchId || "No branch assigned"}
        </p>
      </Panel>
    );
  }

  async function saveBranch() {
    setError(null);
    setMessage(null);
    setSaving(true);
    try {
      await updateDocument(COLLECTIONS.users, id, {
        branchIds: branchId ? [branchId] : [],
      });
      setMessage(
        branchId
          ? "Branch assigned. New orders will use this branch."
          : "Branch cleared.",
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update branch");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Panel className="space-y-4 p-6">
      <div>
        <h2 className="font-medium text-[var(--lf-ink)]">Branch</h2>
        <p className="mt-1 text-sm text-[var(--lf-muted)]">
          Orders created by this user are tagged with this branch.
        </p>
      </div>

      <BranchSelect
        value={branchId}
        onChange={setBranchId}
        error={error ?? undefined}
        emptyLabel="No branch"
      />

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
  );
}

export default function UserDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { data, loading, error } = useDocument<UserDoc>(COLLECTIONS.users, id);

  return (
    <RequirePermission permission="users:read">
      <PageHeader
        title={data?.displayName || "User"}
        description="Account profile, roles, branch, and effective permissions. A user can hold more than one role."
        backHref="/users"
        backLabel="Back to Users"
      />
      {loading ? <p className="text-[var(--lf-muted)]">Loading…</p> : null}
      {error ? (
        <p className="rounded-md lf-msg-error px-3 py-2 text-sm">{error}</p>
      ) : null}
      {!loading && !data ? (
        <p className="text-[var(--lf-muted)]">User not found.</p>
      ) : null}
      {data ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <Panel className="space-y-3 p-6">
            <div className="flex items-center justify-between gap-4">
              <h2 className="font-medium text-[var(--lf-ink)]">Profile</h2>
              <AccountStatusAction id={id} data={data} />
            </div>
            <Row label="Email" value={data.email} />
            <Row label="Phone" value={data.phone || "—"} />
            <Row
              label="Status"
              value={<StatusBadge status={data.status || "active"} />}
            />
            <Row
              label="Current roles"
              value={
                (data.roles ?? [])
                  .map((r) => r.replace(/_/g, " "))
                  .join(", ") || "—"
              }
            />
          </Panel>

          <AssignRolesPanel id={id} data={data} />
          <AssignBranchPanel id={id} data={data} />

          <Panel className="p-6 lg:col-span-2">
            <h2 className="mb-3 font-medium text-[var(--lf-ink)]">
              Effective permissions
            </h2>
            <p className="mb-3 text-sm text-[var(--lf-muted)]">
              Combined from all assigned roles (
              {(data.permissions ?? []).length} total).
            </p>
            <ul className="max-h-64 columns-1 gap-x-8 space-y-1 overflow-y-auto text-sm sm:columns-2 lg:columns-3">
              {(data.permissions ?? []).map((p) => (
                <li
                  key={p}
                  className="break-inside-avoid font-mono text-xs text-[var(--lf-muted)]"
                >
                  {p}
                </li>
              ))}
            </ul>
          </Panel>
        </div>
      ) : null}
    </RequirePermission>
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
      <span className="text-right text-[var(--lf-ink)]">{value}</span>
    </div>
  );
}
