"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Sales order create merged into Orders. */
export default function NewSalesOrderRedirectPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/orders/new");
  }, [router]);
  return (
    <p className="text-sm text-[var(--lf-muted)]">Opening New order…</p>
  );
}
