"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Payment progress is merged into Orders. */
export default function ProgressRedirectPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/orders");
  }, [router]);
  return (
    <p className="text-sm text-[var(--lf-muted)]">Opening Orders…</p>
  );
}
