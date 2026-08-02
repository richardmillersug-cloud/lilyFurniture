import Link from "next/link";

export function SofaIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg
      className={className}
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M5 11a2 2 0 0 1 2 2v2h10v-2a2 2 0 1 1 4 0v6a2 2 0 0 1 -2 2h-14a2 2 0 0 1 -2 -2v-6a2 2 0 0 1 2 -2z" />
      <path d="M5 11v-3a3 3 0 0 1 3 -3h8a3 3 0 0 1 3 3v3" />
      <path d="M6 19v1" />
      <path d="M18 19v1" />
    </svg>
  );
}

export function PageHeader({
  title,
  description,
  action,
  backHref,
  backLabel = "Back",
}: {
  title: string;
  description?: string;
  action?: { href: string; label: string } | React.ReactNode;
  /** Optional link shown above the title (e.g. Back to Workshop). */
  backHref?: string;
  backLabel?: string;
}) {
  return (
    <div className="mb-8 animate-fadeUp">
      {backHref ? (
        <Link
          href={backHref}
          className="mb-3 inline-flex items-center gap-1.5 text-sm font-medium text-[var(--lf-muted)] transition-colors hover:text-[var(--lf-ink)]"
        >
          <svg
            className="h-4 w-4"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
            aria-hidden
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M15 19l-7-7 7-7"
            />
          </svg>
          {backLabel}
        </Link>
      ) : null}
      <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex-1 min-w-0">
          <h1 className="font-[family-name:var(--font-display)] text-3xl font-medium tracking-tight text-[var(--lf-ink)] sm:text-4xl lg:text-5xl leading-tight">
            {title}
          </h1>
          {description ? (
            <p className="mt-3 max-w-3xl text-base leading-relaxed text-[var(--lf-muted)] sm:text-lg">
              {description}
            </p>
          ) : null}
        </div>
        {action ? (
          <div className="flex shrink-0">
            {typeof action === "object" &&
            action !== null &&
            "href" in action ? (
              <Link
                href={action.href}
                className="btn-gradient-brand inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-medium text-white shadow-[var(--shadow-medium)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[var(--shadow-strong)] focus:outline-none focus:ring-2 focus:ring-[var(--lf-accent)] focus:ring-offset-2"
              >
                {action.label}
              </Link>
            ) : (
              action
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: { href: string; label: string };
}) {
  return (
    <div className="animate-fadeIn">
      <div className="rounded-2xl border-2 border-dashed border-[var(--lf-border)] bg-[var(--lf-cream)] px-8 py-16 text-center">
        <div className="mx-auto max-w-sm">
          <div className="mx-auto mb-4 h-12 w-12 rounded-full flex items-center justify-center btn-gradient-warm opacity-90">
            <SofaIcon className="h-6 w-6 text-white" />
          </div>
          <h3 className="text-xl font-medium text-[var(--lf-ink)] mb-2">{title}</h3>
          {description ? (
            <p className="text-[var(--lf-muted)] leading-relaxed mb-6">
              {description}
            </p>
          ) : null}
          {action ? (
            <Link
              href={action.href}
              className="btn-gradient-brand inline-flex items-center justify-center gap-2 rounded-xl px-6 py-3 text-sm font-medium text-white shadow-[var(--shadow-medium)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[var(--shadow-strong)] focus:outline-none focus:ring-2 focus:ring-[var(--lf-accent)] focus:ring-offset-2"
            >
              {action.label}
            </Link>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export function StatusBadge({
  status,
}: {
  status: string;
}) {
  const getStatusStyle = (status: string) => {
    if (
      status === "active" ||
      status === "accepted" ||
      status === "approved" ||
      status === "fulfilled" ||
      status === "paid" ||
      status === "completed" ||
      status === "invoiced" ||
      status === "in_stock"
    ) {
      return "lf-badge-success ring-1 ring-inset";
    }
    if (
      status === "draft" ||
      status === "invited" ||
      status === "pending" ||
      status === "pending_processing" ||
      status === "processing" ||
      status === "partial" ||
      status === "ready" ||
      status === "on_credit" ||
      status === "low_stock"
    ) {
      return "lf-badge-warning ring-1 ring-inset";
    }
    if (
      status === "cancelled" ||
      status === "rejected" ||
      status === "inactive" ||
      status === "overdue" ||
      status === "out_of_stock"
    ) {
      return "lf-badge-error ring-1 ring-inset";
    }
    return "lf-badge-neutral ring-1 ring-inset";
  };

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium capitalize transition-colors ${getStatusStyle(status)}`}
    >
      {status.replace(/_/g, " ")}
    </span>
  );
}

export function StatCard({
  label,
  value,
  hint,
  loading = false,
}: {
  label: string;
  value: string | number;
  hint?: string;
  loading?: boolean;
}) {
  if (loading) {
    return (
      <div className="rounded-2xl border border-[var(--lf-border)] bg-[var(--lf-cream)] p-6 animate-pulse">
        <div className="flex items-start justify-between">
          <div className="flex-1 min-w-0">
            <div className="h-3 bg-[var(--lf-border)] rounded mb-3 loading-shimmer"></div>
            <div className="h-8 bg-[var(--lf-border)] rounded mb-2 loading-shimmer"></div>
            <div className="h-4 bg-[var(--lf-border)] rounded w-3/4 loading-shimmer"></div>
          </div>
          <div className="ml-4">
            <div className="h-2 w-2 rounded-full bg-[var(--lf-border)]"></div>
          </div>
        </div>
      </div>
    );
  }
  return (
    <div className="group rounded-2xl border border-[var(--lf-border)] bg-[var(--lf-cream)] p-6 card-hover">
      <div className="flex items-start justify-between">
        <div className="flex-1 min-w-0">
          <p className="text-xs font-semibold uppercase tracking-[0.15em] text-[var(--lf-muted)] mb-3">
            {label}
          </p>
          <p className="font-[family-name:var(--font-display)] text-3xl font-medium text-[var(--lf-ink)] leading-none lg:text-4xl">
            {value}
          </p>
          {hint ? (
            <p className="mt-2 text-sm text-[var(--lf-muted)] leading-relaxed">{hint}</p>
          ) : null}
        </div>
        <div className="btn-gradient-brand ml-4 h-8 w-1.5 rounded-full transition-all duration-300 group-hover:h-10"></div>
      </div>
    </div>
  );
}

export function Panel({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`rounded-2xl border border-[var(--lf-border)] bg-[var(--lf-cream)] text-[var(--lf-ink)] shadow-[var(--shadow-soft)] ${className}`}
    >
      {children}
    </div>
  );
}

export function DataTable({
  columns,
  rows,
  empty,
  loading = false,
}: {
  columns: { key: string; header: string; className?: string }[];
  rows: { id: string; cells: Record<string, React.ReactNode> }[];
  empty?: React.ReactNode;
  loading?: boolean;
}) {
  if (loading) {
    return (
      <div className="animate-fadeIn">
        <div className="rounded-2xl border border-[var(--lf-border)] bg-white shadow-[var(--shadow-soft)] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full text-left">
              <thead className="lf-table-head">
                <tr>
                  {columns.map((col) => (
                    <th key={col.key} className={`px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-[var(--lf-table-header-text)] ${col.className ?? ""}`}>
                      {col.header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--lf-border)] bg-white">
                {Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    {columns.map((col) => (
                      <td key={col.key} className="px-6 py-4">
                        <div className="h-4 bg-[var(--lf-cream-dark)] rounded loading-shimmer"></div>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  if (rows.length === 0) {
    return <div className="animate-fadeIn">{empty}</div>;
  }

  return (
    <div className="animate-fadeUp">
      <div className="overflow-hidden rounded-2xl border border-[var(--lf-border)] bg-white shadow-[var(--shadow-soft)]">
        <div className="overflow-x-auto">
          <table className="min-w-full text-left">
            <thead className="lf-table-head">
              <tr>
                {columns.map((col) => (
                  <th
                    key={col.key}
                    className={`px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-[var(--lf-table-header-text)] ${col.className ?? ""}`}
                  >
                    {col.header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--lf-border)] bg-white">
              {rows.map((row, index) => (
                <tr
                  key={row.id}
                  className="animate-fadeIn bg-white transition-colors duration-150 hover:bg-[var(--lf-table-row-hover)]"
                  style={{ animationDelay: `${Math.min(index * 40, 400)}ms` }}
                >
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      className={`px-5 py-3.5 text-sm text-[var(--lf-ink-secondary)] ${col.className ?? ""}`}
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
    </div>
  );
}

/** Groups related fields under a titled section inside a capture form. */
export function FormSection({
  title,
  description,
  children,
  className = "",
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`space-y-4 rounded-xl border border-[var(--lf-border)] bg-[var(--lf-cream)] p-5 shadow-[var(--shadow-soft)] ${className}`}
    >
      <header className="space-y-1 border-b border-[var(--lf-border)] pb-3">
        <h3 className="text-sm font-semibold uppercase tracking-[0.12em] text-[var(--lf-ink)]">
          {title}
        </h3>
        {description ? (
          <p className="text-xs leading-relaxed text-[var(--lf-muted)]">{description}</p>
        ) : null}
      </header>
      {children}
    </section>
  );
}

/** Responsive field grid — 1 col on mobile, 2 cols from `sm` up. */
export function FormGrid({
  children,
  cols = 2,
}: {
  children: React.ReactNode;
  cols?: 1 | 2 | 3;
}) {
  const colClass =
    cols === 1
      ? "grid-cols-1"
      : cols === 3
        ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"
        : "grid-cols-1 sm:grid-cols-2";
  return <div className={`grid gap-4 ${colClass}`}>{children}</div>;
}

/** Spans full width inside a FormGrid. */
export function FormFull({ children }: { children: React.ReactNode }) {
  return <div className="col-span-full">{children}</div>;
}

export function Field({
  label,
  children,
  hint,
  error,
  required,
  className = "",
}: {
  label: string;
  children: React.ReactNode;
  hint?: string;
  error?: string;
  required?: boolean;
  className?: string;
}) {
  return (
    <label className={`flex flex-col gap-2 text-sm animate-slideIn ${className}`}>
      <span className="font-semibold text-[var(--lf-ink)]">
        {label}
        {required ? <span className="ml-1 text-[var(--lf-error)]">*</span> : null}
      </span>
      {children}
      {error ? (
        <span className="flex items-center gap-1.5 text-xs font-medium text-[var(--lf-error)] animate-fadeIn">
          <svg className="h-3.5 w-3.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
          </svg>
          {error}
        </span>
      ) : hint ? (
        <span className="text-xs text-[var(--lf-accent)] leading-relaxed">{hint}</span>
      ) : null}
    </label>
  );
}

/* Form controls use --lf-border-input (3.1:1) so the control boundary itself
   satisfies WCAG 1.4.11, and a 2px accent focus ring for a visible focus state. */
export const inputClass =
  "w-full rounded-xl border border-[var(--lf-border-input)] bg-white px-4 py-3 text-[var(--lf-ink)] placeholder:text-[var(--lf-muted)] shadow-[var(--shadow-soft)] transition-all duration-200 outline-none focus:border-[var(--lf-accent)] focus:ring-2 focus:ring-[var(--lf-accent)]/30 hover:border-[var(--lf-ink-secondary)]";

export const inputErrorClass =
  "w-full rounded-xl border border-[var(--lf-error)] bg-white px-4 py-3 text-[var(--lf-ink)] placeholder:text-[var(--lf-muted)] shadow-[var(--shadow-soft)] transition-all duration-200 outline-none focus:border-[var(--lf-error)] focus:ring-2 focus:ring-[var(--lf-error)]/30";

/** Compact inputs for list-page filter bars (not capture forms). */
export const filterInputClass =
  "w-full min-w-0 rounded-lg border border-[var(--lf-border-input)] bg-white px-2.5 py-1.5 text-sm text-[var(--lf-ink)] placeholder:text-[var(--lf-muted)] shadow-none outline-none transition focus:border-[var(--lf-accent)] focus:ring-2 focus:ring-[var(--lf-accent)]/30";

/** Narrow date inputs — native date pickers otherwise stretch very wide. */
export const filterDateInputClass =
  "w-[9.75rem] max-w-full rounded-lg border border-[var(--lf-border-input)] bg-white px-2 py-1.5 text-sm text-[var(--lf-ink)] shadow-none outline-none transition focus:border-[var(--lf-accent)] focus:ring-2 focus:ring-[var(--lf-accent)]/30";

/** Returns the right input class based on whether the field currently has an error. */
export function fieldInputClass(error?: string) {
  return error ? inputErrorClass : inputClass;
}

/** Shared shell class for standalone capture forms (settings, users, installment, etc.) — no card container. */
export const bareFormShellClass = "mx-auto w-full max-w-3xl space-y-5 animate-fadeIn";

export function Alert({
  variant = "error",
  children,
}: {
  variant?: "error" | "success" | "warning" | "info";
  children: React.ReactNode;
}) {
  const styles: Record<string, string> = {
    error: "lf-alert-error border",
    success: "lf-alert-success border",
    warning: "lf-alert-warning border",
    info: "lf-alert-info border",
  };
  const icons: Record<string, React.ReactNode> = {
    error: (
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
    ),
    success: (
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
    ),
    warning: (
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
    ),
    info: (
      <path strokeLinecap="round" strokeLinejoin="round" d="M11.25 11.25l.041-.02a.75.75 0 011.063.852l-.708 2.836a.75.75 0 001.063.853l.041-.021M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9-3.75h.008v.008H12V8.25z" />
    ),
  };

  return (
    <div
      role={variant === "error" ? "alert" : "status"}
      className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm font-medium leading-relaxed animate-fadeIn shadow-[var(--shadow-soft)] ${styles[variant]}`}
    >
      <svg className="mt-0.5 h-[18px] w-[18px] shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        {icons[variant]}
      </svg>
      <span>{children}</span>
    </div>
  );
}

export const btnPrimaryClass =
  "btn-gradient-brand inline-flex items-center justify-center gap-2 rounded-xl px-6 py-3 text-sm font-medium text-white shadow-[var(--shadow-medium)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[var(--shadow-strong)] focus:outline-none focus:ring-2 focus:ring-[var(--lf-accent)] focus:ring-offset-2 disabled:opacity-60 disabled:cursor-not-allowed disabled:hover:translate-y-0";

export const btnSecondaryClass =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-[var(--lf-border-input)] bg-[var(--lf-cream)] px-6 py-3 text-sm font-medium text-[var(--lf-ink-secondary)] shadow-[var(--shadow-soft)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--lf-ink-secondary)] hover:bg-[var(--lf-surface-hover)] hover:shadow-[var(--shadow-medium)] focus:outline-none focus:ring-2 focus:ring-[var(--lf-accent)] focus:ring-offset-2";

/** Sticky-style action row at the bottom of capture forms. */
export function FormActions({
  submitting,
  submitLabel = "Save",
  submittingLabel = "Saving…",
  cancelHref,
}: {
  submitting: boolean;
  submitLabel?: string;
  submittingLabel?: string;
  cancelHref: string;
}) {
  return (
    <div className="flex flex-col-reverse gap-3 border-t border-[var(--lf-border)] pt-5 sm:flex-row sm:items-center sm:justify-end">
      <Link href={cancelHref} className={btnSecondaryClass}>
        Cancel
      </Link>
      <button type="submit" disabled={submitting} className={btnPrimaryClass}>
        {submitting ? (
          <>
            <svg className="h-4 w-4 animate-spin" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
            </svg>
            {submittingLabel}
          </>
        ) : (
          <>
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
            </svg>
            {submitLabel}
          </>
        )}
      </button>
    </div>
  );
}

export function LoadingSpinner({ size = "sm" }: { size?: "sm" | "md" | "lg" }) {
  const sizeClasses = {
    sm: "h-4 w-4",
    md: "h-6 w-6", 
    lg: "h-8 w-8"
  };

  return (
    <svg 
      className={`${sizeClasses[size]} animate-spin text-current`} 
      fill="none" 
      viewBox="0 0 24 24"
    >
      <circle 
        className="opacity-25" 
        cx="12" 
        cy="12" 
        r="10" 
        stroke="currentColor" 
        strokeWidth="4"
      />
      <path 
        className="opacity-75" 
        fill="currentColor" 
        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
      />
    </svg>
  );
}

export function LoadingDots() {
  return (
    <div className="flex items-center gap-1">
      <div className="h-2 w-2 rounded-full bg-current animate-pulse"></div>
      <div className="h-2 w-2 rounded-full bg-current animate-pulse" style={{ animationDelay: '0.2s' }}></div>
      <div className="h-2 w-2 rounded-full bg-current animate-pulse" style={{ animationDelay: '0.4s' }}></div>
    </div>
  );
}
