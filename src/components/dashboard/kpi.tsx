"use client";

import Link from "next/link";
import type { HealthStatus } from "@/components/dashboard/types";

const STATUS_META: Record<
  HealthStatus,
  { color: string; bg: string; ring: string; symbol: string; label: string }
> = {
  good: {
    color: "var(--lf-success-fg)",
    bg: "lf-badge-success",
    ring: "ring-[var(--lf-success-border)]",
    symbol: "●",
    label: "Healthy",
  },
  warn: {
    color: "var(--lf-warning-fg)",
    bg: "lf-badge-warning",
    ring: "ring-[var(--lf-warning-border)]",
    symbol: "▲",
    label: "Attention",
  },
  critical: {
    color: "var(--lf-error-fg)",
    bg: "lf-badge-error",
    ring: "ring-[var(--lf-error-border)]",
    symbol: "■",
    label: "Critical",
  },
};

export function StatusIndicator({
  status,
  label,
}: {
  status: HealthStatus;
  label?: string;
}) {
  const meta = STATUS_META[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full ${meta.bg} px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${meta.ring}`}
      style={{ color: meta.color }}
      role="status"
      aria-label={`${label ?? meta.label}`}
    >
      <span aria-hidden>{meta.symbol}</span>
      {label ?? meta.label}
    </span>
  );
}

export function InfoTip({ text }: { text: string }) {
  return (
    <span
      className="inline-flex h-4 w-4 shrink-0 cursor-help items-center justify-center rounded-full border border-[var(--lf-border)] text-[10px] font-bold text-[var(--lf-accent)]"
      title={text}
      tabIndex={0}
      role="note"
      aria-label={text}
    >
      i
    </span>
  );
}

export function LiveBadge({ updatedAt }: { updatedAt: Date | null }) {
  return (
    <span className="inline-flex items-center gap-2 rounded-full border border-[var(--lf-success-border)] lf-badge-success px-3 py-1 text-xs font-semibold">
      <span className="relative flex h-2 w-2">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-60" style={{ background: "var(--lf-success)" }} />
        <span className="relative inline-flex h-2 w-2 rounded-full" style={{ background: "var(--lf-success)" }} />
      </span>
      Live
      {updatedAt ? (
        <span className="font-normal opacity-80">
          · {updatedAt.toLocaleTimeString()}
        </span>
      ) : null}
    </span>
  );
}

export function KpiCard({
  label,
  value,
  hint,
  status,
  target,
  tooltip,
  href,
  loading = false,
}: {
  label: string;
  value: string | number;
  hint?: string;
  status?: HealthStatus;
  target?: string;
  tooltip?: string;
  href?: string;
  loading?: boolean;
}) {
  if (loading) {
    return (
      <div
        className="animate-pulse rounded-2xl border border-[var(--lf-border)] bg-[var(--lf-cream)] p-4"
        aria-busy="true"
      >
        <div className="mb-3 h-3 w-2/3 rounded bg-[var(--lf-cream-dark)]" />
        <div className="mb-2 h-8 w-1/2 rounded bg-[var(--lf-cream-dark)]" />
        <div className="h-3 w-3/4 rounded bg-[var(--lf-cream-dark)]" />
      </div>
    );
  }

  const body = (
    <>
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[var(--lf-muted)]">
          {label}
          {tooltip ? <InfoTip text={tooltip} /> : null}
        </p>
        {status ? <StatusIndicator status={status} /> : null}
      </div>
      <p className="mt-2 font-[family-name:var(--font-display)] text-3xl leading-none tabular-nums text-[var(--lf-ink)]">
        {value}
      </p>
      {hint ? (
        <p className="mt-2 text-xs leading-relaxed text-[var(--lf-muted)]">{hint}</p>
      ) : null}
      {target ? (
        <p className="mt-1 text-[11px] font-medium text-[var(--lf-muted-light)]">{target}</p>
      ) : null}
    </>
  );

  const cardClass =
    "rounded-2xl border border-[var(--lf-border)] bg-[var(--lf-cream)] p-4 shadow-[var(--shadow-soft)] transition-all duration-200";

  if (href) {
    return (
      <Link
        href={href}
        className={`${cardClass} block hover:border-[var(--lf-border-strong)] hover:shadow-[var(--shadow-medium)]`}
      >
        {body}
      </Link>
    );
  }
  return <div className={cardClass}>{body}</div>;
}

export function ChartCard({
  title,
  tooltip,
  children,
  action,
  loading = false,
}: {
  title: string;
  tooltip?: string;
  children: React.ReactNode;
  action?: React.ReactNode;
  loading?: boolean;
}) {
  return (
    <figure className="rounded-2xl border border-[var(--lf-border)] bg-[var(--lf-cream)] p-4 shadow-[var(--shadow-soft)]">
      <figcaption className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[var(--lf-muted)]">
          {title}
          {tooltip ? <InfoTip text={tooltip} /> : null}
        </span>
        {action}
      </figcaption>
      {loading ? (
        <div
          className="h-48 animate-pulse rounded-lg bg-[var(--lf-cream-dark)]"
          aria-busy="true"
        />
      ) : (
        children
      )}
    </figure>
  );
}

export function DashboardTable({
  columns,
  rows,
  empty = "No data",
}: {
  columns: { key: string; header: string; align?: "left" | "right" }[];
  rows: { id: string; cells: Record<string, React.ReactNode> }[];
  empty?: string;
}) {
  if (rows.length === 0) {
    return (
      <p className="rounded-2xl border border-[var(--lf-border)] bg-[var(--lf-cream)] px-4 py-8 text-center text-sm text-[var(--lf-muted)]">
        {empty}
      </p>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-[var(--lf-border)] bg-white shadow-[var(--shadow-soft)]">
      <div className="overflow-x-auto">
        <table className="min-w-full text-left">
          <thead className="lf-table-head">
            <tr>
              {columns.map((col) => (
                <th
                  key={col.key}
                  className={`px-4 py-3 text-xs font-semibold uppercase tracking-wider text-[var(--lf-table-header-text)] ${
                    col.align === "right" ? "text-right" : ""
                  }`}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--lf-border)] bg-white">
            {rows.map((row) => (
              <tr key={row.id} className="transition-colors hover:bg-[var(--lf-table-row-hover)]">
                {columns.map((col) => (
                  <td
                    key={col.key}
                    className={`px-4 py-3 text-sm text-[var(--lf-ink-secondary)] ${
                      col.align === "right" ? "text-right" : ""
                    }`}
                  >
                    {row.cells[col.key]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function formatUgx(n: number): string {
  return `UGX ${Math.round(n).toLocaleString()}`;
}
