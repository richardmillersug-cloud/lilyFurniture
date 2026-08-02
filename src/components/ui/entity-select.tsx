"use client";

import { useAuth } from "@/components/providers/auth-provider";
import { useCollection } from "@/hooks/use-collection";
import { fieldInputClass } from "@/components/ui/primitives";
import type { Permission } from "@/lib/auth/permissions";

export type EntitySelectProps = {
  name?: string;
  labelField?: string;
  secondaryField?: string;
  collectionName: string;
  permission?: Permission;
  orderByField?: string;
  placeholder?: string;
  required?: boolean;
  error?: string;
  defaultValue?: string;
  value?: string;
  onChange?: (value: string) => void;
  enabled?: boolean;
  emptyLabel?: string;
  allowEmpty?: boolean;
  /** Document IDs to omit from the options list (e.g. self when picking a parent). */
  excludeIds?: string[];
  /** Optional client-side filter for loaded documents. */
  filterDoc?: (doc: Record<string, unknown> & { id: string }) => boolean;
};

/**
 * Native select populated from a Firestore collection (named options instead of raw IDs).
 */
export function EntitySelect({
  name,
  labelField = "name",
  secondaryField,
  collectionName,
  permission,
  orderByField = "name",
  placeholder = "Select…",
  required,
  error,
  defaultValue = "",
  value,
  onChange,
  enabled = true,
  emptyLabel = "None",
  allowEmpty = false,
  excludeIds,
  filterDoc,
}: EntitySelectProps) {
  const { can } = useAuth();
  const canRead = permission ? can(permission) : true;
  const { docs, loading } = useCollection<Record<string, unknown>>(collectionName, {
    orderByField,
    enabled: enabled && canRead,
  });

  const controlled = value !== undefined;
  const excluded = new Set(excludeIds ?? []);
  const options = docs.filter((doc) => {
    if (excluded.has(doc.id)) return false;
    if (filterDoc && !filterDoc(doc)) return false;
    return true;
  });

  return (
    <select
      name={name}
      required={required && !allowEmpty}
      {...(controlled
        ? { value, onChange: (e) => onChange?.(e.target.value) }
        : { defaultValue })}
      className={fieldInputClass(error)}
      disabled={!canRead}
    >
      <option value="" disabled={!allowEmpty}>
        {loading ? "Loading…" : !canRead ? "No access" : allowEmpty ? emptyLabel : placeholder}
      </option>
      {options.map((doc) => {
        const label = String(doc[labelField] ?? doc.number ?? doc.id);
        const secondary = secondaryField ? String(doc[secondaryField] ?? "") : "";
        return (
          <option key={doc.id} value={doc.id}>
            {secondary ? `${label} — ${secondary}` : label}
          </option>
        );
      })}
    </select>
  );
}
