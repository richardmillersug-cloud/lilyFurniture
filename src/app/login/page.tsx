"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { AccessLanding } from "@/components/auth/access-landing";
import { useAuth } from "@/components/providers/auth-provider";

export default function LoginPage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && user) {
      router.replace("/dashboard");
    }
  }, [loading, user, router]);

  if (loading || user) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[var(--lf-cream)] text-[var(--lf-muted)]">
        Loading…
      </main>
    );
  }

  return <AccessLanding />;
}
