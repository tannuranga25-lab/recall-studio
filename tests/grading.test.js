import test from "node:test";
import assert from "node:assert/strict";
import {
  gradeLocal,
  noteConcepts,
  speakingStats,
  averageGap,
} from "../src/grader.js";
import { emptySession } from "../src/session.js";

test("Markdown headings are skipped and a multi-sentence bullet stays one concept", () => {
  assert.deepEqual(
    noteConcepts(
      "# Memory\n- A queue preserves order. It serves the first arrival.\n- A stack serves the last arrival.",
    ),
    [
      "A queue preserves order. It serves the first arrival.",
      "A stack serves the last arrival.",
    ],
  );
});
test("notes-only grading accepts common paraphrases and distinguishes omitted notes", () => {
  const result = gradeLocal(
    "- Binary search requires sorted data.\n- Each step discards half the range.",
    "Binary search needs sorted data.",
    null,
  );
  assert.equal(result.coverage, 50);
  assert.equal(result.correctness, 100);
  assert.equal(result.stats.wpm, null);
  assert.equal(result.stats.pointFirst, true);
});
for (const [name, note, claim] of [
  [
    "negation",
    "A queue preserves arrival order.",
    "A queue does not preserve arrival order.",
  ],
  ["numbers", "The batch contains 10 items.", "The batch contains 20 items."],
  [
    "reversed roles",
    "The client calls the server.",
    "The server calls the client.",
  ],
])
  test("flags " + name + " against the original note", () => {
    const r = gradeLocal(note, claim, 10);
    assert.equal(r.claims[0].status, "review");
    assert.equal(r.correctness, 0);
    assert.equal(r.claims[0].note, note);
  });
test("unverified material yields no factual score; an unrelated opening is detected", () => {
  const r = gradeLocal(
    "Binary search requires sorted data.",
    "Flowers bloom in spring.",
    null,
  );
  assert.equal(r.correctness, null);
  assert.equal(r.coverage, 0);
  assert.equal(r.stats.pointFirst, false);
});
test("known duration measures WPM and filler occurrences; missing duration stays unknown", () => {
  const r = speakingStats(
    "Um, you know, the queue serves items in order.",
    4,
    true,
  );
  assert.equal(r.fillers, 2);
  assert.equal(r.wpm, 135);
  assert.equal(speakingStats("Hello", null, false).wpm, null);
});
test("new practice starts with empty notes, transcript and feedback", () => {
  const session = emptySession();
  assert.equal(session.notes, "");
  assert.equal(session.transcript, "");
  assert.equal(session.result, null);
});
test("calibration excludes missing manual or machine scores", () => {
  assert.equal(averageGap([]), null);
  assert.equal(
    averageGap([
      { manual: null, result: {} },
      {
        manual: { coverage: 80, correctness: 10, clarity: 92 },
        result: { coverage: 90, correctness: null, clarity: 92 },
      },
    ]),
    5,
  );
});
