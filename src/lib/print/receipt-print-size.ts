export type ReceiptPrintSize = "a4" | "thermal";

export const RECEIPT_PRINT_SIZE_LABELS: Record<ReceiptPrintSize, string> = {
  a4: "A4",
  thermal: "Thermal (80mm)",
};

const STYLE_ID = "lf-receipt-print-page-size";
const HTML_CLASS_A4 = "print-receipt-a4";
const HTML_CLASS_THERMAL = "print-receipt-thermal";

/** Apply print page size class on <html> and inject @page rules. */
export function applyReceiptPrintSizeClass(size: ReceiptPrintSize) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.classList.remove(HTML_CLASS_A4, HTML_CLASS_THERMAL);
  root.classList.add(size === "thermal" ? HTML_CLASS_THERMAL : HTML_CLASS_A4);

  let style = document.getElementById(STYLE_ID) as HTMLStyleElement | null;
  if (!style) {
    style = document.createElement("style");
    style.id = STYLE_ID;
    document.head.appendChild(style);
  }
  style.textContent =
    size === "thermal"
      ? "@page { size: 80mm auto; margin: 2mm; }"
      : "@page { size: A4; margin: 12mm; }";
}

export function clearReceiptPrintSizeClass() {
  if (typeof document === "undefined") return;
  document.documentElement.classList.remove(HTML_CLASS_A4, HTML_CLASS_THERMAL);
  document.getElementById(STYLE_ID)?.remove();
}

export function printReceipt(size: ReceiptPrintSize) {
  applyReceiptPrintSizeClass(size);
  window.setTimeout(() => {
    window.print();
  }, 80);
}
