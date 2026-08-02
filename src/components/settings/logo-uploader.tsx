"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { doc, updateDoc, setDoc } from "firebase/firestore";
import { useAuth } from "@/components/providers/auth-provider";
import { useCompany } from "@/components/providers/company-provider";
import { getClientDb } from "@/lib/firebase/client";
import { COLLECTIONS, SETTINGS_DOCS } from "@/lib/firebase/collections";
import { withCreateAudit, withUpdateAudit } from "@/lib/firebase/timestamps";
import {
  LOGO_LIMITS,
  formatBytes,
  uploadCompanyLogo,
  validateLogoFile,
  type UploadProgress,
} from "@/lib/firebase/storage-upload";
import { btnPrimaryClass, btnSecondaryClass } from "@/components/ui/primitives";

type FileMeta = {
  name: string;
  size: number;
  warning?: string;
};

export function LogoUploader() {
  const { can, user } = useAuth();
  const { logoUrl, companyName, settings, setOptimisticLogo } = useCompany();
  const inputRef = useRef<HTMLInputElement>(null);

  const [preview, setPreview] = useState<string | null>(null);
  const [fileMeta, setFileMeta] = useState<FileMeta | null>(null);
  const [progress, setProgress] = useState<UploadProgress | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  const canWrite = can("settings:write");
  const displayUrl = preview || logoUrl;

  async function persistLogoUrl(url: string) {
    if (!user) throw new Error("Not signed in");
    const dbRef = doc(
      getClientDb(),
      COLLECTIONS.settings,
      SETTINGS_DOCS.company,
    );
    if (settings) {
      await updateDoc(dbRef, withUpdateAudit({ logoUrl: url }, user.uid));
    } else {
      await setDoc(
        dbRef,
        withCreateAudit(
          {
            companyName: companyName || "Lilly Furniture",
            currency: "UGX",
            timezone: "Africa/Kampala",
            setupComplete: true,
            logoUrl: url,
          },
          user.uid,
        ),
      );
    }
  }

  function onFileSelect(file: File | undefined) {
    // Reset every time a new file is chosen
    setError(null);
    setSuccess(null);
    setFileMeta(null);
    if (preview) {
      URL.revokeObjectURL(preview);
      setPreview(null);
    }

    if (!file || !canWrite) return;

    const result = validateLogoFile(file);

    if (!result.ok) {
      setError(result.error);
      // Reset input so the same file can be re-selected after fixing
      if (inputRef.current) inputRef.current.value = "";
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    setPreview(objectUrl);
    setFileMeta({
      name: file.name,
      size: file.size,
      warning: result.warning,
    });
  }

  async function onConfirmUpload() {
    if (!inputRef.current?.files?.[0] || !canWrite || uploading) return;
    const file = inputRef.current.files[0];

    setError(null);
    setSuccess(null);
    setUploading(true);
    setProgress({
      percent: 0,
      bytesTransferred: 0,
      totalBytes: file.size,
      state: "running",
    });

    try {
      const url = await uploadCompanyLogo(file, setProgress);
      await persistLogoUrl(url);
      setOptimisticLogo(url);
      setSuccess("Logo uploaded successfully — it is now applied across the whole system.");
      setFileMeta(null);
      if (preview) {
        URL.revokeObjectURL(preview);
        setPreview(null);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? friendlyStorageError(err.message)
          : "Upload failed",
      );
    } finally {
      setUploading(false);
      setProgress(null);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  function onCancelPreview() {
    if (preview) {
      URL.revokeObjectURL(preview);
      setPreview(null);
    }
    setFileMeta(null);
    setError(null);
    setSuccess(null);
    if (inputRef.current) inputRef.current.value = "";
  }

  async function removeLogo() {
    if (!user || !canWrite) return;
    setError(null);
    setSuccess(null);
    try {
      const dbRef = doc(
        getClientDb(),
        COLLECTIONS.settings,
        SETTINGS_DOCS.company,
      );
      await updateDoc(dbRef, withUpdateAudit({ logoUrl: "" }, user.uid));
      setOptimisticLogo(null);
      setSuccess("Logo removed.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove logo");
    }
  }

  // Size bar helpers
  const sizePercent = fileMeta
    ? Math.min(100, (fileMeta.size / LOGO_LIMITS.maxBytes) * 100)
    : null;
  const sizeColor =
    fileMeta && fileMeta.size > LOGO_LIMITS.warnBytes
      ? "bg-amber-400"
      : "bg-emerald-500";

  return (
    <div className="space-y-4 rounded-lg border border-[var(--lf-border)] bg-white/50 p-5">

      {/* Header row: preview thumbnail + description */}
      <div className="flex items-center gap-4">
        <div className="relative flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-[var(--lf-cream)] ring-1 ring-[var(--lf-border)]">
          {displayUrl ? (
            <Image
              src={displayUrl}
              alt={`${companyName} logo preview`}
              fill
              className="object-contain p-2"
              unoptimized
            />
          ) : (
            <span className="px-2 text-center text-xs text-[var(--lf-muted)]">
              No logo
            </span>
          )}
          {preview && !uploading ? (
            <span className="absolute inset-0 flex items-end justify-center bg-black/10 pb-1">
              <span className="rounded bg-white/80 px-1 text-[10px] font-medium text-[var(--lf-ink)]">
                Preview
              </span>
            </span>
          ) : null}
        </div>

        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-[var(--lf-ink)]">Company logo</p>
          <p className="mt-1 text-xs text-[var(--lf-muted)]">
            {LOGO_LIMITS.allowedLabels} · max {formatBytes(LOGO_LIMITS.maxBytes)}.
            Recommended: under {formatBytes(LOGO_LIMITS.recommendedBytes)}.
          </p>
          <p className="mt-0.5 text-xs text-[var(--lf-muted)]">
            Appears in the sidebar, header, login, home and setup screens.
          </p>
        </div>
      </div>

      {/* File size indicator — shown immediately on file pick before confirming */}
      {fileMeta && !uploading ? (
        <div className="space-y-2 rounded-lg border border-[var(--lf-border)] bg-[var(--lf-cream)]/60 px-4 py-3">
          <div className="flex items-center justify-between text-sm">
            <span className="max-w-[60%] truncate font-medium text-[var(--lf-ink)]">
              {fileMeta.name}
            </span>
            <span
              className={`text-sm font-semibold ${
                fileMeta.size > LOGO_LIMITS.warnBytes
                  ? "text-amber-700"
                  : "text-emerald-700"
              }`}
            >
              {formatBytes(fileMeta.size)}
            </span>
          </div>

          {/* Visual size bar */}
          <div className="relative h-2 overflow-hidden rounded-full bg-[var(--lf-border)]">
            <div
              className={`h-full rounded-full transition-all ${sizeColor}`}
              style={{ width: `${sizePercent ?? 0}%` }}
            />
            {/* Recommendation marker at 512 KB */}
            <div
              className="absolute top-0 h-full w-px bg-emerald-600/60"
              style={{
                left: `${(LOGO_LIMITS.recommendedBytes / LOGO_LIMITS.maxBytes) * 100}%`,
              }}
            />
          </div>

          <div className="flex justify-between text-[10px] text-[var(--lf-muted)]">
            <span>0</span>
            <span className="text-emerald-700">
              {formatBytes(LOGO_LIMITS.recommendedBytes)} ideal
            </span>
            <span>{formatBytes(LOGO_LIMITS.maxBytes)} max</span>
          </div>

          {fileMeta.warning ? (
            <div className="flex items-start gap-2 rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-800">
              <span aria-hidden className="mt-px shrink-0 text-amber-500">⚠</span>
              {fileMeta.warning}
            </div>
          ) : (
            <div className="flex items-start gap-2 rounded-md bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
              <span aria-hidden className="mt-px shrink-0 text-emerald-500">✓</span>
              File size looks great — ready to upload.
            </div>
          )}
        </div>
      ) : null}

      {/* Upload progress — prominent live percentage + byte movement */}
      {progress != null ? (
        <div className="space-y-2 rounded-lg border border-[var(--lf-border)] bg-[var(--lf-cream)]/60 px-4 py-3">
          <div className="flex items-end justify-between">
            <div className="flex items-baseline gap-2">
              <span
                className="font-[family-name:var(--font-display)] text-3xl tabular-nums leading-none text-[var(--lf-accent)] transition-all"
                aria-live="polite"
              >
                {progress.percent}%
              </span>
              <span className="text-sm text-[var(--lf-muted)]">
                {progress.percent >= 100 ? "Finalizing…" : "Uploading…"}
              </span>
            </div>
            <span className="text-xs tabular-nums text-[var(--lf-muted)]">
              {formatBytes(progress.bytesTransferred)} /{" "}
              {formatBytes(progress.totalBytes)}
            </span>
          </div>

          <div className="h-2.5 overflow-hidden rounded-full bg-[var(--lf-border)]">
            <div
              className="h-full rounded-full bg-[var(--lf-accent)] transition-[width] duration-200 ease-out"
              style={{ width: `${progress.percent}%` }}
            />
          </div>
        </div>
      ) : null}

      {/* Error */}
      {error ? (
        <div className="flex items-start gap-2 rounded-md bg-red-50 px-3 py-2.5 text-sm text-red-700">
          <span aria-hidden className="mt-px shrink-0 font-bold">✕</span>
          <span>{error}</span>
        </div>
      ) : null}

      {/* Success */}
      {success ? (
        <div className="flex items-start gap-2 rounded-md bg-emerald-50 px-3 py-2.5 text-sm text-emerald-800">
          <span aria-hidden className="mt-px shrink-0">✓</span>
          <span>{success}</span>
        </div>
      ) : null}

      {/* Hidden file input */}
      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/svg+xml"
        className="hidden"
        disabled={!canWrite || uploading}
        onChange={(e) => onFileSelect(e.target.files?.[0])}
      />

      {/* Action buttons */}
      {canWrite ? (
        <div className="flex flex-wrap gap-2">
          {/* If a valid file is selected show Confirm / Cancel, else show Choose */}
          {preview && !uploading ? (
            <>
              <button
                type="button"
                disabled={uploading}
                className={btnPrimaryClass}
                onClick={() => void onConfirmUpload()}
              >
                Confirm &amp; upload
              </button>
              <button
                type="button"
                className={btnSecondaryClass}
                onClick={onCancelPreview}
              >
                Cancel
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                disabled={uploading}
                className={btnPrimaryClass}
                onClick={() => {
                  setError(null);
                  setSuccess(null);
                  inputRef.current?.click();
                }}
              >
                {uploading ? "Uploading…" : logoUrl ? "Replace logo" : "Upload logo"}
              </button>
              {logoUrl && !uploading ? (
                <button
                  type="button"
                  className={btnSecondaryClass}
                  onClick={() => void removeLogo()}
                >
                  Remove
                </button>
              ) : null}
            </>
          )}
        </div>
      ) : (
        <p className="text-xs text-[var(--lf-muted)]">
          You need settings:write to change the logo.
        </p>
      )}
    </div>
  );
}

function friendlyStorageError(message: string): string {
  if (
    message.includes("storage/unauthorized") ||
    message.includes("Permission denied")
  ) {
    return "Upload blocked — Firebase Storage is not set up yet, or Storage rules are not deployed. Go to Firebase Console → Storage → Get Started, then run: npm run firebase:deploy:rules";
  }
  if (message.includes("storage/retry-limit-exceeded")) {
    return "Upload failed after several retries. Check your internet connection and try again.";
  }
  if (message.includes("storage/canceled")) {
    return "Upload was canceled.";
  }
  if (message.includes("storage/quota-exceeded")) {
    return "Firebase Storage quota exceeded. Check your billing plan.";
  }
  return message;
}
