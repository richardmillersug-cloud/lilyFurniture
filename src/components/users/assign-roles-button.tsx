"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/components/providers/auth-provider";
import { RoleMultiSelect } from "@/components/users/role-multi-select";
import {
  ROLE_KEYS,
  normalizeRoles,
  permissionsForRoles,
  type RoleKey,
} from "@/lib/auth/permissions";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { updateDocument } from "@/lib/firebase/writes";
import {
  Alert,
  btnPrimaryClass,
  btnSecondaryClass,
} from "@/components/ui/primitives";
import type { UserDoc } from "@/types/firestore";

const compactBtn =
  "inline-flex items-center rounded-lg border border-[var(--lf-border)] bg-[var(--lf-cream)] px-2.5 py-1.5 text-xs font-semibold text-[var(--lf-ink-secondary)] transition hover:border-[var(--lf-border-strong)]";

export function AssignRolesButton({
  user,
}: {
  user: UserDoc & { id: string };
}) {
  const { can, isSuperAdmin, user: authUser } = useAuth();
  const [open, setOpen] = useState(false);

  if (!can("users:write")) return null;

  return (
    <>
      <button
        type="button"
        className={compactBtn}
        onClick={() => setOpen(true)}
      >
        Assign roles
      </button>
      {open ? (
        <AssignRolesModal
          user={user}
          isSuperAdmin={isSuperAdmin}
          currentUid={authUser?.uid}
          onClose={() => setOpen(false)}
        />
      ) : null}
    </>
  );
}

function AssignRolesModal({
  user,
  isSuperAdmin,
  currentUid,
  onClose,
}: {
  user: UserDoc & { id: string };
  isSuperAdmin: boolean;
  currentUid?: string;
  onClose: () => void;
}) {
  const savedRoles = normalizeRoles(user.roles ?? []);
  const [selectedRoles, setSelectedRoles] = useState<RoleKey[]>(savedRoles);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const assignableRoles = ROLE_KEYS.filter(
    (r) => r !== "super_admin" || isSuperAdmin,
  );
  const isSelf = currentUid === user.id;

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape" && !saving) onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, saving]);

  async function save() {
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
      await updateDocument(COLLECTIONS.users, user.id, {
        roles: selectedRoles,
        permissions: permissionsForRoles(selectedRoles),
      });
      setMessage("Roles saved.");
      window.setTimeout(onClose, 500);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update roles");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 backdrop-blur-sm sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby={`assign-roles-${user.id}`}
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[var(--lf-border)] bg-[var(--lf-cream)] p-5 shadow-[var(--shadow-strong)] animate-scaleIn">
        <div className="mb-4">
          <h2
            id={`assign-roles-${user.id}`}
            className="font-[family-name:var(--font-display)] text-xl text-[var(--lf-ink)]"
          >
            Assign roles
          </h2>
          <p className="mt-1 text-sm text-[var(--lf-muted)]">
            {user.displayName || user.email}
            {user.email && user.displayName ? ` · ${user.email}` : ""}
          </p>
          <p className="mt-1 text-xs text-[var(--lf-muted)]">
            Select one or more roles. Permissions update automatically.
          </p>
        </div>

        <RoleMultiSelect
          selected={selectedRoles}
          onChange={setSelectedRoles}
          assignableRoles={assignableRoles}
          error={error}
        />

        {message ? (
          <div className="mt-3">
            <Alert variant="success">{message}</Alert>
          </div>
        ) : null}

        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <button
            type="button"
            className={btnSecondaryClass}
            disabled={saving}
            onClick={onClose}
          >
            Cancel
          </button>
          <button
            type="button"
            className={btnPrimaryClass}
            disabled={saving}
            onClick={() => void save()}
          >
            {saving ? "Saving…" : "Save roles"}
          </button>
        </div>
      </div>
    </div>
  );
}
