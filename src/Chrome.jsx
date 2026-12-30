=import { ModelFields } from "./Learning.jsx";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  LayoutDashboard,
  Trash2,
  AudioLines,
  BookOpen,
  Check,
  ChevronRight,
  ExternalLink,
  Eye,
  EyeOff,
  History,
  KeyRound,
  LoaderCircle,
  Mic2,
  Pause,
  Play,
  Plus,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { averageGap, clock, metrics, noteConcepts } from "./grader.js";

export const metricNames = {
  coverage: "Coverage",
  correctness: "Correctness",
  clarity: "Clarity",
};
export function Brand() {
  return (
    <div className="brand">
      <span className="brand-icon">
        <AudioLines size={22} strokeWidth={2.3} />
      </span>
      Recall<span className="brand-light">Studio</span>
    </div>
  );
}
export function Header({
  onNotes,
  onDashboard,
  onHistory,
  onKeys,
  hasKeys,
  verified,
  locked,
}) {
  const status = hasKeys
    ? verified
      ? "API connected"
      : "Keys configured"
    : "Add API key";
  return (
    <header className="topbar">
      <div className="nav-inner">
        <Brand />
        <div className="nav-actions">
          <button
            title="My notes"
            aria-label="My notes"
            disabled={locked}
            onClick={onNotes}
          >
            <BookOpen />
            <span>My notes</span>
          </button>
          <button
            title="Learning dashboard"
            disabled={locked}
            onClick={onDashboard}
          >
            <LayoutDashboard />
            <span>Dashboard</span>
          </button>
          <button
            disabled={locked}
            onClick={onHistory}
            title="History & Calibration"
          >
            <History />
            <span>History &amp; Calibration</span>
          </button>
          <button
            onClick={onKeys}
            className="nav-key"
            aria-label={"API Keys · " + status}
          >
            <i
              className={
                "dot " + (verified ? "green" : hasKeys ? "slate" : "amber")
              }
            />
            <span>API Keys</span>
            <small>{status}</small>
          </button>
        </div>
      </div>
    </header>
  );
}
export function Hero({ session, audio, onNew, locked, playbackError }) {
  const player = useRef(null);
  const [playing, setPlaying] = useState(false),
    [position, setPosition] = useState(0);
  useEffect(() => {
    setPosition(0);
    setPlaying(false);
  }, [audio, session.id]);
  useEffect(() => {
    if (locked) player.current?.pause();
  }, [locked]);
  const hasSummary = !!(audio || session.result);
  const points = useMemo(
    () => (hasSummary ? noteConcepts(session.notes).length : 0),
    [hasSummary, session.notes],
  );
  const duration = session.duration || 0;
  async function play() {
    try {
      playing ? player.current.pause() : await player.current.play();
    } catch {
      playbackError("Playback is unavailable for this recording.");
    }
  }
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Recall workspace</h1>
          <p>Explain a topic from memory. Check it against your notes.</p>
        </div>
        <button disabled={locked} className="button white" onClick={onNew}>
          <Plus size={16} />
          New session
        </button>
      </div>
      {(audio || session.result) && (
        <section className="session-hero">
          <div className="hero-copy">
            <span className="hero-tag">
              <span className="small-dot" />
              {session.result ? "Reviewed session" : "Practice session"}
            </span>
            <h2>{session.title || "Untitled recall session"}</h2>
            <div className="hero-meta">
              <span>
                <BookOpen />
                {points} note {points === 1 ? "point" : "points"}
              </span>
              <b>·</b>
              <span>
                <Mic2 />
                {session.source}
              </span>
            </div>
          </div>
          <div className="hero-audio">
            <div className="track-label">
              <span>
                <AudioLines size={14} />
                Session audio
              </span>
              <span className="mono">
                {audio ? clock(position) + " / " + clock(duration) : "––:––"}
              </span>
            </div>
            <div className="track">
              <button
                className="round-play"
                onClick={play}
                disabled={!audio || locked}
                aria-label={playing ? "Pause playback" : "Play recording"}
              >
                {playing ? <Pause size={17} /> : <Play size={17} />}
              </button>
              <div className={"wave-track" + (!audio ? " no-audio" : "")}>
                <div className="progress-track">
                  <i
                    style={{
                      width: (duration ? (position / duration) * 100 : 0) + "%",
                    }}
                  />
                </div>
                {audio && (
                  <input
                    type="range"
                    aria-label="Seek recording"
                    min="0"
                    max={Math.max(0.01, duration)}
                    step=".1"
                    value={Math.min(position, duration)}
                    onChange={(e) => {
                      const t = Number(e.target.value);
                      if (player.current) {
                        player.current.currentTime = t;
                        setPosition(t);
                      }
                    }}
                  />
                )}
              </div>
            </div>
            {audio && (
              <audio
                ref={player}
                src={audio}
                preload="metadata"
                onPlay={() => setPlaying(true)}
                onPause={() => setPlaying(false)}
                onTimeUpdate={(e) => setPosition(e.currentTarget.currentTime)}
                onEnded={() => setPlaying(false)}
              />
            )}
            <small>
              {audio
                ? "Drag the timeline to seek."
                : session.audioSaved
                  ? "Opening saved recording…"
                  : session.duration
                    ? "No audio attached to this session."
                    : "Record a take to enable playback."}
            </small>
          </div>
        </section>
      )}
    </>
  );
}
export function Dialog({ title, drawer, close, children, locked = false }) {
  const ref = useRef(null),
    id = useId();
  useEffect(() => {
    const el = ref.current;
    const prior = document.activeElement;
    el.showModal();
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      el.close();
      document.body.style.overflow = prev;
      prior?.focus?.();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      id={id}
      className={drawer ? "drawer" : "modal"}
      onCancel={(e) => {
        e.preventDefault();
        if (!locked) close();
      }}
      onClick={(e) => {
        if (!locked && e.target === ref.current) {
          const box = ref.current.getBoundingClientRect();
          if (
            e.clientX < box.left ||
            e.clientX > box.right ||
            e.clientY < box.top ||
            e.clientY > box.bottom
          )
            close();
        }
      }}
    >
      <button
        type="button"
        className={"icon-button dialog-x" + (!drawer ? " inverse" : "")}
        onClick={close}
        disabled={locked}
        aria-label="Close dialog"
      >
        <X size={17} />
      </button>
      {children}
    </dialog>
  );
}
export function KeysDialog({ keys, save, close, managed, models }) {
  const [chosen, setChosen] = useState(models);
  const [draft, setDraft] = useState({
    groq: keys?.groq || "",
    gemini: keys?.gemini || "",
  });
  const [show, setShow] = useState({});
  const [checking, setChecking] = useState(false);

  const hasSavedKey = Boolean(keys?.gemini || keys?.groq);
  const hasDraftKey = Boolean(draft.gemini.trim() || draft.groq.trim());

  async function apply() {
    setChecking(true);
    try {
      await save(
        { groq: draft.groq.trim(), gemini: draft.gemini.trim() },
        chosen,
      );
    } finally {
      setChecking(false);
    }
  }

  if (managed)
    return (
      <Dialog title="Provider settings" close={close}>
        <div className="question-box">
          <h2>Server-managed providers</h2>
          <p>
            Provider keys and models are configured on the server. Personal
            coaching sessions stay in this browser.
          </p>
          <ModelFields models={models} managed />
        </div>
      </Dialog>
    );

  const providers = [
    {
      id: "gemini",
      label: "Google Gemini",
      detail: "Recommended · Primary AI grading & coaching",
      href: "https://aistudio.google.com/apikey",
      stepsTitle: "How to get a Gemini API key (Google AI Studio)",
      steps: [
        "Click “Get key” (opens aistudio.google.com) and sign in with your Gmail/Google account.",
        "If it is your first visit, accept the terms popup.",
        "Open “API keys” / “Get API key” from the menu (if not already there).",
        "Click “Create API key”. If asked for a project, choose “Create API key in new project”.",
        "Click the Copy icon next to the new key.",
        "Come back here, paste it in the Google Gemini box above, and click “Save & connect”.",
      ],
    },
    {
      id: "groq",
      label: "Groq",
      detail: "Optional · Voice transcription & backup grading (not Grok)",
      href: "https://console.groq.com/keys",
      stepsTitle: "How to get a Groq API key (GroqCloud — not Grok)",
      steps: [
        "Click “Get key” (opens console.groq.com — spelled with a “Q”, not xAI’s Grok).",
        "Sign in with Google, GitHub, or email (verify email/terms if asked).",
        "Open “API Keys” from the console menu (if not already there).",
        "Click “Create API Key”, type a name like “Recall Studio”, and click Submit.",
        "Copy the key right away — Groq shows it only once.",
        "Come back here, paste it in the Groq box above, and click “Save & connect”.",
      ],
    },
  ];

  return (
    <Dialog title="API Keys" close={close} locked={checking}>
      <div className="modal-banner">
        <div className="modal-key">
          <KeyRound size={23} />
        </div>
      </div>
      <div className="modal-main">
        <h2>Connect AI to get started</h2>
        <p className="muted modal-lede">
          Add a free <strong>Google Gemini</strong> or <strong>Groq</strong> key
          for real semantic grading, Hinglish coaching, and viva questions.
        </p>

        <div
          style={{
            display: "inline-block",
            fontSize: "12px",
            fontWeight: 600,
            padding: "4px 10px",
            borderRadius: "999px",
            marginBottom: "14px",
            background: hasSavedKey ? "#e6f4ea" : "#fff4e5",
            color: hasSavedKey ? "#137333" : "#9a5b00",
          }}
        >
          {hasSavedKey
            ? "AI provider connected"
            : "API key required for AI feedback"}
        </div>

        {providers.map(({ id, label, detail, href, stepsTitle, steps }) => (
          <div className="key-field" key={id}>
            <div className="field-top">
              <label htmlFor={"key-" + id}>
                {label}{" "}
                {keys?.[id] && (
                  <span
                    style={{
                      fontSize: "11px",
                      fontWeight: 600,
                      color: "#137333",
                      marginLeft: "6px",
                    }}
                  >
                    • Connected
                  </span>
                )}
              </label>
              <a href={href} target="_blank" rel="noreferrer">
                Get key <ExternalLink size={12} />
              </a>
            </div>
            <small>{detail}</small>
            <div className="secret">
              <input
                id={"key-" + id}
                type={show[id] ? "text" : "password"}
                autoComplete="off"
                spellCheck="false"
                placeholder={"Enter " + label + " API key"}
                value={draft[id]}
                onChange={(e) => setDraft({ ...draft, [id]: e.target.value })}
              />
              <button
                type="button"
                className="icon-button"
                onClick={() => setShow({ ...show, [id]: !show[id] })}
                aria-label={(show[id] ? "Hide " : "Show ") + label + " key"}
              >
                {show[id] ? <EyeOff /> : <Eye />}
              </button>
            </div>
            <details style={{ marginTop: "6px", fontSize: "12px" }}>
              <summary className="muted" style={{ cursor: "pointer" }}>
                {stepsTitle}
              </summary>
              <ol
                className="muted"
                style={{
                  margin: "6px 0 0 18px",
                  padding: 0,
                  lineHeight: 1.5,
                }}
              >
                {steps.map((step, i) => (
                  <li key={i}>{step}</li>
                ))}
              </ol>
            </details>
          </div>
        ))}

        <div style={{ marginTop: "14px" }}>
          <ModelFields models={chosen} change={setChosen} />
        </div>

        <p className="privacy-note">
          <KeyRound size={14} />
          Keys stay only in this browser. Connected providers receive the audio
          or text they process.
        </p>

        <div className="modal-actions">
          <button
            type="button"
            disabled={checking}
            className="button white"
            style={{ fontSize: "12px", opacity: 0.78 }}
            onClick={async () => {
              setChecking(true);
              try {
                await save({ groq: "", gemini: "" });
              } finally {
                setChecking(false);
              }
            }}
          >
            {hasSavedKey
              ? "Switch to offline mode"
              : "Skip for now (basic offline)"}
          </button>
          <button
            type="button"
            className="button blue"
            disabled={checking || !hasDraftKey}
            onClick={apply}
          >
            {checking ? <LoaderCircle className="spin" /> : <Check />}Save &amp;
            connect
          </button>
        </div>
      </div>
    </Dialog>
  );
}
export function HistoryDrawer({ history, close, open, remove }) {
  const [deleting, setDeleting] = useState(""),
    [message, setMessage] = useState("");
  async function erase(item) {
    if (
      !window.confirm(
        "Delete the session “" +
          item.title +
          "”, including its saved recording, feedback and hand scores?",
      )
    )
      return;
    setDeleting(item.id);
    try {
      setMessage(await remove(item));
    } catch (e) {
      setMessage(e.message);
    } finally {
      setDeleting("");
    }
  }
  const gap = averageGap(history),
    marked = history.filter((s) => s.manual).length;
  return (
    <Dialog
      title="History & Calibration"
      close={close}
      drawer
      locked={!!deleting}
    >
      <div className="drawer-head">
        <span className="tile">
          <History />
        </span>
        <h2>History &amp; calibration</h2>
        <p className="muted">Sessions saved in this browser.</p>
      </div>
      <div className="history-summary">
        <div>
          <strong>{history.length}</strong>
          <small>Saved sessions</small>
        </div>
        <div>
          <strong>{marked}</strong>
          <small>Hand-graded</small>
        </div>
        <div>
          <strong>{gap ?? "—"}</strong>
          <small>Mean gap · pts</small>
        </div>
      </div>
      <div className="drawer-content">
        {message && (
          <p role="status" className="shelf-message">
            {message}
          </p>
        )}
        {history.length ? (
          history.map((s) => (
            <div className="history-record" key={s.id}>
              <button
                className="history-item"
                disabled={!!deleting}
                onClick={() => open(s)}
              >
                <span className="field-top">
                  <small>
                    {new Date(s.date).toLocaleString([], {
                      month: "short",
                      day: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </small>
                  <ChevronRight size={16} />
                </span>
                <strong>{s.title}</strong>
                <span className="history-scores">
                  {metrics.map((k) => (
                    <span key={k}>
                      {metricNames[k]} <b>{s.result[k] ?? "—"}</b>
                    </span>
                  ))}
                </span>
                <small>
                  {s.result.engine}
                  {s.manual ? " · Marked by hand" : ""}
                </small>
              </button>
              <button
                className="delete-action"
                disabled={!!deleting}
                aria-label={"Delete session " + s.title}
                onClick={() => erase(s)}
              >
                <Trash2 />
                Delete session
              </button>
            </div>
          ))
        ) : (
          <div className="empty-history">
            <SlidersHorizontal />
            <h3>No saved sessions yet</h3>
            <p>Grade your first recall to see it here.</p>
          </div>
        )}
      </div>
    </Dialog>
  );
}