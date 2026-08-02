"use client";

/**
 * Shared list-page layout pieces matching Sales Orders:
 * PageHeader → dashboard cards → filter grid → table.
 */

export function ListDashboardCards<K extends string>({
  cards,
  counts,
  active,
  onSelect,
}: {
  cards: { key: K; label: string }[];
  counts: Record<K, number>;
  active: K | null;
  onSelect: (key: K | null) => void;
}) {
  // Keep list pages to a consistent 4-card summary strip.
  const visible = cards.slice(0, 4);

  return (
    <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
      {visible.map((card) => {
        const isActive = active === card.key;
        return (
          <button
            key={card.key}
            type="button"
            onClick={() => onSelect(isActive ? null : card.key)}
            className={`rounded-2xl border px-4 py-3.5 text-left transition-all duration-200 ${
              isActive
                ? "border-[var(--lf-accent)] bg-[var(--lf-cream)] shadow-[var(--shadow-medium)] ring-2 ring-[var(--lf-accent-ring)]"
                : "border-[var(--lf-border)] bg-[var(--lf-cream)] shadow-[var(--shadow-soft)] hover:border-[var(--lf-border-strong)] hover:shadow-[var(--shadow-medium)]"
            }`}
          >
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--lf-muted)]">
              {card.label}
            </p>
            <p className="mt-1 font-[family-name:var(--font-display)] text-2xl tabular-nums text-[var(--lf-ink)]">
              {counts[card.key]}
            </p>
          </button>
        );
      })}
    </div>
  );
}

export function ListFilterPanel({ children }: { children: React.ReactNode }) {
  return (
    <div className="mb-4 grid gap-2.5 rounded-xl border border-[var(--lf-border)] bg-[var(--lf-cream)] p-3 shadow-[var(--shadow-soft)] sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-6 [&_label]:gap-1 [&_label]:text-xs [&_label>span:first-child]:text-[11px] [&_label>span:first-child]:font-medium [&_label>span:first-child]:uppercase [&_label>span:first-child]:tracking-wide [&_label>span:first-child]:text-[var(--lf-muted)]">
      {children}
    </div>
  );
}
