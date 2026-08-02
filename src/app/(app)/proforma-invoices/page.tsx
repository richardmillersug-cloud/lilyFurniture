"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Proformas list merged into Quotations & Proformas. */
export default function ProformaInvoicesRedirectPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/quotations?tab=proformas");
  }, [router]);
  return (
    <p className="text-sm text-[var(--lf-muted)]">Opening Quotations & Proformas…</p>
  );
}
