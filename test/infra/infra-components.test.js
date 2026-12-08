import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createCircuitBreaker } from "../../src/infra/circuit-breaker.js";
import { createResponseCache, computeCacheKey } from "../../src/infra/cache.js";
import { createRateLimiter } from "../../src/infra/rate-limiter.js";
import { loadServerConfig } from "../../src/infra/env.js";
import { detectImageMimeFromBytes, validateImagePayload } from "../../src/infra/image-magic.js";
import { ERROR_CODES } from "../../src/domain/errors.js";

describe("circuitBreaker", () => {
  it("opens after threshold failures and moves to half_open after cooldown", () => {
    let t = 1000;
    const breaker = createCircuitBreaker({ failureThreshold: 2, cooldownMs: 5000, now: () => t });
    assert.equal(breaker.canAttempt(), true);
    breaker.recordFailure();
    assert.equal(breaker.getState(), "closed");
    breaker.recordFailure();
    assert.equal(breaker.getState(), "open");
    assert.equal(breaker.canAttempt(), false);

    t += 5000;
    assert.equal(breaker.getState(), "half_open");
    assert.equal(breaker.canAttempt(), true);
    breaker.recordSuccess();
    assert.equal(breaker.getState(), "closed");
  });
});

describe("responseCache", () => {
  it("evicts expired and LRU entries accurately", () => {
    let t = 1000;
    const cache = createResponseCache({ maxEntries: 2, ttlMs: 1000, now: () => t });
    const k1 = computeCacheKey({ id: 1 });
    const k2 = computeCacheKey({ id: 2 });
    const k3 = computeCacheKey({ id: 3 });

    cache.set(k1, /** @type {any} */ ({ id: 1 }));
    cache.set(k2, /** @type {any} */ ({ id: 2 }));
    assert.deepEqual(cache.get(k1), { id: 1 });
    cache.set(k3, /** @type {any} */ ({ id: 3 }));
    assert.equal(cache.get(k2), null);

    t += 1500;
    assert.equal(cache.get(k1), null);
  });
});

describe("rateLimiter", () => {
  it("enforces per-IP limits within window and resets after expiry", () => {
    let t = 1000;
    const limiter = createRateLimiter({ windowMs: 10_000, maxRequests: 2, now: () => t });
    assert.equal(limiter.consume("1.2.3.4").allowed, true);
    assert.equal(limiter.consume("1.2.3.4").allowed, true);
    const blocked = limiter.consume("1.2.3.4");
    assert.equal(blocked.allowed, false);
    assert.ok(blocked.retryAfterSeconds >= 1);

    t += 10_500;
    assert.equal(limiter.consume("1.2.3.4").allowed, true);
  });
});

describe("loadServerConfig", () => {
  it("accepts valid defaults and rejects invalid PORT or LOG_LEVEL", () => {
    const cfg = loadServerConfig({});
    assert.equal(cfg.port, 8080);
    assert.equal(cfg.geminiModel, "gemini-4-hydrogen");
    assert.throws(
      () => loadServerConfig({ PORT: "99999" }),
      (err) => /** @type {any} */ (err).code === ERROR_CODES.CONFIG_ERROR
    );
    assert.throws(
      () => loadServerConfig({ LOG_LEVEL: "verbose" }),
      (err) => /** @type {any} */ (err).code === ERROR_CODES.CONFIG_ERROR
    );
  });
});

describe("image magic-byte validation", () => {
  it("accepts valid JPEG, PNG, and WebP headers and rejects spoofed bytes", () => {
    const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 1, 2, 3, 4, 5, 6, 7]);
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13]);
    const webp = Buffer.concat([Buffer.from("RIFF"), Buffer.alloc(4), Buffer.from("WEBP")]);
    const spoofed = Buffer.from("<html><script>alert(1)</script></html>");

    assert.equal(detectImageMimeFromBytes(jpeg), "image/jpeg");
    assert.equal(detectImageMimeFromBytes(png), "image/png");
    assert.equal(detectImageMimeFromBytes(webp), "image/webp");
    assert.equal(detectImageMimeFromBytes(spoofed), null);

    const validOut = validateImagePayload({
      mimeType: "image/jpeg",
      dataBase64: jpeg.toString("base64"),
    });
    assert.equal(validOut.mimeType, "image/jpeg");

    assert.throws(
      () =>
        validateImagePayload({
          mimeType: "image/jpeg",
          dataBase64: spoofed.toString("base64"),
        }),
      (err) => /** @type {any} */ (err).code === ERROR_CODES.INVALID_IMAGE
    );
  });

  it("rejects mismatched MIME declarations, invalid base64, and oversize images", () => {
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13]);
    assert.throws(
      () => validateImagePayload({ mimeType: "image/jpeg", dataBase64: png.toString("base64") }),
      (err) => /** @type {any} */ (err).code === ERROR_CODES.INVALID_IMAGE
    );
    assert.throws(
      () => validateImagePayload({ mimeType: "image/jpeg", dataBase64: "not-valid-base64!" }),
      (err) => /** @type {any} */ (err).code === ERROR_CODES.INVALID_IMAGE
    );
    assert.throws(
      () =>
        validateImagePayload({
          mimeType: "image/jpeg",
          dataBase64: Buffer.alloc(600 * 1024, 0xff).toString("base64"),
        }),
      (err) => /** @type {any} */ (err).code === ERROR_CODES.INVALID_IMAGE
    );
    assert.throws(
      () => validateImagePayload({ mimeType: "image/gif", dataBase64: "R0lGODlh" }),
      (err) => /** @type {any} */ (err).code === ERROR_CODES.INVALID_IMAGE
    );
  });
});
