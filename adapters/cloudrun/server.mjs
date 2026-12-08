/**
 * Zero-dependency Node HTTP server for Google Cloud Run and local development.
 * Serves fingerprinted dist/ static assets and /api/v1 endpoints with SIGTERM shutdown.
 * @module adapters/cloudrun/server
 */

import { createReadStream, existsSync, statSync } from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { INPUT_LIMITS } from "../../src/domain/config.js";
import { AppError, ERROR_CODES, toProblemJson } from "../../src/domain/errors.js";
import {
  SECURITY_HEADERS,
  createRuntime,
  handleWebCheckRequest,
  handleWebHealthRequest,
  resolveRequestId,
} from "../netlify/http-adapter.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const DEFAULT_DIST = path.join(ROOT, "dist");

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

/**
 * Collect Node IncomingMessage body while enforcing strict byte cap.
 * @param {http.IncomingMessage} req
 * @returns {Promise<string>}
 */
function readNodeBody(req) {
  return new Promise((resolve, reject) => {
    /** @type {Buffer[]} */
    const chunks = [];
    let total = 0;
    let aborted = false;

    req.on("data", (chunk) => {
      if (aborted) {
        return;
      }
      total += chunk.length;
      if (total > INPUT_LIMITS.MAX_REQUEST_BODY_BYTES) {
        aborted = true;
        reject(
          new AppError(
            ERROR_CODES.PAYLOAD_TOO_LARGE,
            413,
            `Request body exceeds ${INPUT_LIMITS.MAX_REQUEST_BODY_BYTES} bytes.`
          )
        );
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      if (!aborted) {
        resolve(Buffer.concat(chunks).toString("utf8"));
      }
    });
    req.on("error", () => {
      if (!aborted) {
        reject(new AppError(ERROR_CODES.INTERNAL_ERROR, 500, "Failed to read request body."));
      }
    });
  });
}

/**
 * Send a Web Response through Node ServerResponse.
 * @param {http.ServerResponse} res
 * @param {Response} webRes
 */
async function sendWebResponse(res, webRes) {
  /** @type {Record<string, string>} */
  const headers = {};
  webRes.headers.forEach((value, key) => {
    headers[key] = value;
  });
  res.writeHead(webRes.status, headers);
  const text = await webRes.text();
  res.end(text);
}

/**
 * Send an application/problem+json response with security headers.
 * @param {http.ServerResponse} res
 * @param {AppError | unknown} err
 * @param {string} requestId
 */
function sendProblemResponse(res, err, requestId) {
  const problem = toProblemJson(err, requestId);
  res.writeHead(problem.status, {
    ...SECURITY_HEADERS,
    "Content-Type": "application/problem+json; charset=utf-8",
    "X-Request-Id": requestId,
  });
  res.end(JSON.stringify(problem));
}

/**
 * Serve one static file from distDir with traversal protection and cache headers.
 * @param {string} urlPath
 * @param {string} distDir
 * @param {http.ServerResponse} res
 * @param {string} requestId
 */
function serveStaticFile(urlPath, distDir, res, requestId) {
  let cleanPath;
  try {
    cleanPath = decodeURIComponent(urlPath.split("?")[0]);
  } catch {
    sendProblemResponse(
      res,
      new AppError(ERROR_CODES.VALIDATION_ERROR, 400, "Malformed request path."),
      requestId
    );
    return;
  }
  const relative = cleanPath === "/" ? "index.html" : cleanPath.replace(/^\/+/, "");
  const resolved = path.resolve(distDir, relative);
  if (!resolved.startsWith(distDir + path.sep) && resolved !== path.join(distDir, "index.html")) {
    sendProblemResponse(
      res,
      new AppError(ERROR_CODES.NOT_FOUND, 404, "File not found."),
      requestId
    );
    return;
  }

  let filePath = resolved;
  if (!existsSync(filePath) || statSync(filePath).isDirectory()) {
    filePath = path.join(distDir, "index.html");
  }
  if (!existsSync(filePath)) {
    res.writeHead(404, { ...SECURITY_HEADERS, "X-Request-Id": requestId });
    res.end("Not found");
    return;
  }

  const ext = path.extname(filePath).toLowerCase();
  const baseName = path.basename(filePath);
  const cacheControl = HASHED_ASSET_RE.test(baseName)
    ? "public, max-age=31536000, immutable"
    : ext === ".html" || baseName === "sw.js"
      ? "no-cache"
      : "public, max-age=3600";

  res.writeHead(200, {
    ...SECURITY_HEADERS,
    "Content-Type": MIME_TYPES[ext] ?? "application/octet-stream",
    "Cache-Control": cacheControl,
    "X-Request-Id": requestId,
  });
  createReadStream(filePath).pipe(res);
}

/**
 * Route an incoming Node HTTP request to API handlers or static assets.
 * @param {http.IncomingMessage} req
 * @param {http.ServerResponse} res
 * @param {ReturnType<typeof createRuntime>} runtime
 * @param {string} distDir
 */
async function routeNodeRequest(req, res, runtime, distDir) {
  const urlObj = new URL(req.url ?? "/", "http://localhost");
  const requestId = resolveRequestId(
    typeof req.headers["x-request-id"] === "string" ? req.headers["x-request-id"] : undefined
  );
  const headers = new Headers();
  for (const [k, v] of Object.entries(req.headers)) {
    if (typeof v === "string") {
      headers.set(k, v);
    }
  }

  if (urlObj.pathname === "/api/v1/health") {
    const webReq = new Request(urlObj.toString(), { method: req.method ?? "GET", headers });
    await sendWebResponse(res, handleWebHealthRequest(webReq, runtime));
    return;
  }

  if (urlObj.pathname === "/api/v1/check") {
    try {
      const hasBody = req.method === "POST" || req.method === "PUT" || req.method === "PATCH";
      const body = hasBody ? await readNodeBody(req) : undefined;
      const webReq = new Request(urlObj.toString(), {
        method: req.method ?? "GET",
        headers,
        ...(body !== undefined ? { body } : {}),
      });
      const clientIp =
        (typeof req.headers["x-forwarded-for"] === "string"
          ? req.headers["x-forwarded-for"].split(",")[0].trim()
          : undefined) ??
        req.socket.remoteAddress ??
        "unknown";
      await sendWebResponse(res, await handleWebCheckRequest(webReq, runtime, clientIp));
    } catch (err) {
      sendProblemResponse(res, err, requestId);
    }
    return;
  }

  serveStaticFile(urlObj.pathname, distDir, res, requestId);
}

/**
 * Create a configured Node HTTP server instance (usable directly in tests).
 * @param {{ envMap?: Record<string, string | undefined>, fetchFn?: typeof fetch, distDir?: string }} [opts]
 */
export function createAppServer(opts = {}) {
  const runtime = createRuntime({ envMap: opts.envMap, fetchFn: opts.fetchFn });
  const distDir = path.resolve(opts.distDir ?? DEFAULT_DIST);
  const server = http.createServer((req, res) => {
    void routeNodeRequest(req, res, runtime, distDir);
  });
  return { server, runtime };
}

const isEntrypoint =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isEntrypoint) {
  const { server, runtime } = createAppServer();
  server.listen(runtime.config.port, runtime.config.host, () => {
    runtime.deps.logger.log({
      level: "info",
      requestId: "startup",
      route: "server",
      status: 200,
      latencyMs: 0,
    });
  });

  const shutdown = () => {
    server.close(() => {
      process.exit(0);
    });
  };
  process.on("SIGTERM", shutdown);
  process.on("SIGINT", shutdown);
}
