import {
  getDownloadURL,
  ref,
  uploadBytesResumable,
} from "firebase/storage";
import { getClientStorage } from "@/lib/firebase/client";
import { compressImage, PRODUCT_IMAGE_COMPRESS } from "@/lib/media/compress-image";
import { fileToDataUrl } from "@/lib/media/file-data-url";

export const LOGO_LIMITS = {
  maxBytes: 5 * 1024 * 1024,          // 5 MB hard limit (also enforced in Storage rules)
  warnBytes: 1 * 1024 * 1024,         // 1 MB — still fine but tell the user
  recommendedBytes: 512 * 1024,       // 512 KB — ideal
  allowedTypes: new Set([
    "image/png",
    "image/jpeg",
    "image/jpg",
    "image/webp",
    "image/svg+xml",
  ]) as ReadonlySet<string>,
  allowedLabels: "PNG, JPG, WEBP, or SVG",
} as const;

/** Raster images only — used for online order item photos (camera / upload). */
export const ORDER_IMAGE_LIMITS = {
  /** Source file before compression (phone cameras can be large). */
  maxBytes: 20 * 1024 * 1024,
  /** Soft target after compression — uploads should stay near this. */
  targetBytes: 300 * 1024,
  allowedTypes: new Set([
    "image/png",
    "image/jpeg",
    "image/jpg",
    "image/webp",
  ]) as ReadonlySet<string>,
  allowedLabels: "PNG, JPG, or WEBP",
  accept: "image/png,image/jpeg,image/jpg,image/webp",
} as const;

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export type LogoValidationResult =
  | { ok: true; warning?: string }
  | { ok: false; error: string };

export function validateLogoFile(file: File): LogoValidationResult {
  if (!LOGO_LIMITS.allowedTypes.has(file.type)) {
    return {
      ok: false,
      error: `File type "${file.type || file.name.split(".").pop()}" is not supported. Please use ${LOGO_LIMITS.allowedLabels}.`,
    };
  }

  if (file.size > LOGO_LIMITS.maxBytes) {
    return {
      ok: false,
      error: `Your file is ${formatBytes(file.size)} — the maximum is ${formatBytes(LOGO_LIMITS.maxBytes)}. Please compress or resize the image before uploading.`,
    };
  }

  if (file.size > LOGO_LIMITS.warnBytes) {
    return {
      ok: true,
      warning: `Your file is ${formatBytes(file.size)}. It will upload fine, but we recommend keeping logos under ${formatBytes(LOGO_LIMITS.recommendedBytes)} for faster page loads.`,
    };
  }

  return { ok: true };
}

export function validateOrderImageFile(file: File): LogoValidationResult {
  if (!ORDER_IMAGE_LIMITS.allowedTypes.has(file.type)) {
    return {
      ok: false,
      error: `Only images are allowed (${ORDER_IMAGE_LIMITS.allowedLabels}).`,
    };
  }

  if (file.size > ORDER_IMAGE_LIMITS.maxBytes) {
    return {
      ok: false,
      error: `Image is ${formatBytes(file.size)} — maximum is ${formatBytes(ORDER_IMAGE_LIMITS.maxBytes)}.`,
    };
  }

  return { ok: true };
}

export type UploadProgress = {
  percent: number;
  bytesTransferred: number;
  totalBytes: number;
  state: "running" | "paused";
};

/**
 * Uploads company logo to Firebase Storage and returns a public download URL.
 * Validates before upload — throws with a user-readable message on failure.
 */
export async function uploadCompanyLogo(
  file: File,
  onProgress?: (progress: UploadProgress) => void,
): Promise<string> {
  const result = validateLogoFile(file);
  if (!result.ok) throw new Error(result.error);

  const ext =
    file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") ||
    "png";
  const path = `company/logo/brand.${ext}`;
  const storageRef = ref(getClientStorage(), path);

  const task = uploadBytesResumable(storageRef, file, {
    contentType: file.type,
    customMetadata: {
      purpose: "company-logo",
      originalName: file.name,
      originalSize: String(file.size),
    },
  });

  await new Promise<void>((resolve, reject) => {
    task.on(
      "state_changed",
      (snap) => {
        if (onProgress) {
          const percent =
            snap.totalBytes > 0
              ? Math.round((snap.bytesTransferred / snap.totalBytes) * 100)
              : 0;
          onProgress({
            percent,
            bytesTransferred: snap.bytesTransferred,
            totalBytes: snap.totalBytes,
            state: snap.state === "paused" ? "paused" : "running",
          });
        }
      },
      reject,
      () => resolve(),
    );
  });

  return getDownloadURL(task.snapshot.ref);
}

/**
 * Resolves an order item image for order create — instant, no Storage dependency.
 * Compressed JPEG becomes a data URL so Create Order never hangs.
 */
export async function resolveOrderItemImageUrl(file: File): Promise<string> {
  const typeCheck = file.type.startsWith("image/")
    ? ({ ok: true } as const)
    : validateOrderImageFile(file);
  if (!typeCheck.ok) throw new Error(typeCheck.error);

  const compressed =
    file.type === "image/jpeg" && file.size <= 180 * 1024
      ? file
      : await compressImage(file);

  return fileToDataUrl(compressed);
}

/** @deprecated Prefer resolveOrderItemImageUrl */
export async function uploadOrderItemImage(file: File): Promise<string> {
  return resolveOrderItemImageUrl(file);
}

/** Product catalog photos only need to look good as a thumbnail/small preview. */
export const PRODUCT_IMAGE_LIMITS = {
  maxBytes: 20 * 1024 * 1024,
  targetBytes: 150 * 1024,
  allowedTypes: ORDER_IMAGE_LIMITS.allowedTypes,
  allowedLabels: ORDER_IMAGE_LIMITS.allowedLabels,
  accept: ORDER_IMAGE_LIMITS.accept,
} as const;

export function validateProductImageFile(file: File): LogoValidationResult {
  if (!PRODUCT_IMAGE_LIMITS.allowedTypes.has(file.type)) {
    return {
      ok: false,
      error: `Only images are allowed (${PRODUCT_IMAGE_LIMITS.allowedLabels}).`,
    };
  }
  if (file.size > PRODUCT_IMAGE_LIMITS.maxBytes) {
    return {
      ok: false,
      error: `Image is ${formatBytes(file.size)} — maximum is ${formatBytes(PRODUCT_IMAGE_LIMITS.maxBytes)}.`,
    };
  }
  return { ok: true };
}

/**
 * Compresses a product photo and resolves it to a data URL — instant, no
 * Storage dependency, so Create Product never hangs. Returns both the URL
 * and final byte size so the UI can confirm compression took effect.
 */
export async function resolveProductImageUrl(
  file: File,
): Promise<{ url: string; bytes: number }> {
  const typeCheck = validateProductImageFile(file);
  if (!typeCheck.ok) throw new Error(typeCheck.error);

  const compressed =
    file.type === "image/jpeg" && file.size <= PRODUCT_IMAGE_COMPRESS.skipBelowBytes
      ? file
      : await compressImage(file, PRODUCT_IMAGE_COMPRESS);

  const url = await fileToDataUrl(compressed);
  return { url, bytes: compressed.size };
}
