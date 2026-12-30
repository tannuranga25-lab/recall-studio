import { prefsOf, levels } from "./ai/config.js";
const normalize = (s) =>
  s.normalize("NFKC").trim().replace(/\s+/g, " ").toLowerCase();
export const dayKey = (date) => {
  const d = new Date(date);
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
};
export function addDays(day, count) {
  const d = new Date(day + "T12:00:00");
  d.setDate(d.getDate() + count);
  return dayKey(d);
}
export function buildProfile(history, now = new Date()) {
  const events = [],
    topics = new Map(),
    concepts = new Map(),
    recurring = new Map();
  for (const session of [...history].sort(
    (a, b) => new Date(a.date) - new Date(b.date),
  )) {
    if (!session.result || !Number.isFinite(Date.parse(session.date))) continue;
    const topic = normalize(session.title),
      r = session.result,
      list = topics.get(topic) || [];
    list.push(session);
    topics.set(topic, list);
    for (const c of r.concepts)
      events.push({
        topic: session.title,
        note: c.note,
        sessionId: session.id,
        date: session.date,
        level: prefsOf(session).difficulty,
        source: r.engine,
        status: c.status,
      });
    for (const turn of session.practice?.turns || [])
      if (turn.attempts?.length) {
        for (const a of turn.attempts)
          events.push({
            topic: session.title,
            note: turn.note,
            sessionId: session.id,
            date: a.date,
            level: turn.level,
            source: a.engine + " viva",
            status:
              a.verdict === "correct"
                ? "covered"
                : a.verdict === "partial"
                  ? "partial"
                  : "missed",
          });
      }
    for (const m of r.ai?.misconceptions || []) {
      const note = r.concepts.find((c) => c.id === m.noteId)?.note;
      if (!note) continue;
      const id = JSON.stringify([topic, normalize(note), m.kind]);
      const item = recurring.get(id) || {
        topic: session.title,
        note,
        kind: m.kind,
        sessions: new Set(),
      };
      item.sessions.add(session.id);
      recurring.set(id, item);
    }
  }
  for (const e of events.sort((a, b) => new Date(a.date) - new Date(b.date))) {
    const id = JSON.stringify([normalize(e.topic), normalize(e.note)]),
      prev = concepts.get(id),
      day = dayKey(e.date);
    const successes =
      e.status === "covered"
        ? (prev?.streak || 0) +
          (prev?.day === day && prev.status === "covered" ? 0 : 1)
        : 0;
    const days = successes ? [1, 3, 7, 14, 30][Math.min(4, successes - 1)] : 1;
    concepts.set(id, {
      ...e,
      id,
      streak: successes,
      count: (prev?.count || 0) + 1,
      day,
      due: addDays(day, days),
    });
  }
  const today = dayKey(now);
  const ordered = [...concepts.values()].sort(
    (a, b) =>
      Number(b.due <= today) - Number(a.due <= today) ||
      Number(a.status === "covered") - Number(b.status === "covered") ||
      a.due.localeCompare(b.due) ||
      a.id.localeCompare(b.id),
  );
  return {
    topics: [...topics.values()],
    concepts: ordered,
    recurring: [...recurring.values()].filter((x) => x.sessions.size >= 2),
    today,
  };
}
export function changes(first, second) {
  const old = new Map(
    first.result.concepts.map((c) => [normalize(c.note), c.status]),
  );
  return second.result.concepts
    .filter((c) => old.has(normalize(c.note)))
    .map((c) => ({
      note: c.note,
      before: old.get(normalize(c.note)),
      after: c.status,
    }));
}
export function targetNotes(session) {
  const items = session.result?.concepts || [];
  return [
    ...items.filter((c) => c.status !== "covered"),
    ...items.filter((c) => c.status === "covered"),
  ].map((c) => c.note);
}
