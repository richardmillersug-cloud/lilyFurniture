"use client";

import { use, useEffect } from "react";
import { useRouter } from "next/navigation";

/** Payment progress detail is merged into the order detail page. */
export default function ProgressDetailRedirectPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  useEffect(() => {
    router.replace(`/orders/${id}`);
  }, [router, id]);
  return (
    <p className="text-sm text-[var(--lf-muted)]">Opening order…</p>
  );
}
