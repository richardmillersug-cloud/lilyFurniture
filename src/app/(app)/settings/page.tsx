"use client";

import { useEffect, useState, type FormEvent } from "react";
import { doc, getDoc, setDoc, updateDoc } from "firebase/firestore";
import { RequirePermission } from "@/components/auth/require-auth";
import { useAuth } from "@/components/providers/auth-provider";
import { useCompany } from "@/components/providers/company-provider";
import { LogoUploader } from "@/components/settings/logo-uploader";
import { getClientDb } from "@/lib/firebase/client";
import { COLLECTIONS, SETTINGS_DOCS } from "@/lib/firebase/collections";
import { withCreateAudit, withUpdateAudit } from "@/lib/firebase/timestamps";
import type { CompanySettingsDoc } from "@/types/firestore";
import {
  Alert,
  Field,
  FormFull,
  FormGrid,
  FormSection,
  PageHeader,
  btnPrimaryClass,
  fieldInputClass,
  bareFormShellClass,
} from "@/components/ui/primitives";
import { companySettingsSchema } from "@/lib/validation/company-settings";
import { zodIssuesToFieldErrors } from "@/lib/validation/helpers";

export default function SettingsPage() {
  const { can, user } = useAuth();
  const { logoUrl } = useCompany();
  const [data, setData] = useState<CompanySettingsDoc | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    void (async () => {
      try {
        const snap = await getDoc(
          doc(getClientDb(), COLLECTIONS.settings, SETTINGS_DOCS.company),
        );
        setData(snap.exists() ? (snap.data() as CompanySettingsDoc) : null);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user || !can("settings:write")) return;
    setError(null);
    setFieldErrors({});
    setMessage(null);

    const form = new FormData(event.currentTarget);
    const raw = Object.fromEntries(form.entries());
    const result = companySettingsSchema.safeParse(raw);
    if (!result.success) {
      setFieldErrors(zodIssuesToFieldErrors(result.error.issues));
      setError("Please fix the highlighted fields and try again.");
      return;
    }

    setSaving(true);

    const payload = {
      companyName: String(form.get("companyName") ?? ""),
      legalName: String(form.get("legalName") ?? ""),
      email: String(form.get("email") ?? ""),
      phone: String(form.get("phone") ?? ""),
      address: String(form.get("address") ?? ""),
      currency: String(form.get("currency") ?? "UGX"),
      timezone: String(form.get("timezone") ?? "Africa/Kampala"),
      setupComplete: true,
      logoUrl: logoUrl || data?.logoUrl || "",
    };

    try {
      const ref = doc(
        getClientDb(),
        COLLECTIONS.settings,
        SETTINGS_DOCS.company,
      );
      if (data) {
        await updateDoc(ref, withUpdateAudit(payload, user.uid));
      } else {
        await setDoc(ref, withCreateAudit(payload, user.uid));
      }
      setMessage("Settings saved.");
      setData((prev) => ({ ...(prev as CompanySettingsDoc), ...payload }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  return (
    <RequirePermission permission="settings:read">
      <PageHeader
        title="Company settings"
        description="Brand, logo, contact, currency, and timezone for Lilly Furniture."
        backHref="/dashboard"
        backLabel="Back to Dashboard"
      />
      {loading ? <p className="text-[var(--lf-muted)]">Loading…</p> : null}
      {!loading ? (
        <div className="mx-auto w-full max-w-3xl space-y-6">
          <LogoUploader />
          <form onSubmit={onSubmit} className={bareFormShellClass}>
            <FormSection title="Company identity" description="How Lilly Furniture appears across the system.">
              <FormGrid>
                <Field label="Company name" required error={fieldErrors.companyName}>
                  <input
                    name="companyName"
                    required
                    defaultValue={data?.companyName ?? "Lilly Furniture"}
                    className={fieldInputClass(fieldErrors.companyName)}
                    disabled={!can("settings:write")}
                  />
                </Field>
                <Field label="Legal name" error={fieldErrors.legalName}>
                  <input
                    name="legalName"
                    defaultValue={data?.legalName ?? ""}
                    className={fieldInputClass(fieldErrors.legalName)}
                    disabled={!can("settings:write")}
                  />
                </Field>
              </FormGrid>
            </FormSection>

            <FormSection title="Contact">
              <FormGrid>
                <Field label="Email" error={fieldErrors.email}>
                  <input
                    name="email"
                    type="email"
                    defaultValue={data?.email ?? ""}
                    className={fieldInputClass(fieldErrors.email)}
                    disabled={!can("settings:write")}
                  />
                </Field>
                <Field label="Phone" error={fieldErrors.phone}>
                  <input
                    name="phone"
                    defaultValue={data?.phone ?? ""}
                    className={fieldInputClass(fieldErrors.phone)}
                    disabled={!can("settings:write")}
                  />
                </Field>
                <FormFull>
                  <Field label="Address" error={fieldErrors.address}>
                    <textarea
                      name="address"
                      rows={2}
                      defaultValue={data?.address ?? ""}
                      className={fieldInputClass(fieldErrors.address)}
                      disabled={!can("settings:write")}
                    />
                  </Field>
                </FormFull>
              </FormGrid>
            </FormSection>

            <FormSection title="Locale">
              <FormGrid>
                <Field label="Currency" required error={fieldErrors.currency}>
                  <input
                    name="currency"
                    defaultValue={data?.currency ?? "UGX"}
                    className={fieldInputClass(fieldErrors.currency)}
                    disabled={!can("settings:write")}
                  />
                </Field>
                <Field label="Timezone" required error={fieldErrors.timezone}>
                  <input
                    name="timezone"
                    defaultValue={data?.timezone ?? "Africa/Kampala"}
                    className={fieldInputClass(fieldErrors.timezone)}
                    disabled={!can("settings:write")}
                  />
                </Field>
              </FormGrid>
            </FormSection>

            {error ? <Alert variant="error">{error}</Alert> : null}
            {message ? <Alert variant="success">{message}</Alert> : null}
            {can("settings:write") ? (
              <div className="flex justify-end border-t border-[var(--lf-border)] pt-5">
                <button type="submit" disabled={saving} className={btnPrimaryClass}>
                  {saving ? "Saving…" : "Save settings"}
                </button>
              </div>
            ) : (
              <p className="text-sm text-[var(--lf-muted)]">
                Read-only — you need settings:write to edit.
              </p>
            )}
          </form>
        </div>
      ) : null}
    </RequirePermission>
  );
}
