"use client";

import { btnPrimaryClass } from "@/components/ui/primitives";
import {
  RECEIPT_PRINT_SIZE_LABELS,
  printReceipt,
  type ReceiptPrintSize,
} from "@/lib/print/receipt-print-size";

export function ReceiptPrintSizeToggle({
  value,
  onChange,
  disabled,
}: {
  value: ReceiptPrintSize;
  onChange: (size: ReceiptPrintSize) => void;
  disabled?: boolean;
}) {
  const options: ReceiptPrintSize[] = ["a4", "thermal"];

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-xs font-medium uppercase tracking-wide text-[var(--lf-muted)]">
        Print size
      </span>
      <div className="inline-flex rounded-xl border border-[var(--lf-border)] bg-[var(--lf-cream)] p-1">
        {options.map((size) => {
          const active = value === size;
          return (
            <button
              key={size}
              type="button"
              disabled={disabled}
              aria-pressed={active}
              onClick={() => onChange(size)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                active
                  ? "bg-[var(--lf-accent)] text-white shadow-sm"
                  : "text-[var(--lf-ink)] hover:bg-white"
              }`}
            >
              {RECEIPT_PRINT_SIZE_LABELS[size]}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function ReceiptPrintActions({
  size,
  onSizeChange,
  disabled,
  label = "Print",
}: {
  size: ReceiptPrintSize;
  onSizeChange: (size: ReceiptPrintSize) => void;
  disabled?: boolean;
  label?: string;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <ReceiptPrintSizeToggle
        value={size}
        onChange={onSizeChange}
        disabled={disabled}
      />
      <button
        type="button"
        disabled={disabled}
        className={btnPrimaryClass}
        onClick={() => printReceipt(size)}
      >
        {label} ({RECEIPT_PRINT_SIZE_LABELS[size]})
      </button>
    </div>
  );
}

/** Preview frame that mirrors A4 vs thermal width on screen. */
export function ReceiptPrintFrame({
  size,
  children,
}: {
  size: ReceiptPrintSize;
  children: React.ReactNode;
}) {
  const isThermal = size === "thermal";
  return (
    <div
      className={`mx-auto rounded-2xl border border-[var(--lf-border)] bg-white shadow-[var(--shadow-soft)] print:rounded-none print:border-0 print:shadow-none ${
        isThermal
          ? "max-w-[80mm] print:max-w-[80mm]"
          : "max-w-[800px] print:max-w-none"
      }`}
    >
      {children}
    </div>
  );
}
