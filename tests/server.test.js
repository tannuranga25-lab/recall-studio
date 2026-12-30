import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { request } from "node:http";

test("shared server requires authentication and validates a same-origin AI request without exposing its key", async (t) => {
  const origin = "https://study.example.test";
  // The mock exists only in the test subprocess. No external provider is contacted.
  const preload =
    "globalThis.fetch=async()=>new Response(JSON.stringify({choices:[{message:{content:JSON.stringify({question:'Which step comes first?',type:'Reasoning'})}}]}))";
  const server = spawn(
    process.execPath,
    [
      "--import",
      "data:text/javascript," + encodeURIComponent(preload),
      "serve.mjs",
    ],
    {
      cwd: new URL("../", import.meta.url),
      env: {
        ...process.env,
        PORT: "0",
        GEMINI_API_KEY: "",
        GROQ_API_KEY: "fixture-server-only",
        RECALL_PUBLIC_ORIGIN: origin,
        RECALL_ACCESS_PASSWORD: "test-group-password",
      },
      stdio: ["ignore", "pipe", "pipe"],
    },
  );
  t.after(() => server.kill());
  const [chunk] = await Promise.race([
    once(server.stdout, "data"),
    once(server, "exit").then(() => {
      throw new Error("test service exited");
    }),
  ]);
  const port = Number(String(chunk).match(/localhost:(\d+)/)[1]);
  const auth =
    "Basic " + Buffer.from("recall:test-group-password").toString("base64");
  function call(path, headers = {}, payload) {
    return new Promise((resolve, reject) => {
      const req = request(
        {
          hostname: "127.0.0.1",
          port,
          path,
          method: payload ? "POST" : "GET",
          headers: { Host: "study.example.test", ...headers },
        },
        (res) => {
          let body = "";
          res.on("data", (b) => (body += b));
          res.on("end", () => resolve({ status: res.statusCode, body }));
        },
      );
      req.on("error", reject);
      req.end(payload ? JSON.stringify(payload) : undefined);
    });
  }
  assert.equal((await call("/api/config")).status, 401);
  const cfg = await call("/api/config", { Authorization: auth });
  assert.equal(cfg.status, 200);
  assert.equal(JSON.parse(cfg.body).groq, true);
  assert.ok(!cfg.body.includes("fixture-server-only"));
  const payload = {
    task: "question",
    input: {
      note: "First arrival leaves first.",
      level: "Beginner",
      avoid: [],
    },
  };
  assert.equal(
    (await call("/api/coach", { Authorization: auth }, payload)).status,
    403,
  );
  const output = await call(
    "/api/coach",
    {
      Authorization: auth,
      Origin: origin,
      "X-Recall-Client": "studio",
      "Content-Type": "application/json",
    },
    payload,
  );
  assert.equal(output.status, 200);
  assert.equal(
    JSON.parse(output.body).data.question,
    "Which step comes first?",
  );
});
