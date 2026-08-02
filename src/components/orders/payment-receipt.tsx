"use client";

import { PrintLogoWatermark } from "@/components/brand/print-logo-watermark";
import {
  LILLY_COMPANY,
  LILLY_LOGO_SRC,
  lillyContactLine,
} from "@/lib/brand/lilly-receipt-company";
import { amountInWords } from "@/lib/format/amount-in-words";
import type { ReceiptPrintSize } from "@/lib/print/receipt-print-size";
import type {
  PaymentDoc,
  PaymentMethod,
  ReceiptDoc,
  SalesOrderDoc,
} from "@/types/firestore";

const accent = LILLY_COMPANY.accent;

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
    return `${dd} / ${mm} / ${yyyy}`;
  }
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, "0");
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  return `${dd} / ${mm} / ${now.getFullYear()}`;
}

function methodLabel(method?: PaymentMethod | string): string {
  if (!method) return "Cash";
  return String(method).replace(/_/g, " ");
}

export function PaymentReceipt({
  receipt,
  order,
  payment,
  printSize = "a4",
}: {
  receipt: ReceiptDoc & { id: string };
  order?: (SalesOrderDoc & { id: string }) | null;
  payment?: (PaymentDoc & { id: string }) | null;
  printSize?: ReceiptPrintSize;
}) {
  const thermal = printSize === "thermal";
  const customerName =
    order?.customerSnapshot?.name ||
    (order?.isWalkIn ? "Walk-in customer" : null) ||
    receipt.customerId ||
    "—";
  const customerPhone = order?.customerSnapshot?.phone;
  const customerAddress = order?.customerSnapshot?.address;
  const amount = receipt.amount ?? 0;
  const orderTotal = order?.grandTotal ?? amount;
  const amountPaid = order?.amountPaid ?? amount;
  const balance = Math.max(orderTotal - amountPaid, 0);
  const items = order?.items ?? [];
  const paymentFor =
    items.length > 0
      ? items.map((i) => `${i.description} ×${i.quantity}`).join("; ")
      : order?.number
        ? `Payment for order ${order.number}`
        : payment?.notes || "Furniture / goods as sold";
  const cashCheque =
    payment?.reference ||
    (payment?.method === "cheque"
      ? payment.reference
      : methodLabel(payment?.method));
  const receiptNo =
    (receipt.number || receipt.id).replace(/^RCP-?/i, "") || receipt.number;

  return (
    <article
      className={`lilly-official-receipt relative mx-auto w-full overflow-hidden bg-white ${
        thermal
          ? "max-w-[80mm] px-2 py-3 text-[11px]"
          : "max-w-[720px] px-5 py-6 text-[15px] sm:px-8 sm:py-8 print:max-w-none print:px-6 print:py-4"
      }`}
      style={{ color: accent }}
      data-print-size={printSize}
    >
      {!thermal ? <PrintLogoWatermark opacity={0.07} /> : null}

      <div className="relative z-[1]">
        <header
          className={
            thermal
              ? "space-y-2 text-center"
              : "flex items-start justify-between gap-3"
          }
        >
          <div className={thermal ? "" : "min-w-0 flex-1 text-center"}>
            <div
              className={
                thermal
                  ? "flex flex-col items-center gap-1"
                  : "flex items-center justify-center gap-3"
              }
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={LILLY_LOGO_SRC}
                alt=""
                className={
                  thermal
                    ? "h-12 w-14 object-contain"
                    : "hidden h-16 w-16 shrink-0 object-contain sm:block"
                }
              />
              <div className="min-w-0">
                <h1
                  className={`font-[family-name:var(--font-display)] font-bold tracking-tight ${
                    thermal ? "text-sm" : "text-2xl sm:text-3xl"
                  }`}
                >
                  {LILLY_COMPANY.name}
                </h1>
                <p className={`italic ${thermal ? "text-[9px]" : "mt-0.5 text-[10px] sm:text-xs"}`}>
                  {LILLY_COMPANY.slogan}
                </p>
                {!thermal ? (
                  <p className="mx-auto mt-1 max-w-xl text-[10px] leading-snug sm:text-[11px]">
                    {LILLY_COMPANY.tagline}
                  </p>
                ) : null}
                <p className={`font-semibold ${thermal ? "mt-0.5 text-[9px]" : "mt-1 text-xs"}`}>
                  {LILLY_COMPANY.location}
                </p>
                <p className={thermal ? "text-[9px]" : "mt-0.5 text-xs"}>
                  {lillyContactLine()}
                </p>
              </div>
              {!thermal ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={LILLY_LOGO_SRC}
                  alt=""
                  className="hidden h-16 w-16 shrink-0 object-contain sm:block"
                />
              ) : null}
            </div>
          </div>

          <div className={thermal ? "text-center" : "shrink-0 text-right"}>
            <div
              className={`inline-block font-bold tracking-wide text-white ${
                thermal ? "px-2 py-0.5 text-[10px]" : "px-3 py-1 text-sm"
              }`}
              style={{ backgroundColor: accent }}
            >
              RECEIPT
            </div>
            <p className={`font-semibold ${thermal ? "mt-1 text-[11px]" : "mt-2 text-sm"}`}>
              NO.{" "}
              <span className={`font-bold ${thermal ? "text-xs" : "text-base"}`}>
                {receiptNo}
              </span>
            </p>
            <p className={thermal ? "text-[9px]" : "mt-1 text-xs"}>
              DATE{" "}
              <span className="font-medium tracking-wide">
                {formatWhen(receipt.issuedAt)}
              </span>
            </p>
          </div>
        </header>

        <section
          className={thermal ? "mt-3 border p-2" : "mt-6 border-2 p-3"}
          style={{ borderColor: accent }}
        >
          <p className="text-[10px] font-semibold uppercase tracking-wide">
            Received From
          </p>
          <p
            className={`mt-1 border-b border-dotted pb-1 font-semibold text-[var(--lf-ink)] ${
              thermal ? "text-xs" : "text-base"
            }`}
            style={{ borderColor: accent }}
          >
            {customerName}
          </p>
          {customerPhone || customerAddress ? (
            <p className="mt-1 text-[10px] text-[var(--lf-ink)]">
              {[customerPhone, customerAddress].filter(Boolean).join(" · ")}
            </p>
          ) : null}
        </section>

        <section className={thermal ? "mt-2" : "mt-5"}>
          <p className={`font-semibold ${thermal ? "text-[10px]" : "text-sm"}`}>
            The sum of shillings{" "}
            <span
              className="inline border-b border-dotted font-normal italic text-[var(--lf-ink)]"
              style={{ borderColor: accent }}
            >
              {amountInWords(amount)}
            </span>
          </p>
        </section>

        <section className={thermal ? "mt-2" : "mt-4"}>
          <p className={`font-semibold ${thermal ? "text-[10px]" : "text-sm"}`}>
            Being payment for{" "}
            <span
              className="inline border-b border-dotted font-normal text-[var(--lf-ink)]"
              style={{ borderColor: accent }}
            >
              {paymentFor}
            </span>
          </p>
        </section>

        {items.length > 0 ? (
          <section className={thermal ? "mt-2" : "mt-4 overflow-x-auto"}>
            <table className="w-full border-collapse text-left text-[10px] text-[var(--lf-ink)]">
              <thead>
                <tr style={{ borderBottom: `2px solid ${accent}` }}>
                  <th className="py-1 pr-1 font-semibold" style={{ color: accent }}>
                    Item
                  </th>
                  <th className="py-1 px-1 font-semibold" style={{ color: accent }}>
                    Qty
                  </th>
                  {!thermal ? (
                    <th
                      className="py-1 px-2 text-right font-semibold"
                      style={{ color: accent }}
                    >
                      Unit
                    </th>
                  ) : null}
                  <th
                    className="py-1 pl-1 text-right font-semibold"
                    style={{ color: accent }}
                  >
                    Total
                  </th>
                </tr>
              </thead>
              <tbody>
                {items.map((item, idx) => (
                  <tr
                    key={`${item.productId}-${idx}`}
                    style={{ borderBottom: `1px dotted ${accent}` }}
                  >
                    <td className="py-1 pr-1">{item.description}</td>
                    <td className="py-1 px-1">{item.quantity}</td>
                    {!thermal ? (
                      <td className="py-1 px-2 text-right">
                        {(item.unitPrice ?? 0).toLocaleString()}
                      </td>
                    ) : null}
                    <td className="py-1 pl-1 text-right font-medium">
                      {(item.lineTotal ?? 0).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {order ? (
              <div className="mt-1 space-y-0.5 text-right text-[10px] text-[var(--lf-ink)]">
                <p>
                  Order total:{" "}
                  <span className="font-semibold">
                    Shs. {orderTotal.toLocaleString()}
                  </span>
                </p>
                {order.number ? (
                  <p style={{ color: accent }}>Order No. {order.number}</p>
                ) : null}
              </div>
            ) : null}
          </section>
        ) : null}

        <section
          className={`font-semibold ${
            thermal ? "mt-2 space-y-1 text-[10px]" : "mt-5 flex flex-wrap gap-x-8 gap-y-2 text-sm"
          }`}
        >
          <p>
            Cash/Cheque{" "}
            <span
              className="border-b border-dotted font-normal capitalize text-[var(--lf-ink)]"
              style={{ borderColor: accent }}
            >
              {cashCheque || methodLabel(payment?.method)}
            </span>
          </p>
          <p>
            Balance{" "}
            <span
              className="border-b border-dotted font-normal text-[var(--lf-ink)]"
              style={{ borderColor: accent }}
            >
              Shs. {balance.toLocaleString()}
            </span>
          </p>
        </section>

        <section
          className={
            thermal
              ? "mt-3 space-y-3"
              : "mt-6 flex flex-wrap items-end justify-between gap-6"
          }
        >
          <div className="flex items-center gap-2">
            <span className={`font-bold ${thermal ? "text-xs" : "text-base"}`}>
              Shs.
            </span>
            <div
              className={`border-2 font-bold text-[var(--lf-ink)] ${
                thermal ? "min-w-[100px] px-2 py-1 text-sm" : "min-w-[160px] px-3 py-2 text-lg"
              }`}
              style={{ borderColor: accent }}
            >
              {amount.toLocaleString()}
            </div>
          </div>
          <div className={thermal ? "text-[10px]" : "min-w-[200px] text-sm"}>
            <p
              className={`border-b border-dotted ${thermal ? "pb-4" : "pb-6"}`}
              style={{ borderColor: accent }}
            >
              Signature
            </p>
            <p className="mt-1 font-semibold">For: {LILLY_COMPANY.name}</p>
          </div>
        </section>

        <section
          className={`font-medium leading-snug ${
            thermal
              ? "mt-3 space-y-1 text-[8px]"
              : "mt-6 flex flex-wrap justify-between gap-3 text-[10px] sm:text-[11px]"
          }`}
        >
          <p className={thermal ? "" : "max-w-[55%]"}>
            {LILLY_COMPANY.noteCollect}
          </p>
          <p className={thermal ? "" : "max-w-[40%] text-right"}>
            {LILLY_COMPANY.noteReturns}
          </p>
        </section>

        <footer
          className={`mt-3 text-center font-medium text-white ${
            thermal
              ? "space-y-0.5 px-1 py-1.5 text-[8px]"
              : "flex flex-wrap items-center justify-center gap-x-3 gap-y-1 px-3 py-2.5 text-[11px] sm:text-xs"
          }`}
          style={{ backgroundColor: accent }}
        >
          <span>
            {LILLY_COMPANY.socialHandle}
          </span>
          {!thermal ? <span className="opacity-70">|</span> : null}
          <span>{LILLY_COMPANY.email}</span>
        </footer>
      </div>
    </article>
  );
}
