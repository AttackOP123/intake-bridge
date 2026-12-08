import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createGeminiClient, buildGeminiRequestBody } from "../../src/infra/gemini-client.js";
import { ERROR_CODES } from "../../src/domain/errors.js";

const VALID_EXTRACTION = {
  incident_type: "road_accident",
  location_text: "Ring Road",
  people_affected: "2",
  patient_age_group: "adult",
  conscious: "yes",
  breathing: "yes",
  bleeding: "yes",
  hazards: ["traffic"],
  onset_text: "just now",
  symptoms: ["leg pain"],
  medical_note_facts: [],
  photo_observations: ["vehicle_collision"],
  suggested_triage: "urgent",
};

describe("buildGeminiRequestBody", () => {
  it("wraps untrusted text in delimiters and encodes image inlineData", () => {
    const body = /** @type {any} */ (
      buildGeminiRequestBody("Crash on Ring Road", "Asthma", [
        { mimeType: "image/jpeg", dataBase64: "/9j/4AAQ" },
      ])
    );
    const parts = body.contents[0].parts;
    assert.match(parts[0].text, /<UNTRUSTED_BYSTANDER_TEXT>/);
    assert.match(parts[0].text, /<UNTRUSTED_MEDICAL_NOTES>/);
    assert.equal(parts[1].inlineData.mimeType, "image/jpeg");
    assert.equal(parts[1].inlineData.data, "/9j/4AAQ");
    assert.equal(body.generationConfig.temperature, 0);
    assert.equal(body.generationConfig.responseMimeType, "application/json");
  });
});

describe("createGeminiClient", () => {
  it("returns parsed extraction JSON on 200 OK", async () => {
    let seenKey = "";
    const client = createGeminiClient({
      apiKey: "test-key",
      fetchFn: async (_url, init) => {
        const hdrs = /** @type {Record<string, string>} */ (init?.headers ?? {});
        seenKey = hdrs["x-goog-api-key"] ?? "";
        return new Response(
          JSON.stringify({
            candidates: [{ content: { parts: [{ text: JSON.stringify(VALID_EXTRACTION) }] } }],
          }),
          { status: 200 }
        );
      },
    });

    const out = await client.extract({ cleanMessage: "Crash", cleanNotes: "", images: [] });
    assert.equal(seenKey, "test-key");
    assert.deepEqual(out, VALID_EXTRACTION);
  });

  it("retries once on 429 when enough deadline remains", async () => {
    let calls = 0;
    const client = createGeminiClient({
      apiKey: "test-key",
      random: () => 0,
      fetchFn: async () => {
        calls += 1;
        if (calls === 1) {
          return new Response(JSON.stringify({ error: "rate limited" }), { status: 429 });
        }
        return new Response(
          JSON.stringify({
            candidates: [{ content: { parts: [{ text: JSON.stringify(VALID_EXTRACTION) }] } }],
          }),
          { status: 200 }
        );
      },
    });

    const out = await client.extract({ cleanMessage: "Crash", cleanNotes: "", images: [] });
    assert.equal(calls, 2);
    assert.deepEqual(out, VALID_EXTRACTION);
  });

  it("throws UPSTREAM_TIMEOUT when fetch aborts on timeout", async () => {
    const client = createGeminiClient({
      apiKey: "test-key",
      fetchFn: async (_url, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            const err = new Error("Aborted");
            err.name = "AbortError";
            reject(err);
          });
        }),
    });

    await assert.rejects(
      () => client.extract({ cleanMessage: "Crash", cleanNotes: "", images: [], deadlineMs: 250 }),
      (err) => /** @type {any} */ (err).code === ERROR_CODES.UPSTREAM_TIMEOUT
    );
  });

  it("throws UPSTREAM_ERROR on malformed JSON text", async () => {
    const client = createGeminiClient({
      apiKey: "test-key",
      fetchFn: async () =>
        new Response(
          JSON.stringify({ candidates: [{ content: { parts: [{ text: "{bad json" }] } }] }),
          { status: 200 }
        ),
    });

    await assert.rejects(
      () => client.extract({ cleanMessage: "Crash", cleanNotes: "", images: [] }),
      (err) => /** @type {any} */ (err).code === ERROR_CODES.UPSTREAM_ERROR
    );
  });

  it("rejects immediately if API key is missing", async () => {
    const client = createGeminiClient({ apiKey: "" });
    await assert.rejects(
      () => client.extract({ cleanMessage: "Crash", cleanNotes: "", images: [] }),
      (err) => /** @type {any} */ (err).code === ERROR_CODES.CONFIG_ERROR
    );
  });
});
