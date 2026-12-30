import { timingSafeEqual, createHash } from "node:crypto";
import { generate, whisper } from "../src/ai/transport.js";
import { defaults } from "../src/ai/config.js";
import { schemas } from "../src/ai/contracts.js";

const publicURL = process.env.RECALL_PUBLIC_ORIGIN;
const password = process.env.RECALL_ACCESS_PASSWORD;
if (
  publicURL &&
  (!password ||
    new URL(publicURL).protocol !== "https:" ||
    new URL(publicURL).origin !== publicURL)
)
  throw new Error(
    "Shared mode requires an exact HTTPS RECALL_PUBLIC_ORIGIN and RECALL_ACCESS_PASSWORD.",
  );
const hash = (value) => createHash("sha256").update(value).digest();
const approved = hash(
  "Basic " + Buffer.from("recall:" + (password || "")).toString("base64"),
);
const serverKeys = {
  gemini: process.env.GEMINI_API_KEY,
  groq: process.env.GROQ_API_KEY,
};
const models = {
  gemini: process.env.GEMINI_MODEL || defaults.gemini,
  groq: process.env.GROQ_MODEL || defaults.groq,
  whisper: process.env.WHISPER_MODEL || defaults.whisper,
};
export function access(req, res) {
  const host = req.headers.host || "";
  if (
    publicURL
      ? host !== new URL(publicURL).host
      : !/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host)
  ) {
    res.writeHead(403).end();
    return false;
  }
  if (
    publicURL &&
    !timingSafeEqual(approved, hash(req.headers.authorization || ""))
  ) {
    res
      .writeHead(401, {
        "WWW-Authenticate": 'Basic realm="Recall Studio", charset="UTF-8"',
        "Cache-Control": "no-store",
      })
      .end();
    return false;
  }
  return true;
}
let active = 0,
  windowStart = 0,
  count = 0;
async function bytes(req, limit) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) throw new Error("Request exceeds the size limit");
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}
export async function handleApi(req, res) {
  const reply = (status, data) => {
    if (!res.destroyed)
      res
        .writeHead(status, {
          "Content-Type": "application/json",
          "Cache-Control": "no-store",
          "X-Content-Type-Options": "nosniff",
        })
        .end(JSON.stringify(data));
  };
  if (req.url === "/api/config" && req.method === "GET") {
    reply(200, {
      managed: !!(publicURL || serverKeys.gemini || serverKeys.groq),
      gemini: !!serverKeys.gemini,
      groq: !!serverKeys.groq,
      models,
    });
    return;
  }
  const origin = publicURL || "http://" + req.headers.host;
  if (
    req.method !== "POST" ||
    req.headers.origin !== origin ||
    req.headers["x-recall-client"] !== "studio"
  ) {
    reply(403, { error: "A same-origin request is required" });
    return;
  }
  if (Date.now() - windowStart > 60000) {
    windowStart = Date.now();
    count = 0;
  }
  if (count >= 40 || active >= 4) {
    reply(429, { error: "Server request limit reached. Retry shortly." });
    return;
  }
  const controller = new AbortController();
  res.once("close", () => controller.abort());
  active++;
  count++;
  try {
    if (req.url === "/api/transcribe") {
      if (!serverKeys.groq)
        throw new Error("Groq transcription is unavailable on this server");
      const blob = new Blob([await bytes(req, 25e6)], {
        type: req.headers["content-type"] || "audio/webm",
      });
      reply(200, {
        text: await whisper(
          blob,
          serverKeys.groq,
          models.whisper,
          controller.signal,
        ),
      });
    } else if (req.url === "/api/coach") {
      const { task, input } = JSON.parse((await bytes(req, 600000)).toString());
      if (
        !Object.hasOwn(schemas, task) ||
        !input ||
        typeof input !== "object" ||
        Array.isArray(input)
      )
        throw new Error("Invalid coaching request");
      reply(
        200,
        await generate(task, input, serverKeys, models, controller.signal),
      );
    } else reply(404, { error: "Unknown operation" });
  } catch (e) {
    reply(400, {
      error: e instanceof SyntaxError ? "Invalid request JSON" : e.message,
    });
  } finally {
    active--;
  }
}
