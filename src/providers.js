import { assemble, gradeLocal, noteConcepts, segments } from "./grader.js";
import { defaults, prefsOf } from "./ai/config.js";
import { checkKey, generate, whisper } from "./ai/transport.js";
export { checkKey };
const personalOrigin = () => true;
export function personalKeysAllowed() {
  return true;
}
const cache = new Map();
export function clearEvaluationCache() {
  cache.clear();
}
export async function readConfig(signal) {
  const res = await fetch("/api/config", { signal });
  const contentType = res.headers?.get?.("content-type") || "";
  if (!res.ok || (contentType && !contentType.includes("application/json"))) {
    throw new Error("Provider configuration is unavailable");
  }
  return res.json();
}
async function serverPost(route, body, contentType, signal) {
  const res = await fetch("/api/" + route, {
    method: "POST",
    headers: { "Content-Type": contentType, "X-Recall-Client": "studio" },
    body,
    signal,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok)
    throw new Error(
      data.error || "Coaching service unavailable (" + res.status + ")",
    );
  return data;
}
export async function transcribeAudio(blob, key, options = {}) {
  if (options.server || !personalOrigin())
    return (
      await serverPost(
        "transcribe",
        blob,
        blob.type || "audio/webm",
        options.signal,
      )
    ).text;
  return whisper(blob, key, options.models?.whisper, options.signal);
}
export async function coach(task, input, keys, options = {}) {
  const models = { ...defaults, ...options.models };
  const byServer = !!options.server || !personalOrigin();
  const key =
    task === "evaluate"
      ? JSON.stringify([input, models, !!keys.gemini, !!keys.groq, byServer])
      : null;
  options.signal?.throwIfAborted();
  if (key && cache.has(key)) return { ...cache.get(key), cached: true };
  const output = byServer
    ? await serverPost(
        "coach",
        JSON.stringify({ task, input }),
        "application/json",
        options.signal,
      )
    : await generate(
        task,
        input,
        keys,
        models,
        options.signal,
        options.onEngine,
      );
  if (key) {
    if (cache.size >= 8) cache.delete(cache.keys().next().value);
    cache.set(key, output);
  }
  return output;
}
async function localReview(notes, transcript, duration, signal) {
  signal?.throwIfAborted();
  if (typeof Worker === "undefined")
    return gradeLocal(notes, transcript, duration);
  const worker = new Worker(new URL("./grading.worker.js", import.meta.url), {
    type: "module",
  });
  let cancel;
  try {
    return await new Promise((resolve, reject) => {
      cancel = () => reject(new DOMException("Cancelled", "AbortError"));
      signal?.addEventListener("abort", cancel, { once: true });
      worker.onmessage = ({ data }) =>
        data.error ? reject(new Error(data.error)) : resolve(data.result);
      worker.onerror = () => reject(new Error("Local grading could not start"));
      worker.postMessage({ notes, transcript, duration });
    });
  } finally {
    worker.terminate();
    signal?.removeEventListener("abort", cancel);
  }
}
export async function evaluate(
  session,
  keys,
  onEngine = () => {},
  options = {},
) {
  const { notes, transcript, duration } = session;
  const notices = [];
  if (keys.gemini || keys.groq) {
    const points = noteConcepts(notes);
    if (!points.length || !segments(transcript).length)
      throw new Error("Add words to your notes and transcript.");
    try {
      const out = await coach(
        "evaluate",
        { ...prefsOf(session), points, transcript },
        keys,
        { ...options, onEngine },
      );
      const r = out.data;
      const concepts = r.concepts
        .map((c) => ({ ...c, note: points[c.id] }))
        .sort((a, b) => a.id - b.id);
      const claims = r.claims.map((c) => ({
        ...c,
        note: points[c.noteId] || "",
      }));
      const result = assemble(
        concepts,
        claims,
        transcript,
        duration,
        r.pointFirst,
        out.engine,
      );
      result.ai = {
        modeReview: r.modeReview,
        skills: r.skills,
        misconceptions: r.misconceptions,
        feedback: r.feedback,
        communication: r.communication,
        contextAdvice: r.contextAdvice,
        extra: r.extra,
      };
      result.model = out.model;
      return {
        result,
        notices: [
          ...out.notices,
          ...(out.cached ? ["Reused the identical semantic review."] : []),
        ],
      };
    } catch (e) {
      options.signal?.throwIfAborted();
      notices.push(...(e.notices?.length ? e.notices : [e.message]));
    }
  }
  onEngine("Local estimate");
  const result = await localReview(notes, transcript, duration, options.signal);
  result.fallbackReason = notices.join(" / ");
  return { result, notices };
}
