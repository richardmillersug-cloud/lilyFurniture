"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { bootstrapSuperAdminSchema } from "@/lib/auth/setup-schema";
import { bootstrapSuperAdminClient } from "@/lib/auth/bootstrap-client";
import { Alert } from "@/components/ui/primitives";
import { zodIssuesToFieldErrors } from "@/lib/validation/helpers";

function fieldClass(hasError: boolean) {
  return `rounded-xl border px-4 py-3.5 text-[var(--lf-ink)] placeholder:text-[var(--lf-muted)] shadow-[var(--shadow-soft)] transition-all duration-200 outline-none hover:border-[var(--lf-border-strong)] ${
    hasError
      ? "border-[var(--lf-error)] bg-white/90 focus:border-[var(--lf-error)] focus:ring-2 focus:ring-[var(--lf-error)]/20"
      : "border-[var(--lf-border)] bg-white/90 focus:border-[var(--lf-accent)] focus:ring-2 focus:ring-[var(--lf-accent)]/20"
  }`;
}

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <span className="flex items-center gap-1.5 text-xs font-medium text-[var(--lf-error)]">
      <svg className="h-3.5 w-3.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
      </svg>
      {message}
    </span>
  );
}

function friendlyAuthError(message: string): string {
  if (message.includes("auth/operation-not-allowed")) {
    return "Email/Password sign-in is disabled for this Firebase project. Enable it in Firebase Console → Authentication → Sign-in method → Email/Password, then try again.";
  }
  if (message.includes("auth/email-already-in-use")) {
    return "That email is already registered. Sign in instead, or use a different email.";
  }
  if (message.includes("auth/weak-password")) {
    return "Password is too weak. Use at least 6 characters.";
  }
  return message;
}

export function SetupForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setFieldErrors({});

    const form = new FormData(event.currentTarget);
    const raw = {
      companyName: String(form.get("companyName") ?? ""),
      displayName: String(form.get("displayName") ?? ""),
      email: String(form.get("email") ?? ""),
      phone: String(form.get("phone") ?? "") || undefined,
      password: String(form.get("password") ?? ""),
    };

    const parsed = bootstrapSuperAdminSchema.safeParse(raw);
    if (!parsed.success) {
      setFieldErrors(zodIssuesToFieldErrors(parsed.error.issues));
      setError("Please fix the highlighted fields and try again.");
      return;
    }

    setSubmitting(true);

    try {
      const apiRes = await fetch("/api/setup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });

      if (apiRes.ok) {
        router.replace("/dashboard");
        return;
      }

      const payload = (await apiRes.json()) as {
        error?: string;
        fallback?: string;
      };

      if (apiRes.status === 503 || payload.fallback === "client") {
        await bootstrapSuperAdminClient(parsed.data);
        router.replace("/dashboard");
        return;
      }

      setError(friendlyAuthError(payload.error ?? "Setup failed"));
    } catch (err) {
      setError(
        friendlyAuthError(
          err instanceof Error ? err.message : "Setup failed",
        ),
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="w-full max-w-2xl mx-auto rounded-2xl bg-[var(--lf-cream)] border border-[var(--lf-border)] shadow-[var(--shadow-strong)] p-8 space-y-6 animate-fadeUp">
      <label className="flex flex-col gap-2 text-sm">
        <span className="font-semibold text-[var(--lf-ink)] flex items-center gap-2">
          <svg className="h-4 w-4 text-[var(--lf-accent)]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 21h18M5 21V7l8-4v18M19 21V11l-6-4" />
          </svg>
          Company Name
        </span>
        <input
          name="companyName"
          required
          defaultValue="Lilly Furniture"
          className={fieldClass(!!fieldErrors.companyName)}
        />
        <FieldError message={fieldErrors.companyName} />
      </label>

      <label className="flex flex-col gap-2 text-sm">
        <span className="font-semibold text-[var(--lf-ink)] flex items-center gap-2">
          <svg className="h-4 w-4 text-[var(--lf-accent)]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
          </svg>
          Your Full Name
        </span>
        <input
          name="displayName"
          required
          placeholder="Enter your full name"
          className={fieldClass(!!fieldErrors.displayName)}
        />
        <FieldError message={fieldErrors.displayName} />
      </label>

      <label className="flex flex-col gap-2 text-sm">
        <span className="font-semibold text-[var(--lf-ink)] flex items-center gap-2">
          <svg className="h-4 w-4 text-[var(--lf-accent)]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 12a4 4 0 10-8 0 4 4 0 008 0zm0 0v1.5a2.5 2.5 0 005 0V12a9 9 0 10-9 9m4.5-1.206a8.959 8.959 0 01-4.5 1.207" />
          </svg>
          Email Address
        </span>
        <input
          name="email"
          type="email"
          required
          autoComplete="email"
          placeholder="admin@lilly-furniture.com"
          className={fieldClass(!!fieldErrors.email)}
        />
        <FieldError message={fieldErrors.email} />
      </label>

      <label className="flex flex-col gap-2 text-sm">
        <span className="font-semibold text-[var(--lf-ink)] flex items-center gap-2">
          <svg className="h-4 w-4 text-[var(--lf-accent)]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
          </svg>
          Phone Number <span className="text-xs text-[var(--lf-muted)] font-normal">(optional)</span>
        </span>
        <input
          name="phone"
          type="tel"
          placeholder="+256 XXX XXX XXX"
          className={fieldClass(!!fieldErrors.phone)}
        />
        <FieldError message={fieldErrors.phone} />
      </label>

      <label className="flex flex-col gap-2 text-sm">
        <span className="font-semibold text-[var(--lf-ink)] flex items-center gap-2">
          <svg className="h-4 w-4 text-[var(--lf-accent)]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
          </svg>
          Password
        </span>
        <input
          name="password"
          type="password"
          required
          minLength={8}
          autoComplete="new-password"
          placeholder="Create a secure password (min 8 characters)"
          className={fieldClass(!!fieldErrors.password)}
        />
        <FieldError message={fieldErrors.password} />
      </label>

      {error ? <Alert variant="error">{error}</Alert> : null}

      <button
        type="submit"
        disabled={submitting}
        className="btn-gradient-brand w-full inline-flex items-center justify-center gap-3 rounded-xl px-8 py-4 text-base font-medium text-white shadow-[var(--shadow-medium)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[var(--shadow-strong)] focus:outline-none focus:ring-2 focus:ring-[var(--lf-accent)] focus:ring-offset-2 disabled:opacity-60 disabled:cursor-not-allowed disabled:hover:translate-y-0"
      >
        {submitting ? (
          <>
            <svg className="h-5 w-5 animate-spin" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>
            Creating Super Admin...
          </>
        ) : (
          <>
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
            </svg>
            Create Super Admin Account
          </>
        )}
      </button>
    </form>
  );
}
