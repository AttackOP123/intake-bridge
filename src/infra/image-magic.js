/**
 * Image binary validator verifying real file type from leading magic bytes.
 * Rejects spoofed MIME types, oversized images, and malformed base64 payloads.
 * @module infra/image-magic
 */

import { INPUT_LIMITS } from "../domain/config.js";
import { AppError, ERROR_CODES } from "../domain/errors.js";

const BASE64_RE = /^[A-Za-z0-9+/]+={0,2}$/;

/**
 * Detect actual image MIME type from file header magic bytes.
 * @param {Buffer} buf
 * @returns {"image/jpeg" | "image/png" | "image/webp" | null}
 */
export function detectImageMimeFromBytes(buf) {
  if (buf.length < 12) {
    return null;
  }
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return "image/jpeg";
  }
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return "image/png";
  }
  const riff = buf.subarray(0, 4).toString("ascii");
  const webp = buf.subarray(8, 12).toString("ascii");
  if (riff === "RIFF" && webp === "WEBP") {
    return "image/webp";
  }
  return null;
}

/**
 * Decode and validate an uploaded image against count, size, and magic-byte rules.
 * @param {import("../domain/types.js").ImageInput} image
 * @returns {{ mimeType: string, dataBase64: string, byteLength: number }}
 */
export function validateImagePayload(image) {
  if (!image || typeof image !== "object") {
    throw new AppError(ERROR_CODES.INVALID_IMAGE, 400, "Invalid image entry.");
  }
  if (!INPUT_LIMITS.ALLOWED_IMAGE_MIME_TYPES.includes(/** @type {any} */ (image.mimeType))) {
    throw new AppError(ERROR_CODES.INVALID_IMAGE, 400, "Unsupported image MIME type.");
  }
  const cleanBase64 = typeof image.dataBase64 === "string" ? image.dataBase64.trim() : "";
  if (!cleanBase64 || cleanBase64.length % 4 !== 0 || !BASE64_RE.test(cleanBase64)) {
    throw new AppError(ERROR_CODES.INVALID_IMAGE, 400, "Invalid base64 image encoding.");
  }
  const buffer = Buffer.from(cleanBase64, "base64");
  if (buffer.length === 0 || buffer.length > INPUT_LIMITS.MAX_IMAGE_BYTES) {
    throw new AppError(
      ERROR_CODES.INVALID_IMAGE,
      400,
      `Image exceeds maximum allowed size of ${INPUT_LIMITS.MAX_IMAGE_BYTES} bytes.`
    );
  }
  const detectedMime = detectImageMimeFromBytes(buffer);
  if (!detectedMime || detectedMime !== image.mimeType) {
    throw new AppError(
      ERROR_CODES.INVALID_IMAGE,
      400,
      "Image bytes do not match a supported JPEG, PNG, or WebP header."
    );
  }
  return {
    mimeType: detectedMime,
    dataBase64: cleanBase64,
    byteLength: buffer.length,
  };
}
