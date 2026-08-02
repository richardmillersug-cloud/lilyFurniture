"use client";

import { useCompany } from "@/components/providers/company-provider";
import {
  LILLY_COMPANY,
  LILLY_LOGO_SRC,
  lillyContactLine,
} from "@/lib/brand/lilly-receipt-company";

/**
 * Company emblem + letterhead for printable invoices and receipts.
 * Uses a plain <img> so the logo renders reliably in browser print / Save as PDF.
 */
export function PrintEmblemHeader({
  documentTitle,
  className = "",
}: {
  documentTitle: string;
  className?: string;
}) {
  const { refreshKey } = useCompany();

  return (
    <header
      className={`relative z-[1] border-b border-[var(--lf-border)] pb-4 text-center ${className}`}
    >
      <div className="mx-auto flex flex-col items-center gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          key={`${LILLY_LOGO_SRC}-${refreshKey}`}
          src={LILLY_LOGO_SRC}
          alt={`${LILLY_COMPANY.name} emblem`}
          className="h-24 w-24 object-contain print:h-20 print:w-20"
        />
        <div>
          <p className="font-[family-name:var(--font-display)] text-2xl tracking-tight text-[var(--lf-ink)]">
            {LILLY_COMPANY.name}
          </p>
          <p className="mt-0.5 text-[10px] italic text-[var(--lf-muted)] sm:text-xs">
            {LILLY_COMPANY.slogan}
          </p>
          <p className="mx-auto mt-2 max-w-xl text-[10px] leading-snug text-[var(--lf-muted)] sm:text-[11px]">
            {LILLY_COMPANY.tagline}
          </p>
          <p className="mt-2 text-xs font-medium text-[var(--lf-ink)]">
            {LILLY_COMPANY.location}
          </p>
          <p className="mt-0.5 text-xs text-[var(--lf-ink)]">
            {lillyContactLine()}
          </p>
          <p className="mt-3 text-xs uppercase tracking-[0.2em] text-[var(--lf-muted)]">
            {documentTitle}
          </p>
        </div>
      </div>
    </header>
  );
}
