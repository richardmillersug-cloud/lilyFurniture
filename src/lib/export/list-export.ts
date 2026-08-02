/**
 * Client-side list exporters — Excel (.xls HTML workbook) and PDF (print dialog).
 * No native binary deps; Excel opens the .xls HTML, PDF uses the browser print engine.
 */

import {
  LILLY_COMPANY,
  LILLY_LOGO_SRC,
  lillyContactLine,
} from "@/lib/brand/lilly-receipt-company";

export type ExportColumn<T> = {
  header: string;
  value: (row: T) => string | number | boolean | null | undefined;
};

function cellText(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  return String(value);
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function escapeCsv(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

function stamp(): string {
  return new Date().toISOString().slice(0, 10);
}

function downloadBlob(filename: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function brandLetterheadHtml(): string {
  const origin =
    typeof window !== "undefined" ? window.location.origin : "";
  const logoSrc = `${origin}${LILLY_LOGO_SRC}`;
  return `
  <div class="letterhead">
    <img class="logo" src="${escapeHtml(logoSrc)}" alt="" />
    <div>
      <h1>${escapeHtml(LILLY_COMPANY.name)}</h1>
      <p class="slogan">${escapeHtml(LILLY_COMPANY.slogan)}</p>
      <p class="tagline">${escapeHtml(LILLY_COMPANY.tagline)}</p>
      <p class="contact">${escapeHtml(LILLY_COMPANY.location)}</p>
      <p class="contact">${escapeHtml(lillyContactLine())}</p>
    </div>
  </div>`;
}

function buildTableHtml<T>(
  title: string,
  columns: ExportColumn<T>[],
  rows: T[],
): string {
  const head = columns
    .map((c) => `<th>${escapeHtml(c.header)}</th>`)
    .join("");
  const body = rows
    .map((row) => {
      const cells = columns
        .map((c) => `<td>${escapeHtml(cellText(c.value(row)))}</td>`)
        .join("");
      return `<tr>${cells}</tr>`;
    })
    .join("");

  const origin =
    typeof window !== "undefined" ? window.location.origin : "";
  const watermarkSrc = `${origin}${LILLY_LOGO_SRC}`;

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(title)}</title>
  <style>
    body { font-family: Arial, Helvetica, sans-serif; color: #1c1917; margin: 24px; position: relative; }
    .letterhead { display: flex; align-items: center; gap: 16px; margin-bottom: 20px; border-bottom: 1px solid #e7e5e4; padding-bottom: 14px; }
    .letterhead .logo { width: 72px; height: 72px; object-fit: contain; }
    .letterhead h1 { font-size: 18px; margin: 0 0 2px; color: #1c1917; }
    .slogan { font-size: 11px; font-style: italic; color: #78716c; margin: 0 0 4px; }
    .tagline { font-size: 10px; color: #78716c; margin: 0 0 4px; max-width: 520px; }
    .contact { font-size: 11px; color: #44403c; margin: 0; }
    h2.doc-title { font-size: 15px; margin: 0 0 4px; color: #1c1917; }
    p.meta { font-size: 11px; color: #78716c; margin: 0 0 16px; }
    table { border-collapse: collapse; width: 100%; font-size: 11px; position: relative; z-index: 1; }
    th, td { border: 1px solid #e7e5e4; padding: 6px 8px; text-align: left; vertical-align: top; }
    th { background: #292524; color: #fafaf9; font-weight: 600; }
    tr:nth-child(even) td { background: #f7f5f2; }
    .watermark {
      position: fixed; inset: 0; display: flex; align-items: center; justify-content: center;
      pointer-events: none; z-index: 0;
    }
    .watermark img { width: 55%; max-width: 420px; opacity: 0.07; }
    @media print {
      body { margin: 0; }
      h2.doc-title { font-size: 14px; }
    }
  </style>
</head>
<body>
  <div class="watermark"><img src="${escapeHtml(watermarkSrc)}" alt="" /></div>
  ${brandLetterheadHtml()}
  <h2 class="doc-title">${escapeHtml(title)}</h2>
  <p class="meta">${rows.length} row(s) · Exported ${escapeHtml(new Date().toLocaleString())}</p>
  <table>
    <thead><tr>${head}</tr></thead>
    <tbody>${body || `<tr><td colspan="${columns.length}">No data</td></tr>`}</tbody>
  </table>
</body>
</html>`;
}

/** Download an Excel-compatible .xls file (HTML workbook Excel opens natively). */
export function exportListToExcel<T>(
  filenameBase: string,
  title: string,
  columns: ExportColumn<T>[],
  rows: T[],
) {
  const html = buildTableHtml(title, columns, rows);
  const blob = new Blob([html], {
    type: "application/vnd.ms-excel;charset=utf-8",
  });
  downloadBlob(`${filenameBase}-${stamp()}.xls`, blob);
}

/** Also offer CSV (UTF-8 BOM) for tools that prefer it. */
export function exportListToCsv<T>(
  filenameBase: string,
  columns: ExportColumn<T>[],
  rows: T[],
) {
  const header = columns.map((c) => escapeCsv(c.header)).join(",");
  const lines = rows.map((row) =>
    columns.map((c) => escapeCsv(cellText(c.value(row)))).join(","),
  );
  const csv = "\uFEFF" + [header, ...lines].join("\n");
  downloadBlob(
    `${filenameBase}-${stamp()}.csv`,
    new Blob([csv], { type: "text/csv;charset=utf-8" }),
  );
}

/** Open a print window so the user can Save as PDF. */
export function exportListToPdf<T>(
  title: string,
  columns: ExportColumn<T>[],
  rows: T[],
) {
  const html = buildTableHtml(title, columns, rows);
  const win = window.open("", "_blank", "noopener,noreferrer,width=1024,height=768");
  if (!win) {
    window.alert("Pop-up blocked. Allow pop-ups to export PDF.");
    return;
  }
  win.document.open();
  win.document.write(html);
  win.document.close();
  // Give the browser a tick to layout before printing.
  win.focus();
  window.setTimeout(() => {
    win.print();
  }, 300);
}

/** Best-effort field extractor when a column key maps to a plain document field. */
export function defaultFieldExportValue(
  row: Record<string, unknown>,
  key: string,
): string {
  const value = row[key];
  if (value === null || value === undefined) return "";
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  if (typeof value === "object" && value !== null) {
    const maybeTs = value as { toDate?: () => Date };
    if (typeof maybeTs.toDate === "function") {
      try {
        return maybeTs.toDate().toLocaleString();
      } catch {
        return "";
      }
    }
    if (Array.isArray(value)) {
      return value
        .map((item) => {
          if (item && typeof item === "object" && "description" in item) {
            return String((item as { description?: string }).description ?? "");
          }
          return typeof item === "string" || typeof item === "number"
            ? String(item)
            : "";
        })
        .filter(Boolean)
        .join("; ");
    }
  }
  return "";
}
