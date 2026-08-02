"use client";

import {
  ROLE_DEFINITIONS,
  ROLE_KEYS,
  type RoleKey,
} from "@/lib/auth/permissions";

export function RoleMultiSelect({
  selected,
  onChange,
  assignableRoles,
  error,
}: {
  selected: RoleKey[];
  onChange: (roles: RoleKey[]) => void;
  /** Roles the current user is allowed to assign. Defaults to all ROLE_KEYS. */
  assignableRoles?: RoleKey[];
  error?: string | null;
}) {
  const options = assignableRoles ?? [...ROLE_KEYS];

  function toggle(role: RoleKey) {
    onChange(
      selected.includes(role)
        ? selected.filter((r) => r !== role)
        : [...selected, role],
    );
  }

  return (
    <div>
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {options.map((role) => {
          const active = selected.includes(role);
          return (
            <button
              key={role}
              type="button"
              onClick={() => toggle(role)}
              aria-pressed={active}
              className={`group flex items-start gap-3 rounded-xl border p-3.5 text-left transition-all duration-200 ${
                active
                  ? "btn-gradient-brand border-transparent text-white shadow-[var(--shadow-medium)]"
                  : "border-[var(--lf-border)] bg-white hover:border-[var(--lf-accent)]/40 hover:shadow-[var(--shadow-soft)]"
              }`}
            >
              <span
                className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition-colors ${
                  active
                    ? "border-white bg-white/20"
                    : "border-[var(--lf-border-strong)] bg-white"
                }`}
              >
                {active ? (
                  <svg
                    className="h-3 w-3 text-white"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={3}
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M4.5 12.75l6 6 9-13.5"
                    />
                  </svg>
                ) : null}
              </span>
              <span className="min-w-0 flex-1">
                <span
                  className={`block text-sm font-semibold ${
                    active ? "text-white" : "text-[var(--lf-ink)]"
                  }`}
                >
                  {ROLE_DEFINITIONS[role].name}
                </span>
                <span
                  className={`block text-xs leading-relaxed ${
                    active ? "text-white/85" : "text-[var(--lf-muted)]"
                  }`}
                >
                  {ROLE_DEFINITIONS[role].description}
                </span>
              </span>
            </button>
          );
        })}
      </div>
      {error ? (
        <span className="mt-2 flex items-center gap-1.5 text-xs font-medium text-[var(--lf-error)]">
          {error}
        </span>
      ) : null}
    </div>
  );
}
