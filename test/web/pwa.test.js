import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");

describe("PWA manifest and service worker", () => {
  it("has valid manifest with standalone display and icons", () => {
    const manifest = JSON.parse(
      readFileSync(path.join(ROOT, "web", "manifest.webmanifest"), "utf8")
    );
    assert.equal(manifest.display, "standalone");
    assert.equal(manifest.start_url, "/");
    assert.ok(Array.isArray(manifest.icons) && manifest.icons.length >= 2);
    for (const icon of manifest.icons) {
      const iconPath = path.join(ROOT, "web", icon.src.replace("./", ""));
      assert.equal(existsSync(iconPath), true, `Missing icon: ${icon.src}`);
    }
  });

  it("caches static assets and explicitly skips /api/ routes in sw.js", () => {
    const swText = readFileSync(path.join(ROOT, "web", "sw.js"), "utf8");
    assert.ok(swText.includes('url.pathname.startsWith("/api/")'));
    assert.ok(swText.includes('req.mode === "navigate"'));
    assert.ok(swText.includes("/offline.html"));
    assert.ok(swText.includes("/data/guidance.json"));
    assert.ok(swText.includes("__BUILD_HASH__"));
  });
});
