"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Legacy path — Sales POS lives at /sales. */
export default function NewSaleRedirectPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/sales");
  }, [router]);
  return (
    <p className="text-sm text-[var(--lf-muted)]">Opening Sales register…</p>
  );
}
