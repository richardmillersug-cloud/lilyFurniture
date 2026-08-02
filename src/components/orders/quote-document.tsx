"use client";

import { PrintLogoWatermark } from "@/components/brand/print-logo-watermark";
import {
  LILLY_COMPANY,
  LILLY_LOGO_SRC,
  lillyContactLine,
} from "@/lib/brand/lilly-receipt-company";
import type { LineItem } from "@/types/firestore";

const accent = LILLY_COMPANY.accent;

function formatMoney(amount: number | undefined) {
  return `UGX ${(amount ?? 0).toLocaleString()}`;
}

function formatWhen(value: unknown): string {
  if (
    value &&
    typeof value === "object" &&
    "toDate" in value &&
    typeof (value as { toDate: () => Date }).toDate === "function"
  ) {
    const d = (value as { toDate: () => Date }).toDate();
    const dd = String(d.getDate()).padStart(2, "0");
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const yyyy = d.getFullYear();
    return `${dd}/${mm}/${yyyy}`;
  }
  return "—";
}

export type QuoteDocumentData = {
  number: string;
  customerName: string;
  customerPhone?: string;
  customerEmail?: string;
  customerAddress?: string;
  status?: string;
  items?: LineItem[];
  subtotal?: number;
  taxTotal?: number;
  discountTotal?: number;
  grandTotal?: number;
  notes?: string;
  createdAt?: unknown;
  validUntil?: unknown;
  quotationNumber?: string;
};

/**
 * Official Lilly Furniture World quotation / proforma print document.
 */
export function QuoteDocument({
  docType,
  data,
}: {
  docType: "quotation" | "proforma";
  data: QuoteDocumentData;
}) {
  const isQuotation = docType === "quotation";
  const badge = isQuotation ? "QUOTATION" : "PROFORMA";
  const title = isQuotation ? "Quotation" : "Proforma invoice";
  const items = data.items ?? [];
  const docNo = (data.number || "").replace(/^(QUO|PRF|PRO)-?/i, "") || data.number;

  return (
    <article
      className="lilly-quote-doc relative mx-auto w-full max-w-[780px] overflow-hidden bg-white px-5 py-6 text-[15px] sm:px-8 sm:py-8 print:max-w-none print:px-6 print:py-4"
      style={{ color: accent }}
    >
      <PrintLogoWatermark opacity={0.06} />

      <div className="relative z-[1]">
        {/* Letterhead with logos */}
        <header className="flex flex-col gap-4 border-b-2 pb-4 sm:flex-row sm:items-start sm:justify-between"
          style={{ borderColor: accent }}
        >
          <div className="flex min-w-0 flex-1 items-start gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={LILLY_LOGO_SRC}
              alt={LILLY_COMPANY.name}
              className="h-20 w-24 shrink-0 object-contain sm:h-24 sm:w-28 print:h-20 print:w-24"
            />
            <div className="min-w-0 pt-0.5">
              <h1 className="font-[family-name:var(--font-display)] text-xl font-bold tracking-tight text-[var(--lf-ink)] sm:text-2xl">
                {LILLY_COMPANY.legalName}
              </h1>
              <p className="mt-0.5 text-[10px] italic sm:text-xs">
                {LILLY_COMPANY.slogan}
              </p>
              <p className="mt-1.5 max-w-md text-[10px] leading-snug sm:text-[11px]">
                {LILLY_COMPANY.tagline}
              </p>
              <p className="mt-1.5 text-xs font-semibold text-[var(--lf-ink)]">
                {LILLY_COMPANY.location}
              </p>
              <p className="mt-0.5 text-xs text-[var(--lf-ink)]">
                {lillyContactLine()}
              </p>
              <p className="mt-0.5 text-[11px] text-[var(--lf-ink)]">
                {LILLY_COMPANY.email}
              </p>
            </div>
          </div>

          <div className="shrink-0 text-left sm:text-right">
            <div
              className="inline-block px-3.5 py-1.5 text-sm font-bold tracking-[0.12em] text-white"
              style={{ backgroundColor: accent }}
            >
              {badge}
            </div>
            <p className="mt-2.5 text-sm font-semibold text-[var(--lf-ink)]">
              NO.{" "}
              <span className="text-base font-bold" style={{ color: accent }}>
                {docNo}
              </span>
            </p>
            <p className="mt-1 text-xs text-[var(--lf-ink)]">
              Date:{" "}
              <span className="font-medium">{formatWhen(data.createdAt)}</span>
            </p>
            {data.validUntil ? (
              <p className="mt-0.5 text-xs text-[var(--lf-ink)]">
                Valid until:{" "}
                <span className="font-medium">{formatWhen(data.validUntil)}</span>
              </p>
            ) : null}
            {data.quotationNumber ? (
              <p className="mt-0.5 text-xs text-[var(--lf-ink)]">
                Quotation:{" "}
                <span className="font-medium">{data.quotationNumber}</span>
              </p>
            ) : null}
          </div>
        </header>

        {/* Bill to */}
        <section
          className="mt-5 grid gap-4 border p-4 sm:grid-cols-2"
          style={{ borderColor: accent }}
        >
          <div>
            <p
              className="text-[11px] font-bold uppercase tracking-[0.14em]"
              style={{ color: accent }}
            >
              Prepared for
            </p>
            <p className="mt-1.5 text-base font-semibold text-[var(--lf-ink)]">
              {data.customerName || "—"}
            </p>
            {data.customerPhone ? (
              <p className="mt-0.5 text-sm text-[var(--lf-ink)]">
                Tel: {data.customerPhone}
              </p>
            ) : null}
            {data.customerEmail ? (
              <p className="mt-0.5 text-sm text-[var(--lf-ink)]">
                {data.customerEmail}
              </p>
            ) : null}
            {data.customerAddress ? (
              <p className="mt-0.5 text-sm text-[var(--lf-ink)]">
                {data.customerAddress}
              </p>
            ) : null}
          </div>
          <div className="sm:border-l sm:pl-4" style={{ borderColor: `${accent}55` }}>
            <p
              className="text-[11px] font-bold uppercase tracking-[0.14em]"
              style={{ color: accent }}
            >
              Document
            </p>
            <p className="mt-1.5 text-sm text-[var(--lf-ink)]">
              Type: <span className="font-semibold">{title}</span>
            </p>
            <p className="mt-0.5 text-sm capitalize text-[var(--lf-ink)]">
              Status: {data.status || "draft"}
            </p>
            <p className="mt-0.5 text-sm text-[var(--lf-ink)]">
              Currency: Uganda Shillings (UGX)
            </p>
          </div>
        </section>

        {/* Line items */}
        <section className="mt-5 overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm text-[var(--lf-ink)]">
            <thead>
              <tr style={{ backgroundColor: accent }}>
                <th className="px-2.5 py-2.5 text-xs font-bold uppercase tracking-wide text-white">
                  #
                </th>
                <th className="px-2.5 py-2.5 text-xs font-bold uppercase tracking-wide text-white">
                  Description
                </th>
                <th className="px-2.5 py-2.5 text-right text-xs font-bold uppercase tracking-wide text-white">
                  Qty
                </th>
                <th className="px-2.5 py-2.5 text-right text-xs font-bold uppercase tracking-wide text-white">
                  Unit price
                </th>
                <th className="px-2.5 py-2.5 text-right text-xs font-bold uppercase tracking-wide text-white">
                  Amount
                </th>
              </tr>
            </thead>
            <tbody>
              {items.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="border px-2.5 py-4 text-center text-[var(--lf-muted)]"
                    style={{ borderColor: `${accent}40` }}
                  >
                    No line items on this {title.toLowerCase()}
                  </td>
                </tr>
              ) : (
                items.map((item, index) => (
                  <tr
                    key={`${item.productId || item.description}-${index}`}
                    style={{
                      borderBottom: `1px solid ${accent}35`,
                      backgroundColor: index % 2 === 0 ? "#fff" : `${accent}08`,
                    }}
                  >
                    <td className="px-2.5 py-2.5 align-top text-[var(--lf-muted)]">
                      {index + 1}
                    </td>
                    <td className="px-2.5 py-2.5 align-top font-medium">
                      {item.description || "Item"}
                    </td>
                    <td className="px-2.5 py-2.5 text-right align-top">
                      {item.quantity}
                    </td>
                    <td className="px-2.5 py-2.5 text-right align-top">
                      {(item.unitPrice ?? 0).toLocaleString()}
                    </td>
                    <td className="px-2.5 py-2.5 text-right align-top font-semibold">
                      {(item.lineTotal ?? 0).toLocaleString()}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </section>

        {/* Totals */}
        <section className="mt-5 flex justify-end">
          <div className="w-full max-w-xs space-y-1.5 text-sm text-[var(--lf-ink)]">
            <div className="flex justify-between gap-6">
              <span>Subtotal</span>
              <span>{formatMoney(data.subtotal)}</span>
            </div>
            {(data.discountTotal ?? 0) > 0 ? (
              <div className="flex justify-between gap-6">
                <span>Discount</span>
                <span>-{formatMoney(data.discountTotal)}</span>
              </div>
            ) : null}
            {(data.taxTotal ?? 0) > 0 ? (
              <div className="flex justify-between gap-6">
                <span>Tax</span>
                <span>{formatMoney(data.taxTotal)}</span>
              </div>
            ) : null}
            <div
              className="flex justify-between gap-6 border-2 px-3 py-2.5 text-base font-bold"
              style={{ borderColor: accent, color: accent }}
            >
              <span>Grand total</span>
              <span>{formatMoney(data.grandTotal)}</span>
            </div>
          </div>
        </section>

        {data.notes ? (
          <section className="mt-5 text-sm text-[var(--lf-ink)]">
            <p
              className="text-[11px] font-bold uppercase tracking-[0.14em]"
              style={{ color: accent }}
            >
              Notes / terms
            </p>
            <p className="mt-1 whitespace-pre-wrap border-b border-dotted pb-2"
              style={{ borderColor: accent }}
            >
              {data.notes}
            </p>
          </section>
        ) : null}

        {/* Terms + signature */}
        <section className="mt-6 grid gap-6 sm:grid-cols-2">
          <div className="text-[11px] leading-relaxed text-[var(--lf-ink)]">
            <p className="font-semibold" style={{ color: accent }}>
              Terms
            </p>
            <p className="mt-1">{LILLY_COMPANY.noteCollect}</p>
            <p className="mt-1">{LILLY_COMPANY.noteReturns}</p>
            {isQuotation ? (
              <p className="mt-1">
                This quotation is an offer to supply the items listed. Prices may
                change after the validity date.
              </p>
            ) : (
              <p className="mt-1">
                This proforma invoice is a request for payment / confirmation
                before supply. It is not a tax invoice.
              </p>
            )}
          </div>
          <div className="text-sm text-[var(--lf-ink)]">
            <p
              className="border-b border-dotted pb-10"
              style={{ borderColor: accent }}
            >
              Authorized signature
            </p>
            <p className="mt-2 font-semibold">
              For: {LILLY_COMPANY.legalName}
            </p>
            <p className="mt-0.5 text-xs">{LILLY_COMPANY.slogan}</p>
          </div>
        </section>

        {/* Brand footer */}
        <footer
          className="mt-6 flex flex-wrap items-center justify-between gap-3 px-3 py-2.5 text-[11px] font-medium text-white sm:text-xs"
          style={{ backgroundColor: accent }}
        >
          <div className="flex items-center gap-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={LILLY_LOGO_SRC}
              alt=""
              className="h-8 w-10 object-contain brightness-0 invert"
            />
            <span>{LILLY_COMPANY.legalName}</span>
          </div>
          <span>
            {LILLY_COMPANY.socialChannels.join(" · ")}{" "}
            {LILLY_COMPANY.socialHandle}
          </span>
          <span>{LILLY_COMPANY.email}</span>
        </footer>
      </div>
    </article>
  );
}
