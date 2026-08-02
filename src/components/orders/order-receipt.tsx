"use client";

import { PrintLogoWatermark } from "@/components/brand/print-logo-watermark";
import {
  LILLY_COMPANY,
  LILLY_LOGO_SRC,
  lillyContactLine,
} from "@/lib/brand/lilly-receipt-company";
import type { ReceiptPrintSize } from "@/lib/print/receipt-print-size";
import type { SalesOrderDoc } from "@/types/firestore";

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
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, "0");
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  return `${dd}/${mm}/${now.getFullYear()}`;
}

function documentMeta(order: SalesOrderDoc): {
  badge: string;
  title: string;
} {
  if (order.settlementType === "credit" || order.status === "on_credit") {
    return { badge: "CREDIT INVOICE", title: "Credit invoice" };
  }
  if (
    order.settlementType ||
    order.status === "invoiced" ||
    order.invoiceStatus === "invoiced" ||
    order.invoiceStatus === "on_credit"
  ) {
    return { badge: "INVOICE / RECEIPT", title: "Invoice / receipt" };
  }
  return { badge: "ORDER RECEIPT", title: "Order receipt" };
}

function settlementLabel(order: SalesOrderDoc): string {
  if (order.settlementType === "cash") return "Cash";
  if (order.settlementType === "cashless") return "Cashless";
  if (order.settlementType === "credit") return "On credit";
  if (order.settlementType === "installment") return "Installment";
  return "—";
}

/**
 * Official Lilly Furniture World order / invoice receipt print document.
 */
export function OrderReceipt({
  order,
  printSize = "a4",
}: {
  order: SalesOrderDoc & { id: string };
  /** @deprecated Branding comes from LILLY_COMPANY */
  companyName?: string;
  printSize?: ReceiptPrintSize;
}) {
  const thermal = printSize === "thermal";
  const { badge, title } = documentMeta(order);
  const customerName =
    order.customerSnapshot?.name ||
    (order.isWalkIn ? "Walk-in customer" : order.customerId) ||
    "—";
  const customerPhone = order.customerSnapshot?.phone;
  const customerEmail = order.customerSnapshot?.email;
  const customerAddress = order.customerSnapshot?.address;
  const channel =
    order.orderChannel === "online"
      ? "Online"
      : order.orderChannel === "ground"
        ? "Ground"
        : "Order";
  const items = order.items ?? [];
  const balance = Math.max((order.grandTotal ?? 0) - (order.amountPaid ?? 0), 0);
  const docNo =
    (order.number || order.id).replace(/^(ORD|SO|INV)-?/i, "") || order.number;

  return (
    <article
      className={`lilly-order-receipt relative mx-auto w-full overflow-hidden bg-white ${
        thermal
          ? "max-w-[80mm] px-2 py-3 text-[11px]"
          : "max-w-[780px] px-5 py-6 text-[15px] sm:px-8 sm:py-8 print:max-w-none print:px-6 print:py-4"
      }`}
      style={{ color: accent }}
      data-print-size={printSize}
    >
      {!thermal ? <PrintLogoWatermark opacity={0.06} /> : null}

      <div className="relative z-[1]">
        {/* Letterhead */}
        <header
          className={`border-b-2 pb-3 ${
            thermal
              ? "space-y-2 text-center"
              : "flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between"
          }`}
          style={{ borderColor: accent }}
        >
          <div
            className={
              thermal
                ? "flex flex-col items-center gap-1"
                : "flex min-w-0 flex-1 items-start gap-3"
            }
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={LILLY_LOGO_SRC}
              alt={LILLY_COMPANY.name}
              className={
                thermal
                  ? "h-12 w-14 object-contain"
                  : "h-20 w-24 shrink-0 object-contain sm:h-24 sm:w-28 print:h-20 print:w-24"
              }
            />
            <div className={`min-w-0 ${thermal ? "" : "pt-0.5"}`}>
              <h1
                className={`font-[family-name:var(--font-display)] font-bold tracking-tight text-[var(--lf-ink)] ${
                  thermal ? "text-sm" : "text-xl sm:text-2xl"
                }`}
              >
                {LILLY_COMPANY.legalName}
              </h1>
              <p className={`italic ${thermal ? "text-[9px]" : "mt-0.5 text-[10px] sm:text-xs"}`}>
                {LILLY_COMPANY.slogan}
              </p>
              {!thermal ? (
                <p className="mt-1.5 max-w-md text-[10px] leading-snug sm:text-[11px]">
                  {LILLY_COMPANY.tagline}
                </p>
              ) : null}
              <p
                className={`font-semibold text-[var(--lf-ink)] ${
                  thermal ? "mt-0.5 text-[9px]" : "mt-1.5 text-xs"
                }`}
              >
                {LILLY_COMPANY.location}
              </p>
              <p className={`text-[var(--lf-ink)] ${thermal ? "text-[9px]" : "mt-0.5 text-xs"}`}>
                {lillyContactLine()}
              </p>
              {!thermal ? (
                <p className="mt-0.5 text-[11px] text-[var(--lf-ink)]">
                  {LILLY_COMPANY.email}
                </p>
              ) : null}
            </div>
          </div>

          <div className={thermal ? "text-center" : "shrink-0 text-left sm:text-right"}>
            <div
              className={`inline-block font-bold text-white ${
                thermal
                  ? "px-2 py-0.5 text-[10px] tracking-[0.06em]"
                  : "px-3.5 py-1.5 text-sm tracking-[0.08em]"
              }`}
              style={{ backgroundColor: accent }}
            >
              {badge}
            </div>
            <p className={`font-semibold text-[var(--lf-ink)] ${thermal ? "mt-1 text-[11px]" : "mt-2.5 text-sm"}`}>
              NO.{" "}
              <span className={`font-bold ${thermal ? "text-xs" : "text-base"}`} style={{ color: accent }}>
                {docNo}
              </span>
            </p>
            <p className={`text-[var(--lf-ink)] ${thermal ? "text-[9px]" : "mt-1 text-xs"}`}>
              Date: <span className="font-medium">{formatWhen(order.createdAt)}</span>
            </p>
            <p className={`text-[var(--lf-ink)] ${thermal ? "text-[9px]" : "mt-0.5 text-xs"}`}>
              Order: <span className="font-medium">{order.number || order.id}</span>
            </p>
          </div>
        </header>

        {/* Customer + order meta */}
        <section
          className={`border ${
            thermal
              ? "mt-2 space-y-2 p-2"
              : "mt-5 grid gap-4 p-4 sm:grid-cols-2"
          }`}
          style={{ borderColor: accent }}
        >
          <div>
            <p
              className={`font-bold uppercase tracking-[0.14em] ${
                thermal ? "text-[9px]" : "text-[11px]"
              }`}
              style={{ color: accent }}
            >
              Received from / customer
            </p>
            <p
              className={`font-semibold text-[var(--lf-ink)] ${
                thermal ? "mt-0.5 text-[11px]" : "mt-1.5 text-base"
              }`}
            >
              {customerName}
            </p>
            {customerPhone ? (
              <p className={`text-[var(--lf-ink)] ${thermal ? "text-[9px]" : "mt-0.5 text-sm"}`}>
                Tel: {customerPhone}
              </p>
            ) : null}
            {!thermal && customerEmail ? (
              <p className="mt-0.5 text-sm text-[var(--lf-ink)]">{customerEmail}</p>
            ) : null}
            {!thermal && customerAddress ? (
              <p className="mt-0.5 text-sm text-[var(--lf-ink)]">{customerAddress}</p>
            ) : null}
          </div>
          <div
            className={thermal ? "" : "sm:border-l sm:pl-4"}
            style={thermal ? undefined : { borderColor: `${accent}55` }}
          >
            <p
              className={`font-bold uppercase tracking-[0.14em] ${
                thermal ? "text-[9px]" : "text-[11px]"
              }`}
              style={{ color: accent }}
            >
              Sale details
            </p>
            <p className={`text-[var(--lf-ink)] ${thermal ? "mt-0.5 text-[9px]" : "mt-1.5 text-sm"}`}>
              Document: <span className="font-semibold">{title}</span>
            </p>
            {!thermal ? (
              <>
                <p className="mt-0.5 text-sm text-[var(--lf-ink)]">
                  Channel: {channel}
                  {order.isWalkIn ? " · Walk-in" : ""}
                </p>
                <p className="mt-0.5 text-sm capitalize text-[var(--lf-ink)]">
                  Status: {(order.status || "draft").replace(/_/g, " ")}
                </p>
              </>
            ) : null}
            <p className={`text-[var(--lf-ink)] ${thermal ? "text-[9px]" : "mt-0.5 text-sm"}`}>
              Settlement: {settlementLabel(order)}
            </p>
            {!thermal ? (
              <p className="mt-0.5 text-sm text-[var(--lf-ink)]">
                Currency: Uganda Shillings (UGX)
              </p>
            ) : null}
          </div>
        </section>

        {/* Line items */}
        <section className={thermal ? "mt-2" : "mt-5 overflow-x-auto"}>
          <table
            className={`w-full border-collapse text-left text-[var(--lf-ink)] ${
              thermal ? "text-[10px]" : "text-sm"
            }`}
          >
            <thead>
              <tr style={{ backgroundColor: accent }}>
                {!thermal ? (
                  <th className="px-2.5 py-2.5 text-xs font-bold uppercase tracking-wide text-white">
                    #
                  </th>
                ) : null}
                <th
                  className={`font-bold uppercase tracking-wide text-white ${
                    thermal ? "px-1 py-1 text-[9px]" : "px-2.5 py-2.5 text-xs"
                  }`}
                >
                  Description
                </th>
                <th
                  className={`text-right font-bold uppercase tracking-wide text-white ${
                    thermal ? "px-1 py-1 text-[9px]" : "px-2.5 py-2.5 text-xs"
                  }`}
                >
                  Qty
                </th>
                {!thermal ? (
                  <th className="px-2.5 py-2.5 text-right text-xs font-bold uppercase tracking-wide text-white">
                    Unit price
                  </th>
                ) : null}
                <th
                  className={`text-right font-bold uppercase tracking-wide text-white ${
                    thermal ? "px-1 py-1 text-[9px]" : "px-2.5 py-2.5 text-xs"
                  }`}
                >
                  Amount
                </th>
              </tr>
            </thead>
            <tbody>
              {items.length === 0 ? (
                <tr>
                  <td
                    colSpan={thermal ? 3 : 5}
                    className={`border text-center text-[var(--lf-muted)] ${
                      thermal ? "px-1 py-2" : "px-2.5 py-4"
                    }`}
                    style={{ borderColor: `${accent}40` }}
                  >
                    No line items on this order
                  </td>
                </tr>
              ) : (
                items.map((item, index) => (
                  <tr
                    key={`${item.productId}-${index}`}
                    style={{
                      borderBottom: `1px solid ${accent}35`,
                      backgroundColor: index % 2 === 0 ? "#fff" : `${accent}08`,
                    }}
                  >
                    {!thermal ? (
                      <td className="px-2.5 py-2.5 align-top text-[var(--lf-muted)]">
                        {index + 1}
                      </td>
                    ) : null}
                    <td className={`align-top ${thermal ? "px-1 py-1" : "px-2.5 py-2.5"}`}>
                      <p className="font-medium">{item.description || "Item"}</p>
                      {!thermal && item.imageUrls?.[0] ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={item.imageUrls[0]}
                          alt=""
                          className="mt-2 h-14 w-14 rounded object-cover print:h-12 print:w-12"
                        />
                      ) : null}
                    </td>
                    <td className={`text-right align-top ${thermal ? "px-1 py-1" : "px-2.5 py-2.5"}`}>
                      {item.quantity}
                    </td>
                    {!thermal ? (
                      <td className="px-2.5 py-2.5 text-right align-top">
                        {(item.unitPrice ?? 0).toLocaleString()}
                      </td>
                    ) : null}
                    <td
                      className={`text-right align-top font-semibold ${
                        thermal ? "px-1 py-1" : "px-2.5 py-2.5"
                      }`}
                    >
                      {(item.lineTotal ?? 0).toLocaleString()}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </section>

        {/* Totals */}
        <section className={`flex justify-end ${thermal ? "mt-2" : "mt-5"}`}>
          <div
            className={`w-full space-y-1 text-[var(--lf-ink)] ${
              thermal ? "text-[10px]" : "max-w-xs space-y-1.5 text-sm"
            }`}
          >
            {!thermal ? (
              <div className="flex justify-between gap-6">
                <span>Subtotal</span>
                <span>{formatMoney(order.subtotal)}</span>
              </div>
            ) : null}
            {(order.discountTotal ?? 0) > 0 ? (
              <div className="flex justify-between gap-6">
                <span>Discount</span>
                <span>-{formatMoney(order.discountTotal)}</span>
              </div>
            ) : null}
            {(order.taxTotal ?? 0) > 0 ? (
              <div className="flex justify-between gap-6">
                <span>Tax</span>
                <span>{formatMoney(order.taxTotal)}</span>
              </div>
            ) : null}
            <div className="flex justify-between gap-6">
              <span>Amount paid</span>
              <span className="font-medium">{formatMoney(order.amountPaid)}</span>
            </div>
            <div
              className={`flex justify-between gap-6 border-2 font-bold ${
                thermal ? "px-1.5 py-1 text-[11px]" : "px-3 py-2.5 text-base"
              }`}
              style={{ borderColor: accent, color: accent }}
            >
              <span>Grand total</span>
              <span>{formatMoney(order.grandTotal)}</span>
            </div>
            <div className="flex justify-between gap-6 font-semibold">
              <span>Balance</span>
              <span>Shs. {balance.toLocaleString()}</span>
            </div>
          </div>
        </section>

        {order.notes ? (
          <section className={`text-[var(--lf-ink)] ${thermal ? "mt-2 text-[10px]" : "mt-5 text-sm"}`}>
            <p
              className={`font-bold uppercase tracking-[0.14em] ${
                thermal ? "text-[9px]" : "text-[11px]"
              }`}
              style={{ color: accent }}
            >
              Notes
            </p>
            <p
              className="mt-1 whitespace-pre-wrap border-b border-dotted pb-2"
              style={{ borderColor: accent }}
            >
              {order.notes}
            </p>
          </section>
        ) : null}

        {/* Terms + signature */}
        <section
          className={
            thermal ? "mt-3 space-y-3" : "mt-6 grid gap-6 sm:grid-cols-2"
          }
        >
          {!thermal ? (
            <div className="text-[11px] leading-relaxed text-[var(--lf-ink)]">
              <p className="font-semibold" style={{ color: accent }}>
                Terms
              </p>
              <p className="mt-1">{LILLY_COMPANY.noteCollect}</p>
              <p className="mt-1">{LILLY_COMPANY.noteReturns}</p>
            </div>
          ) : (
            <p className="text-[8px] leading-snug text-[var(--lf-ink)]">
              {LILLY_COMPANY.noteReturns}
            </p>
          )}
          <div className={`text-[var(--lf-ink)] ${thermal ? "text-[10px]" : "text-sm"}`}>
            <p
              className={`border-b border-dotted ${thermal ? "pb-5" : "pb-10"}`}
              style={{ borderColor: accent }}
            >
              Authorized signature
            </p>
            <p className="mt-2 font-semibold">For: {LILLY_COMPANY.legalName}</p>
            {!thermal ? (
              <p className="mt-0.5 text-xs">{LILLY_COMPANY.slogan}</p>
            ) : null}
          </div>
        </section>

        {/* Brand footer */}
        <footer
          className={`mt-4 font-medium text-white ${
            thermal
              ? "space-y-0.5 px-1.5 py-1.5 text-center text-[8px]"
              : "mt-6 flex flex-wrap items-center justify-between gap-3 px-3 py-2.5 text-[11px] sm:text-xs"
          }`}
          style={{ backgroundColor: accent }}
        >
          <div className={`flex items-center gap-2 ${thermal ? "justify-center" : ""}`}>
            {!thermal ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={LILLY_LOGO_SRC}
                alt=""
                className="h-8 w-10 object-contain brightness-0 invert"
              />
            ) : null}
            <span>{LILLY_COMPANY.legalName}</span>
          </div>
          {!thermal ? (
            <>
              <span>
                {LILLY_COMPANY.socialChannels.join(" · ")}{" "}
                {LILLY_COMPANY.socialHandle}
              </span>
              <span>{LILLY_COMPANY.email}</span>
            </>
          ) : (
            <p>{LILLY_COMPANY.slogan}</p>
          )}
        </footer>
      </div>
    </article>
  );
}
