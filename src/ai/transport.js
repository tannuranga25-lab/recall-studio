import { defaults } from "./config.js";
import { systemPrompt } from "./prompts.js";
import { parseOutput } from "./contracts.js";
const groq = "https://api.groq.com/openai/v1";
const gemini = "https://generativelanguage.googleapis.com/v1beta";
export async function requestJSON(url, init, signal, ms = 60000) {
  const controller = new AbortController();
  const cancel = () => controller.abort();
  signal?.throwIfAborted();
  signal?.addEventListener("abort", cancel, { once: true });
  const timer = setTimeout(cancel, ms);
  try {
    const res = await fetch(url, {
      ...init,
      signal: controller.signal,
      referrerPolicy: "no-referrer",
    });
    if (!res.ok) {
      const reason =
        {
          400: "provider rejected the request",
          401: "key rejected",
          403: "access denied",
          404: "model unavailable",
          413: "request too large",
          429: "usage or rate limit reached",
        }[res.status] || "service unavailable";
      throw new Error(reason + " (" + res.status + ")");
    }
    return await res.json();
  } catch (e) {
    signal?.throwIfAborted();
    if (controller.signal.aborted) throw new Error("request timed out");
    if (e instanceof TypeError)
      throw new Error("network connection unavailable");
    throw e;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", cancel);
  }
}
export async function checkKey(provider, key) {
  if (provider === "groq")
    return requestJSON(
      groq + "/models",
      { headers: { Authorization: "Bearer " + key } },
      undefined,
      8000,
    );
  return requestJSON(
    gemini + "/models?pageSize=1",
    { headers: { "x-goog-api-key": key } },
    undefined,
    8000,
  );
}
export async function whisper(blob, key, model = defaults.whisper, signal) {
  if (!blob.size || blob.size > 25e6)
    throw new Error("Recording must be between 1 byte and 25 MB");
  const ext = blob.type.includes("mp4")
    ? "mp4"
    : blob.type.includes("ogg")
      ? "ogg"
      : blob.type.includes("wav")
        ? "wav"
        : "webm";
  const body = new FormData();
  body.append("file", blob, "recall." + ext);
  body.append("model", model);
  body.append("response_format", "json");
  body.append(
    "prompt",
    "Verbatim speech: um, uh, like, you know. Preserve the original language and hesitations.",
  );
  const data = await requestJSON(
    groq + "/audio/transcriptions",
    { method: "POST", headers: { Authorization: "Bearer " + key }, body },
    signal,
    90000,
  );
  if (!data.text?.trim()) throw new Error("no speech was returned");
  return data.text.trim();
}
export async function generate(
  task,
  input,
  keys,
  models,
  signal,
  onEngine = () => {},
) {
  const notices = [];
  for (const provider of ["gemini", "groq"]) {
    if (!keys[provider]) continue;
    const label = provider === "gemini" ? "Gemini" : "Groq",
      model = models[provider] || defaults[provider];
    onEngine(label);
    try {
      const system = systemPrompt(task, input),
        user = JSON.stringify(input);
      let raw;
      if (provider === "gemini") {
        const data = await requestJSON(
          gemini + "/models/" + encodeURIComponent(model) + ":generateContent",
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "x-goog-api-key": keys.gemini,
            },
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: system }] },
              contents: [{ role: "user", parts: [{ text: user }] }],
              generationConfig: { responseMimeType: "application/json" },
            }),
          },
          signal,
        );
        raw = data.candidates?.[0]?.content?.parts
          ?.filter((p) => !p.thought)
          .map((p) => p.text || "")
          .join("");
      } else {
        const data = await requestJSON(
          groq + "/chat/completions",
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: "Bearer " + keys.groq,
            },
            body: JSON.stringify({
              model,
              messages: [
                { role: "system", content: system },
                { role: "user", content: user },
              ],
              response_format: { type: "json_object" },
            }),
          },
          signal,
        );
        raw = data.choices?.[0]?.message?.content;
      }
      return {
        data: parseOutput(task, raw, input),
        engine: label,
        model,
        notices,
      };
    } catch (e) {
      signal?.throwIfAborted();
      notices.push(label + " · " + e.message);
    }
  }
  const failure = new Error(
    notices.join(" / ") || "Connect a provider for AI coaching.",
  );
  failure.notices = notices;
  throw failure;
}
