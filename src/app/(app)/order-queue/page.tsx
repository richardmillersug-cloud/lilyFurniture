"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Legacy queue route → order tracking. */
export default function OrderQueueRedirectPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/tracking");
  }, [router]);

  return <p className="text-[var(--lf-muted)]">Opening order tracking…</p>;
}
