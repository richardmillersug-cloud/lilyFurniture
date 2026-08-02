"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/providers/auth-provider";
import type { Permission } from "@/lib/auth/permissions";
import { btnPrimaryClass, btnSecondaryClass } from "@/components/ui/primitives";

export function RequireAuth({ children }: { children: React.ReactNode }) {
  const { user, profile, loading, signOut } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) {
      router.replace("/login");
    }
  }, [loading, user, router]);

  async function backToLogin() {
    try {
      await signOut();
    } finally {
      router.replace("/login");
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center text-[var(--lf-muted)]">
        Loading…
      </div>
    );
  }

  if (!user) return null;

  // Auth account exists but no Firestore staff profile yet (invite incomplete).
  if (!profile) {
    return (
      <div className="mx-auto max-w-lg rounded-lg border border-[var(--lf-border)] bg-[var(--lf-cream)] p-8 text-center">
        <h2 className="font-[family-name:var(--font-display)] text-2xl text-[var(--lf-ink)]">
          Account not set up
        </h2>
        <p className="mt-3 text-sm text-[var(--lf-muted)]">
          Your login works, but no staff profile was found for{" "}
          <span className="font-medium text-[var(--lf-ink)]">
            {user.email || "this account"}
          </span>
          .
        </p>
        <p className="mt-3 text-sm text-[var(--lf-muted)]">
          Ask a Super Admin to open{" "}
          <span className="font-medium text-[var(--lf-ink)]">Users → Invite user</span>{" "}
          with this exact email and the <strong>Cashier</strong> role so you appear
          in the Users list.
        </p>
        <p className="mt-4 text-xs text-[var(--lf-muted)]">
          Seeded cashier login (if using the project seed):{" "}
          <span className="font-medium text-[var(--lf-ink)]">
            cashier@lillyfurniture.com
          </span>
        </p>
        <div className="mt-6 flex justify-center">
          <button type="button" className={btnPrimaryClass} onClick={() => void backToLogin()}>
            Back to login
          </button>
        </div>
      </div>
    );
  }

  if (profile.status !== "active") {
    return (
      <div className="mx-auto max-w-lg rounded-lg border border-[var(--lf-border)] bg-[var(--lf-cream)] p-8 text-center">
        <h2 className="font-[family-name:var(--font-display)] text-2xl text-[var(--lf-ink)]">
          Account inactive
        </h2>
        <p className="mt-3 text-sm text-[var(--lf-muted)]">
          This account is not active. Contact a Super Admin.
        </p>
        <div className="mt-6 flex justify-center">
          <button type="button" className={btnSecondaryClass} onClick={() => void backToLogin()}>
            Back to login
          </button>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}

export function RequirePermission({
  permission,
  anyOf,
  children,
  fallbackHref = "/dashboard",
}: {
  permission?: Permission;
  anyOf?: Permission[];
  children: React.ReactNode;
  fallbackHref?: string;
}) {
  const { can, loading, user } = useAuth();
  const router = useRouter();

  const allowed =
    !permission && !anyOf
      ? true
      : permission
        ? can(permission)
        : (anyOf?.some((p) => can(p)) ?? false);

  useEffect(() => {
    if (!loading && user && !allowed) {
      router.replace(fallbackHref);
    }
  }, [loading, user, allowed, router, fallbackHref]);

  if (loading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center text-[var(--lf-muted)]">
        Checking access…
      </div>
    );
  }

  if (!allowed) {
    return (
      <div className="rounded-lg border border-[var(--lf-border)] bg-[var(--lf-cream)] p-8 text-center">
        <h2 className="font-[family-name:var(--font-display)] text-2xl text-[var(--lf-ink)]">
          Access denied
        </h2>
        <p className="mt-2 text-sm text-[var(--lf-muted)]">
          You do not have permission to view this page.
        </p>
      </div>
    );
  }

  return <>{children}</>;
}
