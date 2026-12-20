/**
 * Shrinks a photo in the browser before it is uploaded, so the stored original
 * is a sensible size for the web (phone photos are often 4000px and 5–10 MB).
 *
 * The result is still the one image the site serves for that upload: uploaded
 * images get no separate WebP variants, so this file *is* the original.
 * Anything that cannot be decoded or would not get smaller is returned as is.
 */
const MAX_DIMENSION = 2400;
const SKIP_BELOW_BYTES = 400 * 1024;
const WEBP_QUALITY = 0.82;
const JPEG_QUALITY = 0.85;

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality: number) {
  return new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
}

function renameWithExtension(name: string, extension: string) {
  const base = name.replace(/\.[^.]+$/, "") || "slika";
  return `${base}.${extension}`;
}

export async function prepareImageUpload(file: File): Promise<File> {
  // Animated GIFs and vector images would lose their content on a canvas.
  if (!file.type.startsWith("image/") || file.type === "image/gif" || file.type === "image/svg+xml") return file;
  if (typeof createImageBitmap !== "function") return file;

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    return file;
  }

  try {
    const longest = Math.max(bitmap.width, bitmap.height);
    if (longest <= MAX_DIMENSION && file.size <= SKIP_BELOW_BYTES) return file;

    const scale = Math.min(1, MAX_DIMENSION / longest);
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const context = canvas.getContext("2d");
    if (!context) return file;
    context.imageSmoothingQuality = "high";
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

    // Safari cannot encode WebP and silently returns PNG instead, so check
    // the type and fall back to JPEG on a white background.
    let blob = await canvasToBlob(canvas, "image/webp", WEBP_QUALITY);
    if (!blob || blob.type !== "image/webp") {
      context.globalCompositeOperation = "destination-over";
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      blob = await canvasToBlob(canvas, "image/jpeg", JPEG_QUALITY);
    }
    if (!blob || blob.size >= file.size) return file;

    const extension = blob.type === "image/webp" ? "webp" : "jpg";
    return new File([blob], renameWithExtension(file.name, extension), {
      type: blob.type,
      lastModified: file.lastModified,
    });
  } catch {
    return file;
  } finally {
    bitmap.close();
  }
}
