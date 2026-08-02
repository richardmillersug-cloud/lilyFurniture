/**
 * System-generated numbers for customer-facing documents.
 * Format: PREFIX-YYYYMMDD-XXXX (e.g. QT-20260803-A3F9)
 */

export function documentDateStamp(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}${m}${d}`;
}

export function documentShortSuffix(): string {
  return crypto.randomUUID().replace(/-/g, "").slice(0, 4).toUpperCase();
}

export function generateDocumentNumber(prefix: string): string {
  return `${prefix}-${documentDateStamp()}-${documentShortSuffix()}`;
}

/** Quotation number, e.g. QT-20260803-A3F9 */
export function generateQuotationNumber(): string {
  return generateDocumentNumber("QT");
}

/** Proforma invoice number, e.g. PF-20260803-A3F9 */
export function generateProformaNumber(): string {
  return generateDocumentNumber("PF");
}
