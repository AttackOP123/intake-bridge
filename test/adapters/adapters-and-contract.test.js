import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  SECURITY_HEADERS,
  createRuntime,
  handleWebCheckRequest,
  handleWebHealthRequest,
} from "../../adapters/netlify/http-adapter.mjs";
import { createAppServer } from "../../adapters/cloudrun/server.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");

describe("HTTP adapters, headers, and OpenAPI contract", () => {
  it("returns health payload with X-Request-Id and strict security headers", async () => {
    const runtime = createRuntime({ envMap: { GEMINI_MODEL: "gemini-4-hydrogen" } });
    const res = handleWebHealthRequest(
      new Request("http://localhost/api/v1/health", { method: "GET" }),
      runtime
    );
    assert.equal(res.status, 200);
    assert.ok(res.headers.get("x-request-id"));
    for (const [headerName, expectedValue] of Object.entries(SECURITY_HEADERS)) {
      assert.equal(res.headers.get(headerName.toLowerCase()), expectedValue);
    }
    const body = await res.json();
    assert.equal(body.status, "ok");
    assert.equal(body.version, "v1");
    assert.equal(typeof body.aiConfigured, "boolean");
    assert.ok(["closed", "open", "half_open"].includes(body.circuitState));
  });

  it("enforces 405, 415, and 400 problem+json contracts", async () => {
    const runtime = createRuntime({ envMap: {} });

    const wrongMethod = await handleWebCheckRequest(
      new Request("http://localhost/api/v1/check", { method: "GET" }),
      runtime
    );
    assert.equal(wrongMethod.status, 405);
    assert.match(wrongMethod.headers.get("content-type") ?? "", /application\/problem\+json/);

    const wrongType = await handleWebCheckRequest(
      new Request("http://localhost/api/v1/check", {
        method: "POST",
        headers: { "Content-Type": "text/plain" },
        body: "hello",
      }),
      runtime
    );
    assert.equal(wrongType.status, 415);

    const badJson = await handleWebCheckRequest(
      new Request("http://localhost/api/v1/check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{bad",
      }),
      runtime
    );
    assert.equal(badJson.status, 400);
    const problem = await badJson.json();
    assert.equal(problem.code, "INVALID_JSON");
    assert.ok(problem.requestId);
  });

  it("matches CheckReport schema required properties from docs/openapi.yaml", async () => {
    const openapiText = readFileSync(path.join(ROOT, "docs", "openapi.yaml"), "utf8");
    const runtime = createRuntime({ envMap: {} });
    const res = await handleWebCheckRequest(
      new Request("http://localhost/api/v1/check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: "Person has severe bleeding on arm" }),
      }),
      runtime
    );
    assert.equal(res.status, 200);
    const report = await res.json();
    const expectedKeys = [
      "requestId",
      "mode",
      "limitedCheck",
      "disclaimer",
      "showEmergencyCallBanner",
      "emergencyNumberLabel",
      "triageLevel",
      "triageReason",
      "incidentForm",
      "dispatcherScript",
      "checklist",
      "doNotList",
      "handoverBrief",
      "followUpQuestions",
      "contradictions",
      "notFoundInMessage",
      "photoConfirmations",
      "whyThisResult",
    ];
    for (const key of expectedKeys) {
      assert.ok(key in report, `Missing CheckReport key: ${key}`);
      assert.ok(openapiText.includes(`- ${key}`), `OpenAPI missing required key: ${key}`);
    }
  });

  it("serves Cloud Run Node HTTP server endpoints cleanly", async () => {
    const tempDist = mkdtempSync(path.join(tmpdir(), "ib-dist-"));
    writeFileSync(path.join(tempDist, "index.html"), "<!doctype html><h1>Intake Bridge</h1>");
    const { server } = createAppServer({ envMap: {}, distDir: tempDist });
    await new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve(undefined)));
    try {
      const addr = /** @type {import("node:net").AddressInfo} */ (server.address());
      const res = await fetch(`http://127.0.0.1:${addr.port}/api/v1/health`);
      assert.equal(res.status, 200);
      assert.equal(res.headers.get("x-content-type-options"), "nosniff");
      const data = await res.json();
      assert.equal(data.status, "ok");

      const postRes = await fetch(`http://127.0.0.1:${addr.port}/api/v1/check`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: "Person choking at table" }),
      });
      assert.equal(postRes.status, 200);
      const report = await postRes.json();
      assert.equal(report.triageLevel, "critical");
      assert.ok(postRes.headers.get("x-request-id"));

      const staticRes = await fetch(`http://127.0.0.1:${addr.port}/`);
      assert.equal(staticRes.status, 200);
      assert.equal(staticRes.headers.get("cache-control"), "no-cache");
    } finally {
      await new Promise((resolve) => server.close(() => resolve(undefined)));
      rmSync(tempDist, { recursive: true, force: true });
    }
  });

  it("blocks path traversal on Cloud Run static file handler", async () => {
    const { server } = createAppServer({ envMap: {} });
    await new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve(undefined)));
    try {
      const addr = /** @type {import("node:net").AddressInfo} */ (server.address());
      const res = await fetch(`http://127.0.0.1:${addr.port}/../../package.json`);
      assert.notEqual(res.status, 500);
      const body = await res.text();
      assert.equal(body.includes('"devDependencies"'), false);

      const badUriRes = await fetch(`http://127.0.0.1:${addr.port}/%E0%A4%A`);
      assert.equal(badUriRes.status, 400);
      assert.match(badUriRes.headers.get("content-type") ?? "", /application\/problem\+json/);
    } finally {
      await new Promise((resolve) => server.close(() => resolve(undefined)));
    }
  });

  it("includes matching CSP and security headers in netlify.toml", () => {
    const toml = readFileSync(path.join(ROOT, "netlify.toml"), "utf8");
    assert.ok(toml.includes(SECURITY_HEADERS["Content-Security-Policy"]));
    assert.ok(toml.includes('X-Content-Type-Options = "nosniff"'));
    assert.ok(toml.includes('Referrer-Policy = "no-referrer"'));
    assert.ok(
      toml.includes('Permissions-Policy = "geolocation=(self), microphone=(self), camera=()"')
    );
  });

  it("invokes Netlify Functions v2 check and health entrypoints and rejects >2MB payload", async () => {
    const netlifyHealth = (await import("../../adapters/netlify/health.mjs")).default;
    const netlifyCheck = (await import("../../adapters/netlify/check.mjs")).default;

    const hRes = netlifyHealth(new Request("http://localhost/api/v1/health", { method: "GET" }));
    assert.equal(hRes.status, 200);

    const huge = JSON.stringify({ message: "a".repeat(2_200_000) });
    const cRes = await netlifyCheck(
      new Request("http://localhost/api/v1/check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: huge,
      }),
      { ip: "127.0.0.1" }
    );
    assert.equal(cRes.status, 413);
    const problem = await cRes.json();
    assert.equal(problem.code, "PAYLOAD_TOO_LARGE");
  });
});
