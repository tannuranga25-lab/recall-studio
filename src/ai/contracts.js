// These same schemas guide the model and validate its response at the trust boundary.
const text = { type: "string", minLength: 1, maxLength: 4000 };
const quote = { ...text, maxLength: 18000 };
const blank = { ...quote, minLength: 0 };
const choice = (...values) => ({ type: "string", enum: values });
const id = { type: "integer", minimum: 0 };
const object = (properties) => ({
  type: "object",
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
});
const list = (items, maxItems = 30, minItems = 0) => ({
  type: "array",
  items,
  minItems,
  maxItems,
});
const bool = { type: "boolean" };
export const dimensions = [
  "Factual recall",
  "Conceptual understanding",
  "Reasoning",
  "Application",
];
export const communication = [
  "Point first",
  "Logical flow",
  "Sentence clarity",
  "Relevance",
  "Conciseness",
  "Repetition",
  "Terminology",
  "Examples",
];
export const questionTypes = [
  "What",
  "Why",
  "How",
  "What if",
  "Difference",
  "Application",
  "Scenario",
  "Debugging",
  "Reasoning",
];
const judgment = object({
  status: choice("demonstrated", "partial", "needs review", "not observed"),
  quote: blank,
  noteId: id,
  reason: text,
});
const withFields = (names, schema) =>
  object(Object.fromEntries(names.map((name) => [name, schema])));
export const schemas = {
  evaluate: object({
    concepts: list(
      object({
        id,
        status: choice("covered", "partial", "missed"),
        evidence: blank,
      }),
      8000,
      1,
    ),
    claims: list(
      object({
        quote,
        status: choice("supported", "review", "unverified"),
        noteId: { anyOf: [id, { type: "null" }] },
      }),
      8000,
      1,
    ),
    pointFirst: bool,
    modeReview: object({ criterion: text, observation: text, exercise: text }),
    skills: withFields(dimensions, judgment),
    misconceptions: list(
      object({
        kind: choice(
          "definition",
          "relationship",
          "reversal",
          "contradiction",
          "partial",
          "confusion",
          "example",
          "assumption",
        ),
        quote,
        noteId: id,
        issue: text,
        why: text,
        correction: text,
        example: text,
        question: text,
      }),
    ),
    feedback: object({
      strength: text,
      gap: text,
      reasoning: text,
      deepen: text,
      rephrase: text,
      next: text,
      priorities: list(text, 3, 3),
    }),
    communication: withFields(communication, text),
    contextAdvice: object({ interview: text, presentation: text, exam: text }),
    extra: list(object({ noteId: id, observation: text }), 8),
  }),
  question: object({ question: text, type: choice(...questionTypes) }),
  answer: object({
    verdict: choice("correct", "partial", "incorrect", "insufficient"),
    quote,
    comment: text,
    hint: blank,
  }),
  solution: object({ explanation: text, example: text }),
  teach: object({
    simple: text,
    analogy: text,
    technical: text,
    example: text,
    mistakes: list(text, 4, 1),
    check: text,
  }),
  feynman: object({
    issues: list(
      object({
        quote,
        issue: choice(
          "jargon",
          "circular explanation",
          "missing reasoning",
          "structure",
          "unclear example",
          "repetition",
        ),
        suggestion: text,
      }),
    ),
    rewrite: text,
    challenge: text,
  }),
  compare: object({
    changes: list(
      object({
        before: quote,
        after: quote,
        judgment: choice("improved", "unchanged", "regressed"),
        why: text,
      }),
    ),
    next: text,
  }),
};
export function validate(schema, value) {
  if (schema.anyOf) return schema.anyOf.some((s) => validate(s, value));
  if (schema.enum) return schema.enum.includes(value);
  switch (schema.type) {
    case "string":
      return (
        typeof value === "string" &&
        value.trim().length >= schema.minLength &&
        value.length <= schema.maxLength
      );
    case "integer":
      return Number.isInteger(value) && value >= schema.minimum;
    case "boolean":
      return typeof value === "boolean";
    case "null":
      return value === null;
    case "array":
      return (
        Array.isArray(value) &&
        value.length >= schema.minItems &&
        value.length <= schema.maxItems &&
        value.every((v) => validate(schema.items, v))
      );
    case "object":
      return (
        !!value &&
        typeof value === "object" &&
        !Array.isArray(value) &&
        Object.keys(value).length === schema.required.length &&
        schema.required.every(
          (k) =>
            Object.hasOwn(value, k) && validate(schema.properties[k], value[k]),
        )
      );
    default:
      return false;
  }
}
export const questionKey = (text) =>
  text
    .toLowerCase()
    .normalize("NFKC")
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, " ")
    .trim();
export function parseOutput(task, raw, input) {
  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    throw new Error("invalid AI JSON");
  }
  if (!validate(schemas[task], data))
    throw new Error(
      "AI response did not match the required " + task + " schema",
    );
  const check = (ok) => {
    if (!ok)
      throw new Error("AI response contained an invalid evidence reference");
  };
  const inText = (text, part) => !!part && text.includes(part);
  if (task === "evaluate") {
    const validId = (i) =>
      Number.isInteger(i) && i >= 0 && i < input.points.length;
    check(
      data.concepts.length === input.points.length &&
        new Set(data.concepts.map((c) => c.id)).size === input.points.length,
    );
    data.concepts.forEach((c) =>
      check(
        validId(c.id) &&
          (c.status === "missed"
            ? c.evidence === ""
            : inText(input.transcript, c.evidence)),
      ),
    );
    data.claims.forEach((c) =>
      check(
        inText(input.transcript, c.quote) &&
          (c.status === "unverified" ? c.noteId === null : validId(c.noteId)),
      ),
    );
    Object.values(data.skills).forEach((s) =>
      check(
        validId(s.noteId) &&
          (s.status === "not observed"
            ? s.quote === ""
            : inText(input.transcript, s.quote)),
      ),
    );
    data.misconceptions.forEach((m) =>
      check(validId(m.noteId) && inText(input.transcript, m.quote)),
    );
    data.extra.forEach((e) =>
      check(input.reference === "Knowledge-enhanced" && validId(e.noteId)),
    );
  }
  if (
    task === "question" &&
    input.avoid?.some((q) => questionKey(q) === questionKey(data.question))
  )
    throw new Error("provider repeated an earlier question");
  if (task === "answer") {
    check(inText(input.answer, data.quote));
    if (data.verdict !== "correct") check(data.hint.trim().length > 0);
  }
  if (task === "feynman")
    data.issues.forEach((i) => check(inText(input.transcript, i.quote)));
  if (task === "compare")
    data.changes.forEach((i) =>
      check(inText(input.before, i.before) && inText(input.after, i.after)),
    );
  return data;
}
