/**
 * Zero-dependency Node HTTP server for Google Cloud Run and local development.
 * Serves fingerprinted dist/ static assets and /api/v1 endpoints with SIGTERM shutdown.
 * @module adapters/cloudrun/server
 */

import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { INPUT_LIMITS } from "../../src/domain/config.js";
import { AppError, ERROR_CODES } from "../../src/domain/errors.js";
import {
  createRuntime,
  handleWebCheckRequest,
  handleWebHealthRequest,
  resolveRequestId,
} from "../netlify/http-adapter.mjs";
import { sendProblemResponse, serveStaticFile } from "./static.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const DEFAULT_DIST = path.join(ROOT, "dist");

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
  res.end(await webRes.text());
}

/**
 * Convert Node headers to Web Headers and resolve client IP for API routing.
 * @param {http.IncomingMessage} req
 * @returns {{ headers: Headers, clientIp: string }}
 */
function extractRequestMeta(req) {
  const headers = new Headers();
  for (const [k, v] of Object.entries(req.headers)) {
    if (typeof v === "string") {
      headers.set(k, v);
    }
  }
  const fwd = req.headers["x-forwarded-for"];
  const ip = typeof fwd === "string" && fwd.trim() ? fwd.split(",")[0].trim() : "";
  return { headers, clientIp: ip || req.socket.remoteAddress || "unknown" };
}

/**
 * Handle /api/v1/check Node request safely and forward to Web handler.
 * @param {{ req: http.IncomingMessage, res: http.ServerResponse, urlObj: URL, runtime: ReturnType<typeof createRuntime>, requestId: string }} ctx
 */
async function handleNodeCheck({ req, res, urlObj, runtime, requestId }) {
  try {
    const { headers, clientIp } = extractRequestMeta(req);
    const method = req.method ?? "GET";
    const hasBody = method === "POST" || method === "PUT" || method === "PATCH";
    const body = hasBody ? await readNodeBody(req) : undefined;
    const webReq = new Request(urlObj.toString(), {
      method,
      headers,
      ...(body !== undefined ? { body } : {}),
    });
    await sendWebResponse(res, await handleWebCheckRequest(webReq, runtime, clientIp));
  } catch (err) {
    sendProblemResponse(res, err, requestId);
  }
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
  const rawId = req.headers["x-request-id"];
  const requestId = resolveRequestId(typeof rawId === "string" ? rawId : undefined);
  if (urlObj.pathname === "/api/v1/health") {
    const { headers } = extractRequestMeta(req);
    const webReq = new Request(urlObj.toString(), { method: req.method ?? "GET", headers });
    await sendWebResponse(res, handleWebHealthRequest(webReq, runtime));
    return;
  }
  if (urlObj.pathname === "/api/v1/check") {
    await handleNodeCheck({ req, res, urlObj, runtime, requestId });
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
