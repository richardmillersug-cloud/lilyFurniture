/**
 * Fast client-side compression for order item photos.
 * Resizes and encodes as JPEG so Storage uploads stay small and quick.
 */

export const ORDER_IMAGE_COMPRESS = {
  /** Longest edge after resize — keep small for fast create + Firestore inline fallback */
  maxDimension: 960,
  /** JPEG quality 0–1 */
  quality: 0.65,
  /** Skip work if file is already this small */
  skipBelowBytes: 120 * 1024,
  /** Accept larger camera originals before compressing */
  maxSourceBytes: 20 * 1024 * 1024,
} as const;

/**
 * Product catalog photos are only ever shown as small thumbnails (list rows)
 * or a modest square preview (detail page), so we can compress harder than
 * order item photos to keep the catalog light.
 */
export const PRODUCT_IMAGE_COMPRESS = {
  maxDimension: 700,
  quality: 0.6,
  skipBelowBytes: 60 * 1024,
  maxSourceBytes: 20 * 1024 * 1024,
} as const;

export type ImageCompressOptions = {
  maxDimension: number;
  quality: number;
  skipBelowBytes: number;
};

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Could not read that image. Try another photo."));
    };
    img.src = url;
  });
}

function canvasToJpegBlob(
  canvas: HTMLCanvasElement,
  quality: number,
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error("Image compression failed."));
          return;
        }
        resolve(blob);
      },
      "image/jpeg",
      quality,
    );
  });
}

/**
 * Compresses a photo for fast upload/storage.
 * Returns a JPEG File, resized and re-encoded per the given options.
 */
export async function compressImage(
  file: File,
  options: ImageCompressOptions = ORDER_IMAGE_COMPRESS,
): Promise<File> {
  if (file.size <= options.skipBelowBytes && file.type === "image/jpeg") {
    return file;
  }

  const img = await loadImage(file);
  const longest = Math.max(img.naturalWidth || img.width, img.naturalHeight || img.height);
  const scale =
    longest > options.maxDimension ? options.maxDimension / longest : 1;

  const width = Math.max(1, Math.round((img.naturalWidth || img.width) * scale));
  const height = Math.max(1, Math.round((img.naturalHeight || img.height) * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Image compression is not supported in this browser.");

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  let quality: number = options.quality;
  let blob = await canvasToJpegBlob(canvas, quality);

  // One more, harder pass if still large.
  if (blob.size > 400 * 1024) {
    quality = Math.max(0.4, options.quality - 0.07);
    blob = await canvasToJpegBlob(canvas, quality);
  }

  // Prefer original only if somehow smaller (tiny PNGs, etc.)
  if (file.size <= blob.size && file.type.startsWith("image/")) {
    return file;
  }

  const baseName = file.name.replace(/\.[^.]+$/, "") || "item";
  return new File([blob], `${baseName}.jpg`, {
    type: "image/jpeg",
    lastModified: Date.now(),
  });
}

/** @deprecated Prefer compressImage(file, ORDER_IMAGE_COMPRESS) */
export async function compressOrderImage(file: File): Promise<File> {
  return compressImage(file, ORDER_IMAGE_COMPRESS);
}
