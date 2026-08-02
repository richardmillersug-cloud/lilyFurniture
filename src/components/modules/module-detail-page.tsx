"use client";

import { use } from "react";
import { RequirePermission } from "@/components/auth/require-auth";
import { useDocument } from "@/hooks/use-document";
import type { Permission } from "@/lib/auth/permissions";
import { PageHeader, Panel } from "@/components/ui/primitives";

export function ModuleDetailPage({
  params,
  collectionName,
  permission,
  titleField,
  backHref,
  backLabel,
  fields,
  headerActions,
}: {
  params: Promise<{ id: string }>;
  collectionName: string;
  permission: Permission;
  titleField: string;
  backHref: string;
  backLabel: string;
  fields: { key: string; label: string; format?: (v: unknown) => React.ReactNode }[];
  /** Extra buttons rendered before the back link (e.g. Edit). */
  headerActions?: React.ReactNode;
}) {
  const { id } = use(params);
  const { data, loading, error } = useDocument<Record<string, unknown>>(
    collectionName,
    id,
  );

  const title =
    (data?.[titleField] as string) ||
    (data?.number as string) ||
    (data?.name as string) ||
    "Record";

  return (
    <RequirePermission permission={permission}>
      <PageHeader
        title={String(title)}
        description={`ID: ${id}`}
        backHref={backHref}
        backLabel={backLabel}
        action={
          headerActions ? (
            <div className="flex flex-wrap items-center gap-2">{headerActions}</div>
          ) : undefined
        }
      />
      {loading ? <p className="text-[var(--lf-muted)]">Loading…</p> : null}
      {error ? (
        <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      ) : null}
      {!loading && !data ? (
        <p className="text-[var(--lf-muted)]">Record not found.</p>
      ) : null}
      {data ? (
        <Panel className="max-w-2xl space-y-0 p-6">
          {fields.map((f) => {
            const raw = data[f.key];
            const value = f.format
              ? f.format(raw)
              : raw == null || raw === ""
                ? "—"
                : typeof raw === "object" && raw !== null && "toDate" in (raw as object)
                  ? String((raw as { toDate: () => Date }).toDate().toLocaleString())
                  : Array.isArray(raw)
                    ? raw.join(", ")
                    : String(raw);
            return (
              <div
                key={f.key}
                className="flex justify-between gap-4 border-b border-[var(--lf-border)] py-2.5 text-sm last:border-0"
              >
                <span className="text-[var(--lf-muted)]">{f.label}</span>
                <span className="max-w-[60%] text-right text-[var(--lf-ink)]">
                  {value}
                </span>
              </div>
            );
          })}
        </Panel>
      ) : null}
    </RequirePermission>
  );
}
