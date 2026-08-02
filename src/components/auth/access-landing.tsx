"use client";

import Image from "next/image";
import Link from "next/link";
import { CompanyLogo } from "@/components/brand/company-logo";
import { LoginForm } from "@/components/auth/login-form";
import { useCompany } from "@/components/providers/company-provider";
import { getAppEnvironment } from "@/lib/firebase/config";
import {
  LILLY_COMPANY,
  LILLY_LOGO_MARK_SRC,
} from "@/lib/brand/lilly-receipt-company";
import { SofaIcon } from "@/components/ui/primitives";

const FEATURE_GRID = [
  { title: "Inventory Management", desc: "Track stock levels and movements" },
  { title: "Sales & Quotations", desc: "Manage orders and pricing" },
  {
    title: "Payment Processing",
    desc: "Receipts, transactions & installment plans for customers and suppliers",
  },
  { title: "Audit & Reports", desc: "Comprehensive activity logs" },
];

/** Split showcase + login layout used on `/` and `/login`. */
export function AccessLanding() {
  const env = getAppEnvironment();
  const { companyName } = useCompany();

  return (
    <main className="relative flex min-h-screen flex-col overflow-hidden">
      <section className="grid flex-1 grid-cols-1 lg:grid-cols-2">
        <div className="showcase-surface relative flex min-h-[46vh] flex-col justify-between overflow-hidden px-8 py-10 sm:px-12 lg:min-h-screen lg:px-16 lg:py-14">
          <div className="relative z-10 flex items-center justify-between animate-slideIn">
            <Link href="/login" className="text-sm font-medium uppercase tracking-[0.2em] text-[var(--lf-ink)]">
              {companyName}
            </Link>
            <span className="rounded-full border border-[var(--lf-showcase-border)] bg-white/40 px-3.5 py-1.5 text-xs font-medium uppercase tracking-[0.15em] text-[var(--lf-ink-secondary)]">
              {env}
            </span>
          </div>

          <div className="relative z-10 mx-auto w-full max-w-md animate-fadeUp" suppressHydrationWarning>
            {/* Illustration mark + crisp HTML wordmark (avoids muddy raster lettering). */}
            <div className="flex flex-col items-center text-center">
              <div className="relative aspect-[774/418] w-full max-w-sm">
                <Image
                  src={LILLY_LOGO_MARK_SRC}
                  alt=""
                  fill
                  className="object-contain drop-shadow-[0_16px_32px_rgba(58,40,18,0.28)]"
                  sizes="(min-width: 1024px) 420px, 85vw"
                  priority
                  loading="eager"
                  unoptimized
                />
              </div>
              <h2 className="mt-5 font-[family-name:var(--font-display)] text-4xl font-semibold tracking-[0.18em] text-[var(--lf-ink)] sm:text-5xl">
                LILLY
              </h2>
              <div
                className="mt-2 flex w-full max-w-[14rem] items-center gap-2"
                aria-hidden
              >
                <span className="h-px flex-1 bg-[var(--lf-orange)]" />
                <span className="h-1.5 w-1.5 rotate-45 bg-[var(--lf-orange)]" />
                <span className="h-px flex-1 bg-[var(--lf-orange)]" />
              </div>
              <p className="mt-2 font-[family-name:var(--font-display)] text-sm font-semibold tracking-[0.22em] text-[var(--lf-ink)] sm:text-base">
                FURNITURE WORLD
              </p>
              <p className="mt-3 text-xs italic tracking-wide text-[var(--lf-ink-secondary)] sm:text-sm">
                {LILLY_COMPANY.slogan}
              </p>
            </div>
          </div>

          <div className="relative z-10 space-y-5 animate-fadeUp" style={{ animationDelay: "0.2s" }}>
            <p className="max-w-md text-base leading-relaxed text-[var(--lf-showcase-text-muted)] sm:text-lg">
              {LILLY_COMPANY.slogan} — {LILLY_COMPANY.location}. {LILLY_COMPANY.tagline}
            </p>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {FEATURE_GRID.map((feature, index) => (
                <div
                  key={feature.title}
                  className="card-hover rounded-xl border border-[var(--lf-border)] bg-[var(--lf-cream)] p-5 text-center shadow-[var(--shadow-soft)] animate-fadeUp"
                  style={{ animationDelay: `${index * 0.1}s` }}
                >
                  <div className="mx-auto mb-3 h-9 w-9 rounded-full btn-gradient-warm opacity-90 flex items-center justify-center">
                    <SofaIcon className="h-[18px] w-[18px] text-white" />
                  </div>
                  <h3 className="font-medium text-[var(--lf-ink)] mb-1 text-sm">{feature.title}</h3>
                  <p className="text-xs text-[var(--lf-muted)]">{feature.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="relative flex flex-col overflow-hidden bg-[var(--lf-page)]">
          <div aria-hidden className="pointer-events-none absolute inset-0 gradient-hero" />
          <div className="pointer-events-none absolute inset-0 overflow-hidden">
            <div className="absolute top-1/4 right-1/5 h-56 w-56 rounded-full blur-3xl bg-[var(--lf-orange)]/[0.08]"></div>
            <div className="absolute bottom-1/4 left-1/5 h-40 w-40 rounded-full blur-3xl bg-[var(--lf-accent-soft)]/[0.10]"></div>
          </div>

          <header className="relative z-10 flex items-center justify-end px-8 py-8 sm:px-12 lg:px-16">
            <div className="animate-fadeIn" style={{ animationDelay: "0.3s" }}>
              <CompanyLogo href="/login" size="md" />
            </div>
          </header>

          <div className="relative z-10 flex flex-1 flex-col justify-center px-8 pb-16 sm:px-12 lg:px-16">
            <div className="w-full max-w-md animate-fadeUp">
              <h1 className="font-[family-name:var(--font-display)] text-3xl font-medium leading-[1.05] tracking-tight text-[var(--lf-ink)] sm:text-4xl">
                Welcome back
              </h1>

              <div className="mt-6 animate-fadeUp" style={{ animationDelay: "0.25s" }}>
                <LoginForm />
              </div>

              <div
                className="mt-5 flex items-center justify-center gap-2 text-sm text-[var(--lf-muted)] animate-fadeUp"
                style={{ animationDelay: "0.35s" }}
              >
                <span>First time setting up the system?</span>
                <Link
                  href="/setup"
                  className="font-medium text-[var(--lf-accent)] hover:text-[var(--lf-accent-dark)] transition-colors inline-flex items-center gap-1"
                >
                  First-time Setup
                  <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7l5 5m0 0l-5 5m5-5H6" />
                  </svg>
                </Link>
              </div>

              <div className="mt-6 animate-fadeUp" style={{ animationDelay: "0.45s" }}>
                <div className="rounded-xl border border-[var(--lf-border)] bg-[var(--lf-cream)] p-4 shadow-[var(--shadow-soft)]">
                  <p className="text-sm text-[var(--lf-muted)] leading-relaxed">
                    <span className="font-medium text-[var(--lf-ink)]">Secure Access:</span> No public
                    sign-up. {companyName} staff accounts are created and managed by Super Admins only.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
