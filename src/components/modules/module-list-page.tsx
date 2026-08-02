"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { RequirePermission } from "@/components/auth/require-auth";
import { useAuth } from "@/components/providers/auth-provider";
import {
  ListDashboardCards,
  ListFilterPanel,
} from "@/components/ui/list-page-layout";
import { ListExportButtons } from "@/components/ui/list-export-buttons";
import {
  DataTable,
  EmptyState,
  Field,
  PageHeader,
  filterDateInputClass,
  filterInputClass,
  btnPrimaryClass,
} from "@/components/ui/primitives";
import { useCollection } from "@/hooks/use-collection";
import type { Permission } from "@/lib/auth/permissions";
import { defaultFieldExportValue } from "@/lib/export/list-export";
import { resolveBackLabel } from "@/lib/navigation-back";

type ColumnDef<T> = {
  key: string;
  header: string;
  cell: (row: T & { id: string }) => React.ReactNode;
  className?: string;
  /** Plain value for Excel/PDF export. Falls back to the document field matching `key`. */
  exportValue?: (
    row: T & { id: string },
  ) => string | number | boolean | null | undefined;
};

export type ModuleDashCard<T> = {
  key: string;
  label: string;
  /** If omitted, counts all rows (Total). */
  match?: (row: T & { id: string }) => boolean;
};

export type ModuleSelectFilter<T> = {
  key: string;
  label: string;
  options: { value: string; label: string }[];
  getValue: (row: T & { id: string }) => string;
};

export type ModuleNumberRangeFilter<T> = {
  key: string;
  label: string;
  getValue: (row: T & { id: string }) => number;
};

/**
 * Shared list layout matching Sales Orders:
 * PageHeader → dashboard cards → filters → table.
 */
export function ModuleListPage<T extends object>({
  title,
  description,
  collectionName,
  permission,
  anyOf,
  writePermission,
  createHref,
  createLabel = "Create",
  detailHref,
  columns,
  orderByField = "createdAt",
  dashboardCards,
  searchPlaceholder = "Search…",
  getSearchText,
  selectFilters,
  numberRangeFilters,
  dateFilter,
  headerActions,
  baseFilter,
  backHref = "/dashboard",
  backLabel,
}: {
  title: string;
  description: string;
  collectionName: string;
  permission?: Permission;
  anyOf?: Permission[];
  writePermission?: Permission;
  createHref?: string;
  createLabel?: string;
  detailHref?: (id: string) => string;
  columns: ColumnDef<T>[];
  orderByField?: string;
  dashboardCards?: ModuleDashCard<T>[];
  searchPlaceholder?: string;
  getSearchText?: (row: T & { id: string }) => string;
  selectFilters?: ModuleSelectFilter<T>[];
  /** Numeric min/max range filters, e.g. price range. */
  numberRangeFilters?: ModuleNumberRangeFilter<T>[];
  /** Enable createdAt date range filters when docs have createdAt. */
  dateFilter?: boolean;
  /** Extra buttons rendered next to the create button in the page header. */
  headerActions?: React.ReactNode;
  /** Optional client-side pre-filter (e.g. by product kind). */
  baseFilter?: (row: T & { id: string }) => boolean;
  /** Optional header back link (e.g. Back to Dashboard). */
  backHref?: string;
  backLabel?: string;
}) {
  const { can } = useAuth();
  const { docs, loading, error } = useCollection<T>(collectionName, {
    orderByField,
  });

  const canWrite = writePermission ? can(writePermission) : false;
  const [search, setSearch] = useState("");
  const [dashFilter, setDashFilter] = useState<string | null>(null);
  const [filterValues, setFilterValues] = useState<Record<string, string>>({});
  const [rangeValues, setRangeValues] = useState<
    Record<string, { min: string; max: string }>
  >({});
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const scopedDocs = useMemo(
    () => (baseFilter ? docs.filter(baseFilter) : docs),
    [docs, baseFilter],
  );

  const cards = useMemo(() => {
    if (!dashboardCards?.length) return [];
    return dashboardCards
      .slice(0, 4)
      .map((c) => ({ key: c.key, label: c.label }));
  }, [dashboardCards]);

  const counts = useMemo(() => {
    const result: Record<string, number> = {};
    if (!dashboardCards?.length) return result;
    for (const card of dashboardCards) {
      result[card.key] = card.match
        ? scopedDocs.filter((row) => card.match!(row)).length
        : scopedDocs.length;
    }
    return result;
  }, [scopedDocs, dashboardCards]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return scopedDocs.filter((row) => {
      if (dashFilter && dashboardCards?.length) {
        const card = dashboardCards.find((c) => c.key === dashFilter);
        if (card?.match && !card.match(row)) return false;
        if (card && !card.match && dashFilter !== card.key) {
          /* total card — keep */
        }
      }

      for (const f of selectFilters ?? []) {
        const selected = filterValues[f.key] || "";
        if (selected && f.getValue(row) !== selected) return false;
      }

      for (const f of numberRangeFilters ?? []) {
        const range = rangeValues[f.key];
        if (!range) continue;
        const value = f.getValue(row);
        if (range.min !== "" && value < Number(range.min)) return false;
        if (range.max !== "" && value > Number(range.max)) return false;
      }

      if (dateFilter && (dateFrom || dateTo)) {
        const created = (row as { createdAt?: { toDate?: () => Date } })
          .createdAt;
        const d =
          created && typeof created.toDate === "function"
            ? created.toDate()
            : null;
        if (d) {
          const iso = d.toISOString().slice(0, 10);
          if (dateFrom && iso < dateFrom) return false;
          if (dateTo && iso > dateTo) return false;
        }
      }

      if (q) {
        const hay = (
          getSearchText?.(row) ||
          columns.map((c) => {
            const v = c.cell(row);
            return typeof v === "string" || typeof v === "number" ? String(v) : "";
          }).join(" ")
        ).toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    scopedDocs,
    search,
    dashFilter,
    dashboardCards,
    selectFilters,
    filterValues,
    numberRangeFilters,
    rangeValues,
    dateFilter,
    dateFrom,
    dateTo,
    getSearchText,
    columns,
  ]);

  const showFilters =
    Boolean(getSearchText || searchPlaceholder) ||
    Boolean(selectFilters?.length) ||
    Boolean(numberRangeFilters?.length) ||
    Boolean(dateFilter) ||
    Boolean(dashboardCards?.length);

  const exportColumns = useMemo(
    () =>
      columns
        .filter(
          (c) => c.key !== "actions" && c.header.toLowerCase() !== "actions",
        )
        .map((c) => ({
          header: c.header,
          value: (row: T & { id: string }) => {
            if (c.exportValue) return c.exportValue(row);
            const fromField = defaultFieldExportValue(
              row as Record<string, unknown>,
              c.key,
            );
            if (fromField) return fromField;
            const cell = c.cell(row);
            if (
              typeof cell === "string" ||
              typeof cell === "number" ||
              typeof cell === "boolean"
            ) {
              return cell;
            }
            return "";
          },
        })),
    [columns],
  );

  return (
    <RequirePermission permission={permission} anyOf={anyOf}>
      <PageHeader
        title={title}
        description={description}
        backHref={backHref}
        backLabel={resolveBackLabel(backHref, backLabel)}
        action={
          headerActions || (canWrite && createHref) ? (
            <div className="flex flex-wrap items-center justify-end gap-2">
              {headerActions}
              {canWrite && createHref ? (
                <Link href={createHref} className={btnPrimaryClass}>
                  {createLabel}
                </Link>
              ) : null}
            </div>
          ) : undefined
        }
      />

      {error ? (
        <p className="mb-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      ) : null}

      {cards.length > 0 ? (
        <ListDashboardCards
          cards={cards}
          counts={counts}
          active={dashFilter}
          onSelect={setDashFilter}
        />
      ) : null}

      {showFilters ? (
        <ListFilterPanel>
          <Field label="Search" className="sm:col-span-2 lg:col-span-2">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className={filterInputClass}
              placeholder={searchPlaceholder}
            />
          </Field>
          {(selectFilters ?? []).map((f) => (
            <Field key={f.key} label={f.label}>
              <select
                value={filterValues[f.key] || ""}
                onChange={(e) =>
                  setFilterValues((prev) => ({
                    ...prev,
                    [f.key]: e.target.value,
                  }))
                }
                className={filterInputClass}
              >
                <option value="">All</option>
                {f.options.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </Field>
          ))}
          {(numberRangeFilters ?? []).map((f) => (
            <Field key={f.key} label={f.label}>
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  min={0}
                  placeholder="Min"
                  value={rangeValues[f.key]?.min ?? ""}
                  onChange={(e) =>
                    setRangeValues((prev) => ({
                      ...prev,
                      [f.key]: { min: e.target.value, max: prev[f.key]?.max ?? "" },
                    }))
                  }
                  className={filterInputClass}
                />
                <span className="text-[var(--lf-muted)]">–</span>
                <input
                  type="number"
                  min={0}
                  placeholder="Max"
                  value={rangeValues[f.key]?.max ?? ""}
                  onChange={(e) =>
                    setRangeValues((prev) => ({
                      ...prev,
                      [f.key]: { min: prev[f.key]?.min ?? "", max: e.target.value },
                    }))
                  }
                  className={filterInputClass}
                />
              </div>
            </Field>
          ))}
          {dateFilter ? (
            <>
              <Field label="From date" className="w-auto">
                <input
                  type="date"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                  className={filterDateInputClass}
                />
              </Field>
              <Field label="To date" className="w-auto">
                <input
                  type="date"
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                  className={filterDateInputClass}
                />
              </Field>
            </>
          ) : null}
        </ListFilterPanel>
      ) : null}

      {loading ? (
        <p className="text-[var(--lf-muted)]">Loading…</p>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-end gap-2">
            <ListExportButtons
              title={title}
              filenameBase={collectionName}
              columns={exportColumns}
              rows={filtered}
              disabled={loading}
            />
          </div>
          <DataTable
            columns={columns.map((c) => ({
              key: c.key,
              header: c.header,
              className: c.className,
            }))}
            rows={filtered.map((row) => ({
              id: row.id,
              cells: Object.fromEntries(
                columns.map((c) => [
                  c.key,
                  detailHref && c.key === columns[0]?.key ? (
                    <Link
                      href={detailHref(row.id)}
                      className="font-medium text-[var(--lf-accent)] hover:underline"
                    >
                      {c.cell(row)}
                    </Link>
                  ) : (
                    c.cell(row)
                  ),
                ]),
              ),
            }))}
            empty={
              <EmptyState
                title={`No ${title.toLowerCase()} yet`}
                description="Records will appear here once created."
                action={
                  canWrite && createHref
                    ? { href: createHref, label: createLabel }
                    : undefined
                }
              />
            }
          />
        </div>
      )}
    </RequirePermission>
  );
}
