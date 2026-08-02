"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/providers/auth-provider";
import { Alert, Field, fieldInputClass, btnPrimaryClass } from "@/components/ui/primitives";
import { loginSchema } from "@/lib/validation/login";
import { zodIssuesToFieldErrors } from "@/lib/validation/helpers";

function friendlyAuthError(message: string): string {
  if (message.includes("auth/invalid-credential")) {
    return "Invalid email or password.";
  }
  if (message.includes("auth/user-not-found")) {
    return "No account found with this email.";
  }
  if (message.includes("auth/wrong-password")) {
    return "Incorrect password.";
  }
  if (message.includes("auth/too-many-requests")) {
    return "Too many attempts. Please wait and try again.";
  }
  if (message.includes("auth/operation-not-allowed")) {
    return "Email/Password sign-in is disabled. Enable it in Firebase Console → Authentication → Sign-in method.";
  }
  return message;
}

export function LoginForm() {
  const router = useRouter();
  const { signIn } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setFieldErrors({});

    const form = new FormData(event.currentTarget);
    const raw = Object.fromEntries(form.entries());
    const result = loginSchema.safeParse(raw);
    if (!result.success) {
      setFieldErrors(zodIssuesToFieldErrors(result.error.issues));
      return;
    }

    setSubmitting(true);
    try {
      await signIn(result.data.email, result.data.password);
      router.replace("/dashboard");
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Sign in failed";
      setError(friendlyAuthError(message));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="w-full max-w-md animate-fadeUp">
      <form
        onSubmit={onSubmit}
        className="space-y-5 rounded-2xl border border-[var(--lf-border)] bg-[var(--lf-cream)] p-8 shadow-[var(--shadow-strong)]"
      >
        <Field label="Email address" required error={fieldErrors.email}>
          <input
            name="email"
            type="email"
            required
            autoComplete="email"
            placeholder="Enter your work email"
            className={fieldInputClass(fieldErrors.email)}
          />
        </Field>

        <Field label="Password" required error={fieldErrors.password}>
          <input
            name="password"
            type="password"
            required
            autoComplete="current-password"
            placeholder="Enter your password"
            className={fieldInputClass(fieldErrors.password)}
          />
        </Field>

        {error ? <Alert variant="error">{error}</Alert> : null}

        <button type="submit" disabled={submitting} className={`${btnPrimaryClass} w-full py-3.5`}>
          {submitting ? "Signing in…" : "Sign in to Dashboard"}
        </button>
      </form>
    </div>
  );
}
