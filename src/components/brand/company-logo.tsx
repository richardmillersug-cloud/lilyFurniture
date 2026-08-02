"use client";

import Image from "next/image";
import Link from "next/link";
import { useCompany } from "@/components/providers/company-provider";
import { LILLY_LOGO_MARK_SRC } from "@/lib/brand/lilly-receipt-company";

type CompanyLogoProps = {
  href?: string;
  size?: "sm" | "md" | "lg" | "hero";
  showName?: boolean;
  className?: string;
  onClick?: () => void;
  /** Use "dark" on deep-brown surfaces (e.g. the sidebar) so the wordmark stays legible. */
  variant?: "light" | "dark";
  /** Overrides the logo box size from the `size` preset (e.g. "h-16 w-16"). */
  boxClassName?: string;
  /** Overrides the wordmark text size from the `size` preset (e.g. "text-lg"). */
  textClassName?: string;
};

/** App chrome uses the illustration mark; wordmark is HTML text (clearer than raster letters). */
const STATIC_LOGO_SRC = LILLY_LOGO_MARK_SRC;

const SIZE = {
  sm: { box: "h-9 w-11", text: "text-lg", img: 44 },
  md: { box: "h-11 w-14", text: "text-2xl", img: 56 },
  lg: { box: "h-14 w-[4.5rem]", text: "text-3xl", img: 72 },
  hero: { box: "h-20 w-28 sm:h-24 sm:w-32", text: "text-5xl sm:text-6xl", img: 128 },
} as const;

export function CompanyLogo({
  href,
  size = "md",
  showName = true,
  className = "",
  onClick,
  variant = "light",
  boxClassName,
  textClassName,
}: CompanyLogoProps) {
  const { companyName, refreshKey } = useCompany();
  const s = SIZE[size];
  const boxClass = boxClassName ?? s.box;
  const textClass = textClassName ?? s.text;
  const resolvedLogo = STATIC_LOGO_SRC;
  const isDark = variant === "dark";

  const content = (
    <span className={`inline-flex items-center gap-3 group ${className}`}>
      <span
        className={`relative ${boxClass} shrink-0 overflow-hidden ${
          isDark ? "" : ""
        }`}
      >
        <Image
          key={`${resolvedLogo}-${refreshKey}`}
          src={resolvedLogo}
          alt={`${companyName} logo`}
          fill
          className="object-contain transition-transform duration-300 group-hover:scale-105"
          sizes={`${s.img}px`}
          unoptimized
          priority={size === "hero" || size === "lg"}
        />
      </span>
      {showName ? (
        <span
          className={`font-[family-name:var(--font-display)] tracking-tight transition-colors duration-300 ${textClass} ${
            isDark
              ? "text-[var(--lf-sidebar-text)] group-hover:text-[var(--lf-orange-soft)]"
              : "text-[var(--lf-ink)] group-hover:text-[var(--lf-accent)]"
          }`}
        >
          {companyName}
        </span>
      ) : null}
    </span>
  );

  if (href) {
    return (
      <Link href={href} onClick={onClick} className="inline-flex">
        {content}
      </Link>
    );
  }

  return content;
}
