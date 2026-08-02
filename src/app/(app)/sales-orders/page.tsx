"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Sales orders merged into Orders. */
export default function SalesOrdersRedirectPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/orders");
  }, [router]);
  return (
    <p className="text-sm text-[var(--lf-muted)]">Opening Orders…</p>
  );
}
