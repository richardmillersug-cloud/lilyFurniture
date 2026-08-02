"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Legacy route → order tracking. */
export default function ProductionRedirectPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/tracking");
  }, [router]);

  return <p className="text-[var(--lf-muted)]">Opening order tracking…</p>;
}
