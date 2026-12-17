import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { put } from "@vercel/blob";
import { ALLOWED_IMAGE_MIME_TYPES, MAX_IMAGE_SIZE_BYTES } from "./constants";

export class UploadValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UploadValidationError";
  }
}

export class StorageConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "StorageConfigError";
  }
}

const MIME_TO_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};

export function detectImageMimeFromBytes(bytes: Uint8Array): string | null {
  if (bytes.length < 12) return null;
  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "image/png";
  }
  // GIF: GIF87a or GIF89a
  if (
    bytes[0] === 0x47 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x38 &&
    (bytes[4] === 0x37 || bytes[4] === 0x39) &&
    bytes[5] === 0x61
  ) {
    return "image/gif";
  }
  // WEBP: RIFF....WEBP
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp";
  }
  return null;
}

export function validateImageBuffer(
  bytes: Uint8Array,
  declaredMime: string
): { mimeType: string; ext: string } {
  if (bytes.byteLength === 0) {
    throw new UploadValidationError("Uploaded image file is empty.");
  }
  if (bytes.byteLength > MAX_IMAGE_SIZE_BYTES) {
    throw new UploadValidationError("Image exceeds the 5 MB size limit.");
  }
  if (
    !ALLOWED_IMAGE_MIME_TYPES.includes(
      declaredMime as (typeof ALLOWED_IMAGE_MIME_TYPES)[number]
    )
  ) {
    throw new UploadValidationError(
      "Unsupported file type. Upload a JPEG, PNG, WebP, or GIF image."
    );
  }
  const detected = detectImageMimeFromBytes(bytes);
  if (!detected || detected !== declaredMime) {
    throw new UploadValidationError(
      "File content does not match a valid JPEG, PNG, WebP, or GIF image."
    );
  }
  return { mimeType: detected, ext: MIME_TO_EXT[detected] };
}

export async function storeListingImage(params: {
  bytes: Uint8Array;
  declaredMime: string;
  userId: string;
}): Promise<{ url: string; storage: "vercel-blob" | "local-dev" }> {
  const { mimeType, ext } = validateImageBuffer(
    params.bytes,
    params.declaredMime
  );
  const blobToken = process.env.BLOB_READ_WRITE_TOKEN?.trim();
  const isProd =
    process.env.VERCEL === "1" || process.env.NODE_ENV === "production";

  if (blobToken) {
    const pathname = `listings/${params.userId}/${crypto.randomUUID()}.${ext}`;
    const blob = await put(pathname, Buffer.from(params.bytes), {
      access: "public",
      contentType: mimeType,
      token: blobToken,
    });
    return { url: blob.url, storage: "vercel-blob" };
  }

  if (isProd) {
    throw new StorageConfigError(
      "Image upload storage is not configured. Set BLOB_READ_WRITE_TOKEN for Vercel Blob."
    );
  }

  // Local development only (never enabled in production)
  const dir = path.join(process.cwd(), ".local-uploads");
  await fs.mkdir(dir, { recursive: true });
  const filename = `${crypto.randomUUID()}.${ext}`;
  await fs.writeFile(path.join(dir, filename), params.bytes);
  return { url: `/api/uploads/${filename}`, storage: "local-dev" };
}
