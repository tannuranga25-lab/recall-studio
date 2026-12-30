import { useState } from "react";
import {
  AudioLines,
  Check,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  LoaderCircle,
} from "lucide-react";
import { ModelFields } from "./Learning.jsx";

const PROVIDERS = [
  {
    id: "gemini",
    label: "Google Gemini",
    badge: "Recommended",
    detail: "Primary AI grading, feedback & Hinglish coaching",
    href: "https://aistudio.google.com/apikey",
    stepsTitle: "How to get a free Gemini API key (Google AI Studio)",
    steps: [
      "Click “Get key” (opens aistudio.google.com) and sign in with your Google/Gmail account.",
      "Accept the terms popup if this is your first visit.",
      "Open “API keys” / “Get API key” from the menu (if not already there).",
      "Click “Create API key”. If asked for a project, choose “Create API key in new project”.",
      "Click the Copy icon next to the new key.",
      "Come back here, paste it above, and click “Save & continue”.",
    ],
  },
  {
    id: "groq",
    label: "Groq",
    badge: "Optional",
    detail: "Voice transcription (Whisper) & backup grading — not xAI’s Grok",
    href: "https://console.groq.com/keys",
    stepsTitle: "How to get a free Groq API key (GroqCloud — not Grok)",
    steps: [
      "Click “Get key” (opens console.groq.com — spelled with a “Q”, not Grok).",
      "Sign in with Google, GitHub, or email (verify email/terms if asked).",
      "Open “API Keys” from the console menu.",
      "Click “Create API Key”, type a name like “Recall Studio”, and click Submit.",
      "Copy the key right away — Groq shows it only once.",
      "Come back here, paste it above, and click “Save & continue”.",
    ],
  },
];

export function ApiSetupPage({ keys, models, save, skip }) {
  const [chosen, setChosen] = useState(models);
  const [draft, setDraft] = useState({
    gemini: keys?.gemini || "",
    groq: keys?.groq || "",
  });
  const [show, setShow] = useState({});
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState("");

  const hasDraftKey = Boolean(draft.gemini.trim() || draft.groq.trim());

  async function handleSubmit(e) {
    e.preventDefault();
    if (!hasDraftKey || checking) return;
    setError("");
    setChecking(true);
    try {
      await save(
        { gemini: draft.gemini.trim(), groq: draft.groq.trim() },
        chosen,
      );
    } catch (err) {
      setError(err?.message || "Could not save keys. Please try again.");
      setChecking(false);
    }
  }

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "#f3f6fa",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: "24px 16px",
        fontFamily: "inherit",
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: "560px",
          background: "#ffffff",
          borderRadius: "18px",
          boxShadow: "0 18px 45px rgba(18, 40, 68, 0.12)",
          overflow: "hidden",
          border: "1px solid #e2e8f0",
        }}
      >
        {/* Top Banner */}
        <div
          style={{
            background: "#122844",
            color: "#ffffff",
            padding: "24px 28px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "12px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <span
              style={{
                width: "38px",
                height: "38px",
                borderRadius: "10px",
                background: "rgba(255,255,255,0.14)",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <AudioLines size={20} strokeWidth={2.2} />
            </span>
            <div>
              <div style={{ fontSize: "19px", fontWeight: 700, lineHeight: 1.2 }}>
                Recall<span style={{ fontWeight: 400, opacity: 0.85 }}>Studio</span>
              </div>
              <div style={{ fontSize: "12px", opacity: 0.78 }}>
                First-time AI setup
              </div>
            </div>
          </div>
          <span
            style={{
              fontSize: "11px",
              fontWeight: 600,
              padding: "4px 10px",
              borderRadius: "999px",
              background: "rgba(255,255,255,0.14)",
              color: "#ffffff",
            }}
          >
            Step 1 of 1
          </span>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} style={{ padding: "26px 28px 24px" }}>
          <h1
            style={{
              margin: "0 0 6px",
              fontSize: "24px",
              fontWeight: 700,
              color: "#122844",
            }}
          >
            Connect your AI key to start
          </h1>
          <p
            style={{
              margin: "0 0 20px",
              fontSize: "14px",
              lineHeight: 1.5,
              color: "#475569",
            }}
          >
            Add a free <strong>Google Gemini</strong> or <strong>Groq</strong>{" "}
            key for real semantic grading, Hinglish coaching, and viva practice.
          </p>

          {PROVIDERS.map(
            ({ id, label, badge, detail, href, stepsTitle, steps }) => (
              <div
                key={id}
                style={{
                  border: "1px solid #e2e8f0",
                  borderRadius: "12px",
                  padding: "14px 16px",
                  marginBottom: "14px",
                  background: "#f8fafc",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "8px",
                    marginBottom: "4px",
                  }}
                >
                  <label
                    htmlFor={"setup-key-" + id}
                    style={{
                      fontWeight: 600,
                      fontSize: "14px",
                      color: "#0f172a",
                      display: "flex",
                      alignItems: "center",
                      gap: "8px",
                    }}
                  >
                    {label}
                    <span
                      style={{
                        fontSize: "11px",
                        fontWeight: 600,
                        padding: "2px 8px",
                        borderRadius: "999px",
                        background: id === "gemini" ? "#e0edff" : "#e2e8f0",
                        color: id === "gemini" ? "#1d4ed8" : "#475569",
                      }}
                    >
                      {badge}
                    </span>
                  </label>
                  <a
                    href={href}
                    target="_blank"
                    rel="noreferrer"
                    style={{
                      fontSize: "12px",
                      fontWeight: 600,
                      color: "#1d5bbf",
                      textDecoration: "none",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "4px",
                    }}
                  >
                    Get key <ExternalLink size={12} />
                  </a>
                </div>

                <div
                  style={{
                    fontSize: "12px",
                    color: "#64748b",
                    marginBottom: "10px",
                  }}
                >
                  {detail}
                </div>

                <div className="secret" style={{ background: "#ffffff" }}>
                  <input
                    id={"setup-key-" + id}
                    type={show[id] ? "text" : "password"}
                    autoComplete="off"
                    spellCheck="false"
                    placeholder={"Paste " + label + " API key"}
                    value={draft[id]}
                    onChange={(e) =>
                      setDraft({ ...draft, [id]: e.target.value })
                    }
                  />
                  <button
                    type="button"
                    className="icon-button"
                    onClick={() => setShow({ ...show, [id]: !show[id] })}
                    aria-label={
                      (show[id] ? "Hide " : "Show ") + label + " key"
                    }
                  >
                    {show[id] ? <EyeOff /> : <Eye />}
                  </button>
                </div>

                <details style={{ marginTop: "8px", fontSize: "12px" }}>
                  <summary
                    style={{
                      cursor: "pointer",
                      color: "#334155",
                      fontWeight: 500,
                    }}
                  >
                    {stepsTitle}
                  </summary>
                  <ol
                    style={{
                      margin: "6px 0 0 18px",
                      padding: 0,
                      color: "#475569",
                      lineHeight: 1.55,
                    }}
                  >
                    {steps.map((step, i) => (
                      <li key={i}>{step}</li>
                    ))}
                  </ol>
                </details>
              </div>
            ),
          )}

          <div style={{ marginTop: "10px", marginBottom: "14px" }}>
            <ModelFields models={chosen} change={setChosen} />
          </div>

          {error && (
            <p
              role="alert"
              style={{
                margin: "0 0 12px",
                fontSize: "13px",
                color: "#b91c1c",
                background: "#fef2f2",
                border: "1px solid #fecaca",
                padding: "8px 12px",
                borderRadius: "8px",
              }}
            >
              {error}
            </p>
          )}

          <p
            style={{
              display: "flex",
              alignItems: "center",
              gap: "6px",
              fontSize: "12px",
              color: "#64748b",
              margin: "0 0 18px",
            }}
          >
            <KeyRound size={14} style={{ flexShrink: 0 }} />
            Keys stay only in this browser. Connected providers receive the
            audio or text they process.
          </p>

          <button
            type="submit"
            className="button blue"
            disabled={checking || !hasDraftKey}
            style={{
              width: "100%",
              justifyContent: "center",
              padding: "12px 16px",
              fontSize: "15px",
              fontWeight: 600,
            }}
          >
            {checking ? (
              <LoaderCircle className="spin" size={18} />
            ) : (
              <Check size={18} />
            )}
            {checking ? "Connecting..." : "Save & continue to Recall Studio"}
          </button>

          <div style={{ textAlign: "center", marginTop: "14px" }}>
            <button
              type="button"
              disabled={checking}
              onClick={skip}
              style={{
                background: "none",
                border: "none",
                color: "#64748b",
                fontSize: "12.5px",
                cursor: "pointer",
                textDecoration: "underline",
              }}
            >
              Skip for now (use basic offline mode)
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}