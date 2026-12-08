/**
 * Safe static file resolution, Cache-Control selection, and HTTP error responses
 * for the zero-dependency Cloud Run Node server.
 * @module adapters/cloudrun/static
 */

import { createReadStream, existsSync, statSync } from "node:fs";
import path from "node:path";
import { AppError, ERROR_CODES, toProblemJson } from "../../src/domain/errors.js";
import { SECURITY_HEADERS } from "../netlify/http-adapter.mjs";

/** @type {Record<string, string>} */
const MIME_TYPES = Object.freeze({
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
});

const HASHED_ASSET_RE = /\.[a-f0-9]{8}\.(js|css)$/i;
const CACHE_ONE_YEAR_IMMUTABLE = "public, max-age=31536000, immutable";

/**
 * Send an application/problem+json response with strict security headers.
 * @param {import("node:http").ServerResponse} res
 * @param {AppError | unknown} err
 * @param {string} requestId
 */
export function sendProblemResponse(res, err, requestId) {
  const problem = toProblemJson(err, requestId);
  res.writeHead(problem.status, {
    ...SECURITY_HEADERS,
    "Content-Type": "application/problem+json; charset=utf-8",
    "X-Request-Id": requestId,
  });
  res.end(JSON.stringify(problem));
}

/**
 * Resolve safe path inside distDir or return AppError on invalid encoding/traversal.
 * @param {string} urlPath
 * @param {string} distDir
 * @returns {{ error?: AppError, filePath?: string }}
 */
function resolveSafeStaticPath(urlPath, distDir) {
  let cleanPath;
  try {
    cleanPath = decodeURIComponent(urlPath.split("?")[0]);
  } catch {
    return { error: new AppError(ERROR_CODES.VALIDATION_ERROR, 400, "Malformed request path.") };
  }
  const relative = cleanPath === "/" ? "index.html" : cleanPath.replace(/^\/+/, "");
  const resolved = path.resolve(distDir, relative);
  if (!resolved.startsWith(distDir + path.sep) && resolved !== path.join(distDir, "index.html")) {
    return { error: new AppError(ERROR_CODES.NOT_FOUND, 404, "File not found.") };
  }
  let filePath = resolved;
  if (!existsSync(filePath) || statSync(filePath).isDirectory()) {
    filePath = path.join(distDir, "index.html");
  }
  return existsSync(filePath) ? { filePath } : {};
}

/**
 * Determine Cache-Control policy for hashed, document, or static asset files.
 * @param {string} filePath
 * @returns {string}
 */
function resolveCacheControl(filePath) {
  const baseName = path.basename(filePath);
  if (HASHED_ASSET_RE.test(baseName)) {
    return CACHE_ONE_YEAR_IMMUTABLE;
  }
  if (path.extname(filePath).toLowerCase() === ".html" || baseName === "sw.js") {
    return "no-cache";
  }
  return "public, max-age=3600";
}

/**
 * Serve one static file from distDir with traversal protection and cache headers.
 * @param {string} urlPath
 * @param {string} distDir
 * @param {import("node:http").ServerResponse} res
 * @param {string} requestId
 */
export function serveStaticFile(urlPath, distDir, res, requestId) {
  const resolved = resolveSafeStaticPath(urlPath, distDir);
  if (resolved.error) {
    sendProblemResponse(res, resolved.error, requestId);
    return;
  }
  if (!resolved.filePath) {
    res.writeHead(404, { ...SECURITY_HEADERS, "X-Request-Id": requestId });
    res.end("Not found");
    return;
  }
  const ext = path.extname(resolved.filePath).toLowerCase();
  res.writeHead(200, {
    ...SECURITY_HEADERS,
    "Content-Type": MIME_TYPES[ext] ?? "application/octet-stream",
    "Cache-Control": resolveCacheControl(resolved.filePath),
    "X-Request-Id": requestId,
  });
  createReadStream(resolved.filePath).pipe(res);
}
