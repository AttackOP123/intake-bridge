import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  beginCheckRun,
  createAppStoreState,
  finishCheckRun,
  resetSessionContext,
} from "../../src/domain/app-store.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");

function readWebJsBundle() {
  const dir = path.join(ROOT, "web", "js");
  return readdirSync(dir)
    .filter((f) => f.endsWith(".js"))
    .map((f) => readFileSync(path.join(dir, f), "utf8"))
    .join("\n");
}

describe("bug-log regression invariants", () => {
  it("BUG-01/02: rejects stale check completions and guards concurrent submits", () => {
    const webJs = readWebJsBundle();
    assert.ok(webJs.includes("new AbortController()"));
    assert.ok(webJs.includes("state.abortCtrl?.abort()"));
    assert.ok(
      webJs.includes("btn.disabled = busy") && webJs.includes("setSubmitBusy(submitBtn, true)")
    );

    const s0 = createAppStoreState(null, 100);
    const first = beginCheckRun(s0, 200);
    const second = beginCheckRun(first.next, 300);
    const lateFirst = finishCheckRun(
      second.next,
      first.seq,
      /** @type {any} */ ({ requestId: "a" })
    );
    assert.equal(lateFirst.accepted, false);
    const validSecond = finishCheckRun(
      lateFirst.next,
      second.seq,
      /** @type {any} */ ({ requestId: "b" })
    );
    assert.equal(validSecond.accepted, true);
    assert.equal(validSecond.next.lastReport?.requestId, "b");
  });

  it("BUG-03: global error fallback preserves input, keeps Call 112 visible, and stores metadata only", () => {
    const shellJs = readFileSync(path.join(ROOT, "web", "js", "ui-shell.js"), "utf8");
    assert.ok(shellJs.includes('window.addEventListener("error"'));
    assert.ok(shellJs.includes('window.addEventListener("unhandledrejection"'));
    assert.ok(
      shellJs.includes('document.getElementById("top-call-112")?.classList.remove("hidden")')
    );
    assert.ok(shellJs.includes("state.lastClientErrorMeta = { kind, name, at: Date.now() }"));
  });

  it("BUG-04: theme-init.js wraps localStorage in try/catch and defaults dark in <head>", () => {
    const themeInit = readFileSync(path.join(ROOT, "web", "js", "theme-init.js"), "utf8");
    const html = readFileSync(path.join(ROOT, "web", "index.html"), "utf8");
    assert.ok(themeInit.includes("try {") && themeInit.includes("} catch {"));
    assert.ok(themeInit.includes('"dark"'));
    assert.ok(html.includes('<script src="./js/theme-init.js"></script>'));
    assert.ok(html.includes("viewport-fit=cover"));
  });

  it("BUG-05/07/08: supports Quick Mode Escape/Back and clears timers/media/photos on Clear and pagehide", () => {
    const qmJs = readFileSync(path.join(ROOT, "web", "js", "quick-mode-ui.js"), "utf8");
    const webJs = readWebJsBundle();
    assert.ok(qmJs.includes("window.history.pushState"));
    assert.ok(qmJs.includes('"popstate"'));
    assert.ok(qmJs.includes('ev.key === "Escape"'));
    assert.ok(webJs.includes("clearToastTimer()"));
    assert.ok(webJs.includes("stopActiveMediaAndTimers(true)"));
    assert.ok(webJs.includes('window.addEventListener("pagehide"'));
    assert.equal(resetSessionContext(createAppStoreState("dark", 1), 2).confirmedPhotos.size, 0);
  });

  it("BUG-14: service worker waits for explicit user tap and never auto-reloads on controllerchange", () => {
    const swJs = readFileSync(path.join(ROOT, "web", "sw.js"), "utf8");
    const shellJs = readFileSync(path.join(ROOT, "web", "js", "ui-shell.js"), "utf8");
    assert.ok(swJs.includes('msgEvent.data?.type === "SKIP_WAITING"'));
    assert.equal(shellJs.includes("controllerchange"), false);
    assert.ok(shellJs.includes('postMessage({ type: "SKIP_WAITING" })'));
  });

  it("BUG-15..18: guards Quick Mode answer reset, focus token, manifest dark colors, and i18n context preservation", () => {
    const qmJs = readFileSync(path.join(ROOT, "web", "js", "quick-mode-ui.js"), "utf8");
    const stylesDir = path.join(ROOT, "web", "styles");
    const css = readdirSync(stylesDir)
      .filter((f) => f.endsWith(".css"))
      .map((f) => readFileSync(path.join(stylesDir, f), "utf8"))
      .join("\n");
    const presenterJs = readFileSync(path.join(ROOT, "web", "js", "report-presenter.js"), "utf8");
    const manifest = JSON.parse(
      readFileSync(path.join(ROOT, "web", "manifest.webmanifest"), "utf8")
    );
    assert.ok(qmJs.includes("delete answers["));
    assert.equal(css.includes("--focus-ring"), false);
    assert.ok(css.includes("var(--focus)"));
    assert.equal(manifest.background_color, "#1F2D45");
    assert.equal(manifest.theme_color, "#1F2D45");
    assert.ok(presenterJs.includes("selectGuidance({"));
  });
});
