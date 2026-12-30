import test, { beforeEach } from "node:test";
import { reviewFixture } from "./fixtures.js";
import { clearEvaluationCache } from "../src/providers.js";
beforeEach(clearEvaluationCache);
import assert from "node:assert/strict";
import { evaluate, transcribeAudio, checkKey } from "../src/providers.js";

const sentence = "A queue preserves arrival order.";
const session = { notes: sentence, transcript: sentence, duration: 10 };
const report = reviewFixture(sentence);
const json = (data) =>
  new Response(JSON.stringify(data), {
    headers: { "content-type": "application/json" },
  });
const gemini = (data) =>
  json({
    candidates: [{ content: { parts: [{ text: JSON.stringify(data) }] } }],
  });
const groq = (data) =>
  json({ choices: [{ message: { content: JSON.stringify(data) } }] });

test("zero-key grading makes zero network requests", async (t) => {
  const fetch = t.mock.method(globalThis, "fetch", () => {
    throw new Error("unexpected call");
  });
  const { result } = await evaluate(session, {});
  assert.equal(result.engine, "Local estimate");
  assert.equal(fetch.mock.callCount(), 0);
});
test("Gemini is preferred with both keys and validates exact note and speech evidence", async (t) => {
  const fetch = t.mock.method(globalThis, "fetch", async (url, init) => {
    assert.match(url, /gemini-3\.5-flash-lite:generateContent$/);
    assert.equal(init.headers["x-goog-api-key"], "test-gemini");
    assert.equal(
      JSON.parse(init.body).generationConfig.responseMimeType,
      "application/json",
    );
    return gemini(report);
  });
  const { result, notices } = await evaluate(session, {
    gemini: "test-gemini",
    groq: "test-groq",
  });
  assert.equal(result.engine, "Gemini");
  assert.equal(fetch.mock.callCount(), 1);
  assert.deepEqual(notices, []);
});
test("Gemini quota failure routes to the configured Groq model", async (t) => {
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url, init) => {
    calls.push(url);
    if (url.includes("googleapis")) return new Response(null, { status: 429 });
    assert.equal(JSON.parse(init.body).model, "llama-3.3-70b-versatile");
    assert.equal(init.headers.Authorization, "Bearer test-groq");
    return groq(report);
  });
  const { result, notices } = await evaluate(session, {
    gemini: "test-gemini",
    groq: "test-groq",
  });
  assert.equal(calls.length, 2);
  assert.equal(result.engine, "Groq");
  assert.match(notices[0], /429/);
});
test("single Groq key routes directly to Groq", async (t) => {
  t.mock.method(globalThis, "fetch", async (url) => {
    assert.match(url, /api\.groq\.com/);
    return groq(report);
  });
  assert.equal(
    (await evaluate(session, { groq: "test" })).result.engine,
    "Groq",
  );
});
test("invented speech evidence and broken responses fall back to local grading", async (t) => {
  t.mock.method(globalThis, "fetch", async (url) =>
    url.includes("googleapis")
      ? gemini({
          ...report,
          claims: [{ quote: "Invented text", status: "supported", noteId: 0 }],
        })
      : json({ choices: [{ message: { content: "invalid json" } }] }),
  );
  const { result, notices } = await evaluate(session, {
    gemini: "test",
    groq: "test",
  });
  assert.equal(result.engine, "Local estimate");
  assert.equal(notices.length, 2);
});
test("Whisper receives the original audio bytes, actual extension and requested model", async (t) => {
  t.mock.method(globalThis, "fetch", async (url, init) => {
    assert.equal(url, "https://api.groq.com/openai/v1/audio/transcriptions");
    assert.equal(init.headers.Authorization, "Bearer test");
    assert.equal(init.body.get("model"), "whisper-large-v3");
    assert.equal(init.body.get("file").name, "recall.mp4");
    assert.equal(await init.body.get("file").text(), "test audio");
    assert.match(init.body.get("prompt"), /uh/);
    return json({ text: "Um, I remember." });
  });
  assert.equal(
    await transcribeAudio(
      new Blob(["test audio"], { type: "audio/mp4" }),
      "test",
    ),
    "Um, I remember.",
  );
});
test("failed key check and empty transcription produce actionable errors", async (t) => {
  t.mock.method(globalThis, "fetch", async (url) =>
    url.includes("transcriptions")
      ? json({ text: "" })
      : new Response(null, { status: 401 }),
  );
  await assert.rejects(checkKey("groq", "test"), /key rejected/);
  await assert.rejects(
    transcribeAudio(new Blob(["abc"], { type: "audio/webm" }), "test"),
    /no speech/,
  );
});
