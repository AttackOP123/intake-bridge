import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { lintCssText, lintHtmlText, lintJsText } from "../../scripts/lint-design.mjs";

describe("design policy linter", () => {
  it("flags hard-coded hex/rgba colors and unapproved red/bold usage in CSS", () => {
    const badCss = `
      .card { color: #ffffff; background: var(--critical); font-weight: 800; }
      .call-banner { color: var(--critical-on-solid); background: var(--critical); font-weight: 700; }
    `;
    const errors = lintCssText("web/styles/main.css", badCss);
    assert.equal(errors.length, 3);
  });

  it("allows critical tokens and >600 weight on allowlisted selectors", () => {
    const goodCss = `
      .call-banner { background: var(--critical); color: var(--critical-on-solid); font-weight: 700; }
      .triage-critical { background: var(--critical-tint); color: var(--critical); }
    `;
    assert.deepEqual(lintCssText("web/styles/main.css", goodCss), []);
  });

  it("rejects inline styles in HTML and JS", () => {
    assert.equal(lintHtmlText("web/index.html", '<div style="color:red">hi</div>').length, 1);
    assert.equal(lintHtmlText("web/offline.html", "<style>body{}</style>").length, 1);
    assert.equal(lintJsText("web/js/app.js", 'el.style.color = "red";').length, 1);
    assert.equal(lintJsText("web/js/app.js", 'const hex = "#123456";').length, 1);
  });

  it("rejects critical tokens on non-allowlisted selectors and >2 red elements per view", () => {
    const nonAllowlistedCss = `
      .notice { color: var(--critical); }
      .sticky-call { background: var(--critical); color: var(--critical-on-solid); font-weight: 700; }
      p { font-weight: 700; }
    `;
    const cssErrors = lintCssText("web/styles/main.css", nonAllowlistedCss);
    assert.equal(cssErrors.length, 4);

    const tooManyRedHtml = `
      <a class="call-banner" href="tel:112">Call</a>
      <div class="triage-critical">Critical</div>
      <div class="call-banner">Extra</div>
    `;
    assert.equal(lintHtmlText("web/index.html", tooManyRedHtml).length, 1);
  });
});
