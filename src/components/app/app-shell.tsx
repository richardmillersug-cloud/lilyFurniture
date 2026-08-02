"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/providers/auth-provider";
import { CompanyLogo } from "@/components/brand/company-logo";
import { getNavSectionsForRole, resolvePrimaryNavRole } from "@/lib/navigation";
import { ROLE_DEFINITIONS, type RoleKey } from "@/lib/auth/permissions";

const NAV_ICON_PATHS: Record<string, React.ReactNode> = {
  "/dashboard": (
    <>
      <rect x="3.75" y="3.75" width="7" height="7" rx="1.4" />
      <rect x="13.25" y="3.75" width="7" height="7" rx="1.4" />
      <rect x="3.75" y="13.25" width="7" height="7" rx="1.4" />
      <rect x="13.25" y="13.25" width="7" height="7" rx="1.4" />
    </>
  ),
  "/reports": (
    <>
      <rect x="4" y="12" width="3.5" height="8" rx="0.75" />
      <rect x="10.25" y="6" width="3.5" height="14" rx="0.75" />
      <rect x="16.5" y="9" width="3.5" height="11" rx="0.75" />
    </>
  ),
  "/customers": (
    <>
      <circle cx="9" cy="8" r="3" />
      <path d="M3.5 20c0-3.5 2.5-6 5.5-6s5.5 2.5 5.5 6" />
      <circle cx="17" cy="9" r="2.3" />
      <path d="M14.8 20c.2-2.6 1.8-4.6 4-4.9" />
    </>
  ),
  "/quotations": (
    <>
      <path d="M7 3.5h7l4 4V20a1 1 0 01-1 1H7a1 1 0 01-1-1V4.5a1 1 0 011-1z" />
      <path d="M14 3.5V8h4" />
      <path d="M8.5 12h7M8.5 15.5h7M8.5 19h4" />
    </>
  ),
  "/proforma-invoices": (
    <>
      <path d="M8 3.5h6.5l4 4V17a1 1 0 01-1 1H8a1 1 0 01-1-1V4.5a1 1 0 011-1z" />
      <path d="M14.5 3.5V7.5h4" />
      <path d="M5.5 7.5v13a1 1 0 001 1h9" />
    </>
  ),
  "/sales-orders": (
    <>
      <path d="M6 8h12l1 12a1 1 0 01-1 1H6a1 1 0 01-1-1L6 8z" />
      <path d="M9 8V6a3 3 0 016 0v2" />
    </>
  ),
  "/workshop": (
    <>
      <path d="M4 20h16" />
      <path d="M7 20V10l5-5 5 5v10" />
      <path d="M10 20v-5h4v5" />
    </>
  ),
  "/progress": (
    <>
      <path d="M4 7h16M4 12h16M4 17h10" />
      <path d="M16 15l2 2 3-4" />
    </>
  ),
  "/tracking": (
    <>
      <path d="M4 7h16M4 12h16M4 17h10" />
      <path d="M16 15l2 2 3-4" />
    </>
  ),
  "/order-queue": (
    <>
      <path d="M4 7h16M4 12h16M4 17h10" />
      <path d="M16 15l2 2 3-4" />
    </>
  ),
  "/orders": (
    <>
      <path d="M6 8h12l1 12a1 1 0 01-1 1H6a1 1 0 01-1-1L6 8z" />
      <path d="M9 8V6a3 3 0 016 0v2" />
      <path d="M9.5 13h5M9.5 16h3.5" />
    </>
  ),
  "/payments": (
    <>
      <circle cx="12" cy="12" r="8.25" />
      <path d="M12 7.5v9M9.5 15c0 1.1 1.1 2 2.5 2s2.5-.9 2.5-2-1.1-2-2.5-2-2.5-.9-2.5-2 1.1-2 2.5-2 2.5.9 2.5 2" />
    </>
  ),
  "/close-cash": (
    <>
      <rect x="4" y="5" width="16" height="14" rx="1.5" />
      <path d="M4 9h16" />
      <path d="M8 13h3M13.5 13h2.5" />
      <path d="M15.5 16.5l1.2 1.2 2.3-2.4" />
    </>
  ),
  "/receipts": (
    <>
      <path d="M6 3.5h12v17l-2-1.3-2 1.3-2-1.3-2 1.3-2-1.3-2 1.3v-17z" />
      <path d="M9 8h6M9 11.5h6M9 15h4" />
    </>
  ),
  "/installment-plans": (
    <>
      <rect x="3.5" y="5" width="17" height="14" rx="1.6" />
      <path d="M3.5 9.5h17" />
      <path d="M7 14h2M11.5 14h2M16 14h1.5" />
    </>
  ),
  "/suppliers": (
    <>
      <path d="M3.5 19.5V9l4-4h9l4 4v10.5" />
      <path d="M3.5 19.5h17" />
      <path d="M8 19.5v-6h3v6M13 19.5v-4h3v4" />
      <path d="M9.5 9h5" />
    </>
  ),
  "/purchases": (
    <>
      <path d="M6 6h14l-1.5 8H7.5L6 6z" />
      <path d="M6 6L5 3H3" />
      <circle cx="9" cy="19" r="1.4" />
      <circle cx="17" cy="19" r="1.4" />
    </>
  ),
  "/products": (
    <>
      <path d="M12 3.5l7.5 4.3v8.4L12 20.5l-7.5-4.3V7.8L12 3.5z" />
      <path d="M12 12l7.5-4.2M12 12v8.5M12 12L4.5 7.8" />
    </>
  ),
  "/categories": (
    <>
      <path d="M11 4h5.5L20 7.5V13l-8.5 8.5a1.5 1.5 0 01-2.1 0l-5.4-5.4a1.5 1.5 0 010-2.1L11 4z" />
      <circle cx="15" cy="8" r="1.3" fill="currentColor" stroke="none" />
    </>
  ),
  "/inventory": (
    <>
      <rect x="3.5" y="6" width="17" height="4" rx="1" />
      <path d="M4.5 10v9a1 1 0 001 1h13a1 1 0 001-1v-9" />
      <path d="M10 14h4" />
    </>
  ),
  "/inventory/raw-materials": (
    <>
      <path d="M4 7h16v3H4z" />
      <path d="M6 10v8M10 10v8M14 10v8M18 10v8" />
      <path d="M5 18h14" />
    </>
  ),
  "/inventory/finished-goods": (
    <>
      <path d="M12 3.5l7.5 4.3v8.4L12 20.5l-7.5-4.3V7.8L12 3.5z" />
      <path d="M12 12v8.5" />
    </>
  ),
  "/sales": (
    <>
      <path d="M4 7h13l1.5 8H6.5L4 7z" />
      <path d="M4 7L3 4H2" />
      <circle cx="9" cy="19" r="1.4" />
      <circle cx="16.5" cy="19" r="1.4" />
      <path d="M14 4v4M12 6h4" />
    </>
  ),
  "/stock-transactions": (
    <>
      <path d="M4 8h13M17 8l-3-3M17 8l-3 3" />
      <path d="M20 16H7M7 16l3-3M7 16l3 3" />
    </>
  ),
  "/branches": (
    <>
      <path d="M12 21s7-6.2 7-11a7 7 0 10-14 0c0 4.8 7 11 7 11z" />
      <circle cx="12" cy="10" r="2.5" />
    </>
  ),
  "/users": (
    <>
      <circle cx="10" cy="8" r="3.2" />
      <path d="M4 20c0-3.6 2.7-6.2 6-6.2s6 2.6 6 6.2" />
      <path d="M18 8v4M16 10h4" />
    </>
  ),
  "/roles": (
    <>
      <path d="M12 3l7 3v5c0 5-3 8.5-7 10-4-1.5-7-5-7-10V6l7-3z" />
      <path d="M9.5 12l1.8 1.8L15 10" />
    </>
  ),
  "/permissions": (
    <>
      <circle cx="8" cy="15" r="3.2" />
      <path d="M10.3 12.7L18 5m0 0v3.5M18 5h-3.5" />
    </>
  ),
  "/settings": (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 3v2.2M12 18.8V21M4.2 12H2M22 12h-2.2M5.6 5.6l1.6 1.6M18.4 18.4l-1.6-1.6M5.6 18.4l1.6-1.6M18.4 5.6l-1.6 1.6" />
    </>
  ),
  "/audit-logs": (
    <>
      <rect x="5" y="4" width="14" height="17" rx="1.5" />
      <path d="M9 3.5h6v2H9v-2z" />
      <path d="M8.5 10h7M8.5 13.5h7M8.5 17h4" />
    </>
  ),
  "/profile": (
    <>
      <circle cx="12" cy="8.5" r="3.3" />
      <path d="M5.5 20c0-3.6 2.9-6.3 6.5-6.3s6.5 2.7 6.5 6.3" />
    </>
  ),
};

function NavIcon({ href }: { href: string }) {
  const paths = NAV_ICON_PATHS[href];
  if (!paths) return null;
  return (
    <svg
      className="h-6 w-6 shrink-0"
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {paths}
    </svg>
  );
}

function NavLink({
  href,
  label,
  onNavigate,
  collapsed = false,
}: {
  href: string;
  label: string;
  onNavigate?: () => void;
  collapsed?: boolean;
}) {
  const pathname = usePathname();
  const active =
    pathname === href || (href !== "/dashboard" && pathname.startsWith(href));

  return (
    <Link
      href={href}
      onClick={onNavigate}
      title={collapsed ? label : undefined}
      aria-label={label}
      className={`group relative flex items-center rounded-xl text-base font-medium transition-all duration-200 ${
        collapsed ? "justify-center px-2 py-3" : "gap-3 px-4 py-3"
      } ${
        active
          ? "sidebar-item-active text-[var(--lf-accent-dark)]"
          : "text-white/90 hover:bg-white/[0.06] hover:text-white"
      }`}
    >
      <span
        className={
          active
            ? "text-[var(--lf-accent-dark)]"
            : "text-white/90 group-hover:text-white"
        }
      >
        <NavIcon href={href} />
      </span>
      {!collapsed ? <span className="truncate">{label}</span> : null}
      {!collapsed && !active ? (
        <div className="absolute inset-y-0 right-3 flex items-center opacity-0 transition-opacity group-hover:opacity-100">
          <div className="h-1.5 w-1.5 rounded-full bg-[var(--lf-sidebar-glow)]" />
        </div>
      ) : null}
    </Link>
  );
}

function CollapseIcon({ collapsed }: { collapsed: boolean }) {
  return (
    <svg
      className="h-4 w-4"
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={2}
      aria-hidden
    >
      {collapsed ? (
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M13 5l7 7-7 7M5 5l7 7-7 7"
        />
      ) : (
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M11 19l-7-7 7-7M19 19l-7-7 7-7"
        />
      )}
    </svg>
  );
}

export function AppSidebar({
  open,
  onClose,
  collapsed,
  onToggleCollapse,
}: {
  open: boolean;
  onClose: () => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
}) {
  const { can, profile } = useAuth();

  const primaryRole =
    resolvePrimaryNavRole(profile?.roles) ??
    (profile?.roles?.[0] as RoleKey | undefined);

  const sections = getNavSectionsForRole(profile?.roles, can).map(
    (section) => ({
      ...section,
      items: section.items.map((item) => ({
        ...item,
        label:
          (primaryRole && item.labelByRole?.[primaryRole]) || item.label,
      })),
    }),
  );

  const roleLabel = primaryRole
    ? (ROLE_DEFINITIONS[primaryRole]?.name ?? primaryRole)
    : "Staff";

  return (
    <>
      <div
        className={`fixed inset-0 z-40 bg-black/40 backdrop-blur-sm transition-all duration-300 lg:hidden print:hidden ${
          open ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
        onClick={onClose}
        aria-hidden
      />
      <aside
        className={`sidebar-surface fixed inset-y-0 left-0 z-50 flex h-dvh shrink-0 flex-col border-r border-[var(--lf-sidebar-border)] transition-[width,transform] duration-300 ease-out lg:relative lg:inset-auto lg:h-full lg:translate-x-0 print:hidden ${
          collapsed ? "lg:w-[4.5rem]" : "lg:w-72"
        } w-72 sm:w-80 ${
          open ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        }`}
      >
        <div
          className={`relative border-b border-[var(--lf-sidebar-line)] ${
            collapsed ? "px-2 py-4" : "px-6 py-6"
          }`}
        >
          <CompanyLogo
            href="/dashboard"
            size={collapsed ? "sm" : "lg"}
            onClick={onClose}
            variant="dark"
            showName={!collapsed}
            boxClassName={collapsed ? "h-10 w-10" : "h-16 w-16"}
            textClassName="text-lg"
            className={collapsed ? "justify-center" : undefined}
          />
          {!collapsed ? (
            <div className="mt-3 flex items-center gap-2">
              <div className="h-1.5 w-1.5 rounded-full bg-[var(--lf-sidebar-glow)] shadow-[0_0_8px_rgba(245,158,11,0.7)]" />
              <p className="text-xs font-medium uppercase tracking-[0.15em] text-white">
                {roleLabel}
              </p>
            </div>
          ) : null}
        </div>

        <nav className="relative flex-1 overflow-y-auto overflow-x-hidden px-2 py-4 scrollbar-thin sm:px-3">
          <div className="space-y-1">
            {sections.flatMap((section) =>
              section.items.map((item) => (
                <NavLink
                  key={item.href}
                  href={item.href}
                  label={item.label}
                  onNavigate={onClose}
                  collapsed={collapsed}
                />
              )),
            )}
          </div>
        </nav>

        <div
          className={`relative border-t border-[var(--lf-sidebar-line)] ${
            collapsed ? "p-2" : "p-4"
          }`}
        >
          <button
            type="button"
            onClick={onToggleCollapse}
            className="mb-2 hidden w-full items-center justify-center gap-2 rounded-xl border border-[var(--lf-sidebar-border)] bg-white/[0.06] px-3 py-2.5 text-xs font-semibold uppercase tracking-wide text-white/90 transition hover:bg-white/[0.1] lg:flex"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            <CollapseIcon collapsed={collapsed} />
            {!collapsed ? <span>Collapse</span> : null}
          </button>
          {!collapsed ? (
            <div className="rounded-xl border border-[var(--lf-sidebar-border)] bg-white/[0.04] p-3 text-center shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
              <p className="text-xs font-medium text-[var(--lf-sidebar-text-muted)]">
                Lilly Furniture Operations
              </p>
            </div>
          ) : null}
        </div>
      </aside>
    </>
  );
}

export function AppTopbar({
  onMenu,
  collapsed,
  onToggleCollapse,
}: {
  onMenu: () => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
}) {
  const { profile, user, signOut } = useAuth();
  const router = useRouter();

  return (
    <header className="sticky top-0 z-30 shrink-0 border-b border-[var(--lf-border)] bg-white/90 backdrop-blur-xl shadow-[var(--shadow-soft)] print:hidden">
      <div className="flex items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={onMenu}
            className="group rounded-xl border border-[var(--lf-border)] bg-[var(--lf-cream)] px-4 py-2.5 text-sm font-medium text-[var(--lf-ink)] shadow-[var(--shadow-soft)] transition-all duration-200 hover:border-[var(--lf-accent-dark)] hover:shadow-[var(--shadow-medium)] lg:hidden"
          >
            <span className="flex items-center gap-2">
              <svg
                className="h-4 w-4 transition-transform group-hover:rotate-90"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M4 6h16M4 12h16M4 18h16"
                />
              </svg>
              Menu
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleCollapse}
            className="group hidden rounded-xl border border-[var(--lf-border)] bg-[var(--lf-cream)] px-3 py-2.5 text-sm font-medium text-[var(--lf-ink)] shadow-[var(--shadow-soft)] transition-all duration-200 hover:border-[var(--lf-accent-dark)] hover:shadow-[var(--shadow-medium)] lg:inline-flex"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            <CollapseIcon collapsed={collapsed} />
          </button>

          <div className="lg:hidden">
            <CompanyLogo href="/dashboard" size="sm" showName={false} />
          </div>

          <div className="hidden lg:flex lg:items-center lg:gap-3">
            <div className="h-1.5 w-1.5 rounded-full btn-gradient-brand" />
            <span className="text-sm font-medium uppercase tracking-[0.1em] text-[var(--lf-accent-dark)]">
              Operations Console
            </span>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2 sm:gap-4">
          <Link
            href="/profile"
            className="group flex items-center gap-2 rounded-xl border border-[var(--lf-border)] bg-[var(--lf-cream)] px-2.5 py-2.5 shadow-[var(--shadow-soft)] transition-all duration-200 hover:border-[var(--lf-accent-dark)] hover:shadow-[var(--shadow-medium)] sm:gap-3 sm:px-4"
          >
            <div className="hidden text-right sm:block">
              <div className="text-sm font-medium text-[var(--lf-ink)] group-hover:text-[var(--lf-accent)]">
                {profile?.displayName || user?.email?.split("@")[0]}
              </div>
              <div className="text-xs capitalize text-[var(--lf-muted)]">
                {profile?.roles?.map((r) => r.replace(/_/g, " ")).join(" · ") ||
                  "User"}
              </div>
            </div>
            <div className="btn-gradient-brand flex h-8 w-8 shrink-0 items-center justify-center rounded-full">
              <span className="text-xs font-bold text-white">
                {(profile?.displayName || user?.email || "U")[0].toUpperCase()}
              </span>
            </div>
          </Link>

          <button
            type="button"
            onClick={() => void signOut().then(() => router.replace("/login"))}
            aria-label="Sign out"
            title="Sign out"
            className="group shrink-0 rounded-xl border border-[var(--lf-border)] bg-[var(--lf-cream)] px-2.5 py-2.5 text-sm font-medium text-[var(--lf-ink)] shadow-[var(--shadow-soft)] transition-all duration-200 hover:border-red-300 hover:bg-red-50/80 hover:text-red-700 hover:shadow-[var(--shadow-medium)] focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2 sm:px-4"
          >
            <span className="flex items-center gap-2">
              <svg
                className="h-4 w-4 shrink-0 transition-transform group-hover:translate-x-0.5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"
                />
              </svg>
              <span className="hidden sm:inline">Sign out</span>
            </span>
          </button>
        </div>
      </div>
    </header>
  );
}

const SIDEBAR_COLLAPSED_KEY = "lf-sidebar-collapsed";

export function AppShell({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(SIDEBAR_COLLAPSED_KEY);
      if (stored === "1") setCollapsed(true);
    } catch {
      /* ignore */
    }
  }, []);

  function toggleCollapse() {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIDEBAR_COLLAPSED_KEY, next ? "1" : "0");
      } catch {
        /* ignore */
      }
      return next;
    });
  }

  return (
    <div className="flex h-dvh overflow-hidden bg-[var(--lf-page)] print:h-auto print:overflow-visible">
      <AppSidebar
        open={open}
        onClose={() => setOpen(false)}
        collapsed={collapsed}
        onToggleCollapse={toggleCollapse}
      />
      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-[var(--lf-page)] print:overflow-visible">
        <AppTopbar
          onMenu={() => setOpen(true)}
          collapsed={collapsed}
          onToggleCollapse={toggleCollapse}
        />
        <main className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-[var(--lf-page)] px-4 py-6 sm:px-6 sm:py-8 lg:px-10 lg:py-10 xl:px-16 2xl:px-20 print:overflow-visible print:bg-white print:p-0">
          <div className="mx-auto max-w-8xl animate-fadeIn print:max-w-none">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
