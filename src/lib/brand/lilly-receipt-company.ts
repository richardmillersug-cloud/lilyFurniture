/**
 * Official Lilly Furniture World brand — letterhead, print, and watermark.
 * Contact / location captured from the company receipt and logo materials.
 */
export const LILLY_LOGO_ICON = "/brand/lilly-logo.png";
export const LILLY_LOGO_FULL = "/brand/lilly-logo-full.png";
/** Illustration-only (no wordmark) for login / marketing with crisp HTML type. */
export const LILLY_LOGO_MARK = "/brand/lilly-logo-mark.png";
/** Cache-bust so browsers pick up the official brand mark after replacement. */
export const LILLY_LOGO_SRC = `${LILLY_LOGO_ICON}?v=brand-2026-clean-v4`;
export const LILLY_LOGO_MARK_SRC = `${LILLY_LOGO_MARK}?v=brand-2026-clean-v4`;

export const LILLY_COMPANY = {
  name: "Lilly furniture world",
  legalName: "Lilly Furniture World",
  slogan: "Your Dream Our Creation",
  tagline:
    "Home Interior design, Shop & Partition, Beds, Sofa sets, kitchen cabins, wardrobes, doors, Dining tables, centre tables, display counters and all kinds of furniture.",
  location: "Located at Nateete - Kamanya road",
  phone: "+256 776 111098",
  whatsapp: "+256 750 111098",
  email: "lillyfurnitureworld9@gmail.com",
  socialHandle: "@lillyfurnitureworld",
  socialChannels: ["Instagram", "TikTok", "Facebook"] as const,
  noteCollect:
    "NB. Any item paid for, should be collected within 30days to avoid price changes",
  noteReturns: "Goods once sold are not returnable",
  accent: "#c94a3d",
  watermark: "LILLY FURNITURE WORLD",
  logoIcon: LILLY_LOGO_ICON,
  logoFull: LILLY_LOGO_FULL,
  logoMark: LILLY_LOGO_MARK,
} as const;

/** @deprecated Use LILLY_COMPANY */
export const LILLY_RECEIPT_COMPANY = LILLY_COMPANY;

export function lillyContactLine(): string {
  return `${LILLY_COMPANY.phone} · WhatsApp ${LILLY_COMPANY.whatsapp}`;
}
