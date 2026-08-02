"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { SetupForm } from "@/components/setup/setup-form";
import { CompanyLogo } from "@/components/brand/company-logo";
import { checkClientSetupComplete } from "@/lib/auth/bootstrap-client";

export default function SetupPage() {
  const router = useRouter();
  const [checking, setChecking] = useState(true);
  const [blocked, setBlocked] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function check() {
      try {
        const res = await fetch("/api/setup/status");
        const data = (await res.json()) as {
          setupComplete: boolean | null;
        };

        if (data.setupComplete === true) {
          if (!cancelled) {
            setBlocked(true);
            router.replace("/login");
          }
          return;
        }

        if (data.setupComplete === null) {
          const complete = await checkClientSetupComplete();
          if (complete && !cancelled) {
            setBlocked(true);
            router.replace("/login");
            return;
          }
        }
      } catch {
        try {
          const complete = await checkClientSetupComplete();
          if (complete && !cancelled) {
            setBlocked(true);
            router.replace("/login");
            return;
          }
        } catch {
          // Firestore may not be readable yet before Auth — allow setup UI
        }
      } finally {
        if (!cancelled) setChecking(false);
      }
    }

    void check();
    return () => {
      cancelled = true;
    };
  }, [router]);

  if (checking || blocked) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[var(--lf-cream)] text-[var(--lf-muted)]">
        Checking setup status…
      </main>
    );
  }

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden px-6 py-16">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 gradient-hero"
      />
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute top-1/3 left-1/6 h-48 w-48 rounded-full blur-3xl bg-[var(--lf-accent)]/[0.07]"></div>
        <div className="absolute bottom-1/4 right-1/6 h-40 w-40 rounded-full blur-3xl bg-[var(--lf-accent-soft)]/[0.10]"></div>
      </div>
      <div className="relative w-full max-w-2xl animate-fadeUp">
        <div className="text-center mb-10">
          <div className="mb-6 flex justify-center">
            <CompanyLogo size="lg" />
          </div>
          <h1 className="mb-3 text-2xl font-medium text-[var(--lf-ink)] lg:text-3xl">
            First-time Super Admin Setup
          </h1>
          <p className="mx-auto max-w-md text-sm leading-relaxed text-[var(--lf-muted)] lg:text-base">
            Create the initial Super Admin to manage users, roles, permissions,
            company settings, reports, and audit logs.
          </p>
        </div>
        <SetupForm />
      </div>
    </main>
  );
}
