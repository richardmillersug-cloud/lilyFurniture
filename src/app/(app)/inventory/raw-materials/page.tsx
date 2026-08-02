"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Branch stock list removed — Workshop shows materials and stock levels. */
export default function RawMaterialsRedirectPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/workshop");
  }, [router]);

  return <p className="text-[var(--lf-muted)]">Opening Workshop…</p>;
}
