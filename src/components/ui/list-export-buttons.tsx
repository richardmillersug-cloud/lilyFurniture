"use client";

import {
  exportListToExcel,
  exportListToPdf,
  type ExportColumn,
} from "@/lib/export/list-export";
import { btnSecondaryClass } from "@/components/ui/primitives";

const compactBtn = `${btnSecondaryClass} !px-3 !py-2 text-xs sm:text-sm`;

export function ListExportButtons<T>({
  title,
  filenameBase,
  columns,
  rows,
  disabled = false,
}: {
  title: string;
  filenameBase: string;
  columns: ExportColumn<T>[];
  rows: T[];
  disabled?: boolean;
}) {
  const empty = rows.length === 0 || columns.length === 0;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        className={compactBtn}
        disabled={disabled || empty}
        onClick={() => exportListToExcel(filenameBase, title, columns, rows)}
        title="Download Excel (.xls)"
      >
        Export Excel
      </button>
      <button
        type="button"
        className={compactBtn}
        disabled={disabled || empty}
        onClick={() => exportListToPdf(title, columns, rows)}
        title="Open print dialog — choose Save as PDF"
      >
        Export PDF
      </button>
    </div>
  );
}
