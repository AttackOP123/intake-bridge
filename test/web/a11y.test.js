import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");

describe("accessibility and safe DOM invariants", () => {
  it("has semantic landmarks, single h1, skip link, and consent dialog in index.html", () => {
    const html = readFileSync(path.join(ROOT, "web", "index.html"), "utf8");
    assert.equal((html.match(/<h1>/g) ?? []).length, 1);
    assert.ok(html.includes('class="skip-link" href="#main-content"'));
    assert.ok(html.includes("<header"));
    assert.ok(html.includes("<main"));
    assert.ok(html.includes("<footer"));
    assert.ok(html.includes('<dialog id="consent-dialog"'));
    assert.ok(html.includes('href="tel:112"'));
  });

  it("never uses innerHTML anywhere in browser JS modules", () => {
    const jsDir = path.join(ROOT, "web", "js");
    for (const entry of readdirSync(jsDir)) {
      if (entry.endsWith(".js")) {
        const text = readFileSync(path.join(jsDir, entry), "utf8");
        assert.equal(/\.innerHTML\s*=/.test(text), false, `innerHTML assignment found in ${entry}`);
      }
    }
  });

  it("enforces 44px minimum tap targets and prefers-reduced-motion in CSS", () => {
    const stylesDir = path.join(ROOT, "web", "styles");
    const css = readdirSync(stylesDir)
      .filter((f) => f.endsWith(".css"))
      .map((f) => readFileSync(path.join(stylesDir, f), "utf8"))
      .join("\n");
    assert.ok(css.includes("min-height: 44px"));
    assert.ok(css.includes("prefers-reduced-motion: reduce"));
  });
});
