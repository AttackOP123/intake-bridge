/**
 * Client-side photo resizing and JPEG re-encoding helper (strips EXIF and GPS).
 * Caps uploads to 2 photos, <= 1024px longest side, <= 500 KB each.
 * @module web/photos
 */

import { INPUT_LIMITS } from "../domain/config.js";
import { clearNode } from "./dom-utils.js";

const JPEG_QUALITIES = [0.82, 0.65, 0.5];

/**
 * Convert a Blob to a clean base64 string without data URL prefix.
 * @param {Blob} blob
 * @returns {Promise<string>}
 */
async function blobToBase64(blob) {
  const buf = await blob.arrayBuffer();
  const bytes = new Uint8Array(buf);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return window.btoa(binary);
}

/**
 * Encode drawn canvas bitmap as JPEG under MAX_IMAGE_BYTES using descending quality steps.
 * @param {OffscreenCanvas | HTMLCanvasElement} canvas
 * @param {ImageBitmap} bitmap
 * @param {number} width
 * @param {number} height
 * @returns {Promise<Blob | null>}
 */
async function encodeCanvasUnderLimit(canvas, bitmap, width, height) {
  const ctx = /** @type {CanvasRenderingContext2D | null} */ (
    /** @type {any} */ (canvas).getContext("2d")
  );
  ctx?.drawImage(bitmap, 0, 0, width, height);
  for (const quality of JPEG_QUALITIES) {
    const candidate =
      typeof OffscreenCanvas !== "undefined" && canvas instanceof OffscreenCanvas
        ? await canvas.convertToBlob({ type: "image/jpeg", quality })
        : await new Promise((resolve) =>
            /** @type {HTMLCanvasElement} */ (canvas).toBlob(
              (res) => resolve(res),
              "image/jpeg",
              quality
            )
          );
    if (candidate && candidate.size <= INPUT_LIMITS.MAX_IMAGE_BYTES) {
      return candidate;
    }
  }
  return null;
}

/**
 * Draw source image to canvas and encode as JPEG under MAX_IMAGE_BYTES.
 * @param {File} file
 * @returns {Promise<{ mimeType: string, dataBase64: string, previewUrl: string, alt: string }>}
 */
async function resizeAndEncodeJpeg(file) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, INPUT_LIMITS.MAX_IMAGE_SIDE_PX / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  /** @type {OffscreenCanvas | HTMLCanvasElement} */
  let canvas;
  if (typeof OffscreenCanvas !== "undefined") {
    canvas = new OffscreenCanvas(width, height);
  } else {
    const el = document.createElement("canvas");
    el.width = width;
    el.height = height;
    canvas = el;
  }
  const blob = await encodeCanvasUnderLimit(canvas, bitmap, width, height);
  bitmap.close();
  if (!blob) {
    throw new Error("Photo remains too large after compression.");
  }
  return {
    mimeType: "image/jpeg",
    dataBase64: await blobToBase64(blob),
    previewUrl: URL.createObjectURL(blob),
    alt: `Uploaded scene photo (${width} by ${height} pixels, metadata stripped)`,
  };
}

/**
 * Render photo preview thumbnails and remove buttons.
 * @param {HTMLElement | null} previewList
 * @param {Array<{ mimeType: string, dataBase64: string, previewUrl: string, alt: string }>} photos
 * @param {(index: number) => void} onRemove
 */
function renderPhotoPreviews(previewList, photos, onRemove) {
  if (!previewList) {
    return;
  }
  clearNode(previewList);
  photos.forEach((photo, index) => {
    const card = document.createElement("div");
    card.className = "photo-preview-item";
    const img = document.createElement("img");
    img.src = photo.previewUrl;
    img.alt = photo.alt;
    const removeBtn = document.createElement("button");
    removeBtn.type = "button";
    removeBtn.className = "btn btn-secondary btn-sm";
    removeBtn.textContent = `Remove photo ${index + 1}`;
    removeBtn.addEventListener("click", () => onRemove(index));
    card.append(img, removeBtn);
    previewList.append(card);
  });
}

/**
 * Process selected image files up to MAX_IMAGES cleanly.
 * @param {FileList | null} fileList
 * @param {Array<{ mimeType: string, dataBase64: string, previewUrl: string, alt: string }>} photos
 * @param {(msg: string) => void} announce
 */
async function appendSelectedFiles(fileList, photos, announce) {
  const files = Array.from(fileList ?? []);
  if (photos.length + files.length > INPUT_LIMITS.MAX_IMAGES) {
    announce(`You can attach up to ${INPUT_LIMITS.MAX_IMAGES} photos.`);
    return;
  }
  for (const file of files) {
    if (!file.type.startsWith("image/")) {
      announce("Only image files are supported.");
      continue;
    }
    try {
      photos.push(await resizeAndEncodeJpeg(file));
    } catch {
      announce("Could not process one photo. Try a smaller image.");
    }
  }
  announce(`${photos.length} photo(s) ready with EXIF and GPS stripped.`);
}

/**
 * Initialize photo upload input, previews, and remove buttons.
 * @param {Object} opts
 * @param {(msg: string) => void} opts.announce
 * @returns {{ getImages: () => { mimeType: string, dataBase64: string }[], clearImages: () => void }}
 */
export function initPhotoUpload({ announce }) {
  const input = /** @type {HTMLInputElement | null} */ (document.getElementById("photo-input"));
  const previewList = document.getElementById("photo-previews");
  /** @type {Array<{ mimeType: string, dataBase64: string, previewUrl: string, alt: string }>} */
  let photos = [];

  const handleRemove = (/** @type {number} */ index) => {
    const target = photos[index];
    if (target) {
      URL.revokeObjectURL(target.previewUrl);
    }
    photos = photos.filter((_, i) => i !== index);
    renderPhotoPreviews(previewList, photos, handleRemove);
    announce(`Removed photo ${index + 1}.`);
  };

  input?.addEventListener("change", async () => {
    await appendSelectedFiles(input.files, photos, announce);
    input.value = "";
    renderPhotoPreviews(previewList, photos, handleRemove);
  });

  return {
    getImages: () => photos.map((p) => ({ mimeType: p.mimeType, dataBase64: p.dataBase64 })),
    clearImages: () => {
      photos.forEach((p) => URL.revokeObjectURL(p.previewUrl));
      photos = [];
      renderPhotoPreviews(previewList, photos, handleRemove);
    },
  };
}
