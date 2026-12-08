import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  beginCheckRun,
  createAppStoreState,
  finishCheckRun,
  resetSessionContext,
  setPhotoConfirmation,
} from "../../src/domain/app-store.js";

describe("domain app store transitions", () => {
  it("initializes with dark-first default theme and rejects stale sequences", () => {
    const s0 = createAppStoreState(null, 1000);
    assert.equal(s0.themePref, "dark");
    assert.equal(s0.isSubmitting, false);

    const run1 = beginCheckRun(s0, 2000);
    assert.equal(run1.seq, 1);
    assert.equal(run1.next.isSubmitting, true);

    const run2 = beginCheckRun(run1.next, 3000);
    assert.equal(run2.seq, 2);

    const stale = finishCheckRun(run2.next, 1, /** @type {any} */ ({ requestId: "old" }));
    assert.equal(stale.accepted, false);
    assert.equal(stale.next.isSubmitting, true);

    const fresh = finishCheckRun(run2.next, 2, /** @type {any} */ ({ requestId: "new" }));
    assert.equal(fresh.accepted, true);
    assert.equal(fresh.next.isSubmitting, false);
    assert.equal(fresh.next.lastReport?.requestId, "new");
  });

  it("resets transient session context and toggles photo confirmations cleanly", () => {
    let s = createAppStoreState("light", 500);
    s = setPhotoConfirmation(s, "heavy_bleeding", true);
    assert.equal(s.confirmedPhotos.has("heavy_bleeding"), true);

    s = setPhotoConfirmation(s, "heavy_bleeding", false);
    assert.equal(s.confirmedPhotos.has("heavy_bleeding"), false);

    s = { ...setPhotoConfirmation(s, "smoke_fire", true), clientLocationLine: "Gate 2" };
    const cleared = resetSessionContext(s, 900);
    assert.equal(cleared.confirmedPhotos.size, 0);
    assert.equal(cleared.clientLocationLine, "");
    assert.equal(cleared.lastReport, null);
    assert.equal(cleared.themePref, "light");
  });
});
