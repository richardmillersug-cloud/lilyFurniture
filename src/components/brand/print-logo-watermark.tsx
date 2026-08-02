"use client";

import { LILLY_COMPANY, LILLY_LOGO_SRC } from "@/lib/brand/lilly-receipt-company";

/**
 * Faint centered logo watermark for printable documents.
 * Uses a plain <img> so it appears reliably in browser print / Save as PDF.
 */
export function PrintLogoWatermark({
  className = "",
  opacity = 0.08,
}: {
  className?: string;
  opacity?: number;
}) {
  return (
    <div
      className={`pointer-events-none absolute inset-0 z-0 flex items-center justify-center overflow-hidden ${className}`}
      aria-hidden
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={LILLY_LOGO_SRC}
        alt=""
        className="h-[55%] max-h-[420px] w-auto max-w-[70%] object-contain"
        style={{ opacity }}
      />
      <span className="sr-only">{LILLY_COMPANY.watermark}</span>
    </div>
  );
}
