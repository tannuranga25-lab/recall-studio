export const metrics = ["coverage", "correctness", "clarity"];
export const fillerPattern =
  /\b(you know|i mean|sort of|kind of|basically|actually|like|u+m+|u+h+|erm+)\b/giu;
export const words = (text) =>
  text.match(
    /[\p{L}\p{N}][\p{L}\p{M}\p{N}]*(?:['’.-][\p{L}\p{N}][\p{L}\p{M}\p{N}]*)*/gu,
  ) || [];
export const clock = (value) => {
  const seconds = Math.max(0, Math.floor(value || 0));
  return [Math.floor(seconds / 60), seconds % 60]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
};
const normalized = (text) => text.toLowerCase().replace(/[’]/g, "'").trim();
const stop = new Set(
  "a an the to from and or in on for with of at by is are were was be been being it this that those these their its has have had as so then when into they them we i you my our can will would should does do did using also just very".split(
    " ",
  ),
);
const related = {
  shared: "share",
  central: "single",
  centralized: "single",
  one: "single",
  common: "share",
  holds: "store",
  keeps: "store",
  stores: "store",
  sends: "dispatch",
  dispatches: "dispatch",
  gets: "read",
  selects: "read",
  reads: "read",
  retrieves: "read",
  fetches: "read",
  creates: "produce",
  produces: "produce",
  returns: "produce",
  builds: "produce",
  changes: "update",
  updates: "update",
  current: "present",
  existing: "present",
  following: "next",
  new: "next",
  fast: "quick",
  quick: "quick",
  grows: "increase",
  increases: "increase",
  rises: "increase",
  decreases: "decrease",
  falls: "decrease",
  requires: "require",
  needs: "require",
  allows: "allow",
  permits: "allow",
};
function tokens(text) {
  return words(normalized(text.replace(fillerPattern, " ")))
    .filter((w) => !stop.has(w))
    .map((w) => {
      if (related[w]) return related[w];
      if (/ies$/.test(w) && w.length > 4) return w.slice(0, -3) + "y";
      if (/s$/.test(w) && !/(ss|us|is)$/.test(w) && w.length > 3)
        return w.slice(0, -1);
      return w;
    });
}
const cleanLine = (line) =>
  line
    .replace(/^\s*(?:#{1,6}\s+|[-*+>]\s+|\d+[.)]\s+)/u, "")
    .replace(/[*_\x60]/g, "")
    .trim();
export function segments(text) {
  const chunks = text
    .split(/\n+|(?<=[.!?;।])\s+/u)
    .map(cleanLine)
    .filter(Boolean);
  return chunks.filter((line) => tokens(line).length);
}
export function noteConcepts(notes) {
  const points = notes.split(/\n+/u).flatMap((line) => {
    if (/^\s*#{1,6}\s/.test(line)) return [];
    if (/^\s*(?:[-*+>]\s+|\d+[.)]\s+)/u.test(line)) {
      const point = cleanLine(line);
      return tokens(point).length ? [point] : [];
    }
    return segments(line);
  });
  return Array.from(new Set(points.length ? points : segments(notes)));
}
function similarity(a, b) {
  const reference = new Set(tokens(a)),
    speech = new Set(tokens(b));
  if (!reference.size || !speech.size) return 0;
  let hits = 0;
  for (const word of reference) if (speech.has(word)) hits++;
  return (
    (hits / reference.size) * 0.67 +
    (hits / Math.max(reference.size, speech.size)) * 0.33
  );
}
function potentialConflict(a, b) {
  const negatives = /\b(?:not|never|cannot|no|without|\w+n't)\b/i;
  if (negatives.test(normalized(a)) !== negatives.test(normalized(b)))
    return true;
  const numbers = (line) => words(line).filter((w) => /^\d/.test(w));
  const ref = numbers(a),
    said = numbers(b);
  if (ref.length && said.length && !said.some((n) => ref.includes(n)))
    return true;
  const left = tokens(a),
    right = tokens(b);
  const relation = left.findIndex((token) =>
    [
      "call",
      "read",
      "write",
      "include",
      "contain",
      "block",
      "activate",
      "follow",
      "precede",
      "require",
      "produce",
      "dispatch",
    ].includes(token),
  );
  if (relation > 0 && relation + 1 < left.length) {
    const verb = right.indexOf(left[relation]);
    const actor = right.indexOf(left[relation - 1]),
      object = right.indexOf(left[relation + 1]);
    if (verb > 0 && object >= 0 && object < verb && actor > verb) return true;
  }
  const first = new Set(left),
    second = new Set(right);
  return [
    ["increase", "decrease"],
    ["before", "after"],
    ["first", "last"],
    ["input", "output"],
    ["read", "write"],
  ].some(
    ([x, y]) =>
      (first.has(x) && !first.has(y) && second.has(y) && !second.has(x)) ||
      (first.has(y) && !first.has(x) && second.has(x) && !second.has(y)),
  );
}
function buildMatcher(options) {
  const index = new Map();
  const sizes = options.map((option, indexInList) => {
    const terms = new Set(tokens(option));
    for (const term of terms) {
      if (!index.has(term)) index.set(term, []);
      index.get(term).push(indexInList);
    }
    return terms.size;
  });
  return (text) => {
    const query = new Set(tokens(text)),
      counts = new Map();
    for (const term of query)
      for (const id of index.get(term) || [])
        counts.set(id, (counts.get(id) || 0) + 1);
    let bestId = -1,
      strength = 0;
    for (const [id, hits] of counts) {
      const score =
        (0.67 * hits) / query.size +
        (0.33 * hits) / Math.max(query.size, sizes[id]);
      if (score > strength || (score === strength && id < bestId)) {
        bestId = id;
        strength = score;
      }
    }
    return { text: options[bestId] || "", strength };
  };
}
const round = (n) => Math.min(100, Math.max(0, Math.round(n)));
export function speakingStats(transcript, seconds, pointFirst) {
  const count = words(transcript).length;
  const fillers = (transcript.match(fillerPattern) || []).length;
  const wpm = seconds > 0 ? Math.round((count * 60) / seconds) : null;
  const paceScore =
    wpm === null ? null : round(100 - Math.max(120 - wpm, wpm - 150, 0) * 1.2);
  const fillerScore = round(100 - (400 * fillers) / Math.max(1, count));
  const weighted = [
    [fillerScore, 0.4],
    [pointFirst ? 100 : 35, 0.35],
  ];
  if (paceScore !== null) weighted.push([paceScore, 0.25]);
  const clarity = round(
    weighted.reduce((n, [s, w]) => n + s * w, 0) /
      weighted.reduce((n, [, w]) => n + w, 0),
  );
  return { words: count, fillers, wpm, pointFirst, clarity };
}
export function assemble(
  concepts,
  claims,
  transcript,
  seconds,
  pointFirst,
  engine,
) {
  const stats = speakingStats(transcript, seconds, pointFirst);
  const assessed = claims.filter((c) => c.status !== "unverified");
  return {
    engine,
    concepts,
    claims,
    stats,
    coverage: round(
      (100 *
        concepts.reduce(
          (n, c) => n + { covered: 1, partial: 0.5, missed: 0 }[c.status],
          0,
        )) /
        Math.max(1, concepts.length),
    ),
    correctness: assessed.length
      ? round(
          (100 * assessed.filter((c) => c.status === "supported").length) /
            assessed.length,
        )
      : null,
    clarity: stats.clarity,
  };
}
export function gradeLocal(notes, transcript, seconds) {
  const points = noteConcepts(notes),
    speech = segments(transcript);
  if (!points.length || !speech.length)
    throw new Error("Add a note and a transcript with some words to compare.");
  const matchSpeech = buildMatcher(speech),
    matchNote = buildMatcher(points);
  const concepts = points.map((note) => {
    const match = matchSpeech(note);
    const status =
      match.strength >= 0.48 && !potentialConflict(note, match.text)
        ? "covered"
        : match.strength >= 0.27
          ? "partial"
          : "missed";
    return { note, status, evidence: status === "missed" ? "" : match.text };
  });
  const claims = speech.map((quote) => {
    const match = matchNote(quote);
    const status =
      match.strength < 0.36
        ? "unverified"
        : potentialConflict(match.text, quote)
          ? "review"
          : "supported";
    return { quote, status, note: status === "unverified" ? "" : match.text };
  });
  return assemble(
    concepts,
    claims,
    transcript,
    seconds,
    similarity(points[0], speech[0]) >= 0.36 &&
      !potentialConflict(points[0], speech[0]),
    "Local estimate",
  );
}
export function averageGap(sessions) {
  const diffs = sessions.flatMap((s) =>
    metrics
      .filter(
        (k) =>
          s.manual &&
          Number.isFinite(s.manual[k]) &&
          Number.isFinite(s.result[k]),
      )
      .map((k) => Math.abs(s.manual[k] - s.result[k])),
  );
  return diffs.length
    ? Math.round((10 * diffs.reduce((a, b) => a + b, 0)) / diffs.length) / 10
    : null;
}
