import { useState } from "react";
import {
  ArrowLeftRight,
  ArrowRight,
  BookOpen,
  Check,
  ClipboardCheck,
  EyeOff,
  Keyboard,
  ListChecks,
  LoaderCircle,
  Mic,
  NotebookPen,
  Pause,
  Play,
  ScanText,
  Square,
} from "lucide-react";
import { clock, words } from "./grader.js";
const stages = [
  { name: "Speak", hint: "From memory", icon: Mic },
  { name: "Transcribe", hint: "Speech to text", icon: ScanText },
  { name: "Compare", hint: "Against your notes", icon: ArrowLeftRight },
  { name: "Feedback", hint: "Scores & calibration", icon: ListChecks },
];
export function Pipeline({ step, setStep, session, locked }) {
  const complete = [
    !!session.transcript,
    !!session.transcript,
    !!session.result,
    !!session.result,
  ];
  return (
    <nav className="pipeline" aria-label="Recall stages">
      {stages.map(({ name, hint, icon: Icon }, i) => (
        <button
          key={name}
          className={step === i ? "current" : ""}
          aria-current={step === i ? "step" : undefined}
          disabled={locked}
          onClick={() => setStep(i)}
        >
          <span className="step-icon">
            <Icon size={19} />
          </span>
          <span className="step-copy">
            <span className="step-number">
              0{i + 1}
              <span> · </span>
              <b>{name}</b>
            </span>
            <small>{hint}</small>
          </span>
          {step !== i && complete[i] && (
            <Check size={13} className="step-done" />
          )}
        </button>
      ))}
    </nav>
  );
}
export function Speak({
  session,
  patch,
  rec,
  blind,
  setBlind,
  typeInstead,
  groq,
  start,
}) {
  const recording = rec.mode === "recording",
    paused = rec.mode === "paused",
    active = rec.mode !== "idle";
  return (
    <div className="practice-columns">
      <section className="panel">
        <div className="panel-title">
          <div className="title-row">
            <span className="tile">
              <NotebookPen />
            </span>
            <h3>Study notes</h3>
          </div>
        </div>
        <div className="form-body">
          <label htmlFor="topic">Topic title</label>
          <input
            id="topic"
            maxLength={140}
            disabled={active}
            placeholder="e.g. How binary search works"
            value={session.title}
            onChange={(e) => patch({ title: e.target.value })}
          />
          <label htmlFor="notes">
            Reference notes <small>Markdown or plain text</small>
          </label>
          {blind &&
          (session.parentId ||
            session.focus ||
            (active && rec.mode !== "requesting")) ? (
            <div className="hidden-notes">
              <EyeOff />
              <strong>Notes hidden during recall</strong>
            </div>
          ) : (
            <textarea
              id="notes"
              maxLength={18000}
              rows="8"
              disabled={active}
              value={session.notes}
              placeholder="Paste your study notes. Put the main idea first, then add supporting points."
              onChange={(e) => patch({ notes: e.target.value })}
            />
          )}
          <label className="switch-row">
            <span>
              <EyeOff size={16} />
              Blindfold mode
            </span>
            <input
              type="checkbox"
              checked={blind}
              onChange={(e) => setBlind(e.target.checked)}
            />
            <i aria-hidden="true" />
          </label>
        </div>
      </section>
      <section className="panel recording-panel">
        <div className="panel-title">
          <div className="title-row">
            <span className="tile">
              <Mic />
            </span>
            <h3>Record your recall</h3>
          </div>
        </div>
        <div className="recorder-body">
          <span className={"pill " + (recording ? "mint" : "muted-pill")}>
            <i className={"dot " + (recording ? "green" : "slate")} />
            {
              {
                recording: "Recording",
                paused: "Paused",
                idle: "Ready to record",
                requesting: "Opening microphone",
                finishing: "Finishing recording",
              }[rec.mode]
            }
          </span>
          <output className="timer">{clock(active ? rec.seconds : 0)}</output>
          <div className="meter-box">
            <canvas
              width={264}
              height={52}
              ref={rec.meter}
              hidden={!recording}
              aria-label="Microphone levels"
            />
            {!recording && <span className="meter-baseline" />}
          </div>
          <div className="record-buttons">
            {!active ? (
              <button className="button blue" onClick={start}>
                <Mic />
                Start recording
              </button>
            ) : rec.mode === "requesting" ? (
              <button className="button white" onClick={rec.stop}>
                Cancel
              </button>
            ) : rec.mode === "finishing" ? (
              <span className="muted">Finishing…</span>
            ) : (
              <>
                <button
                  className="button white"
                  onClick={paused ? rec.resume : rec.pause}
                >
                  {paused ? <Play /> : <Pause />}
                  {paused ? "Resume" : "Pause"}
                </button>
                <button className="button stop" onClick={rec.stop}>
                  <Square />
                  Stop
                </button>
              </>
            )}
          </div>
          {!active && (
            <button className="text-button" onClick={typeInstead}>
              <Keyboard />
              Type instead
              <ArrowRight size={13} />
            </button>
          )}
          <small className="rec-engine">
            {groq
              ? "Groq Whisper transcribes after you stop."
              : "Live speech uses your browser’s recognition service, which may require internet."}
          </small>
          {rec.live && active && !groq && (
            <div className="live-caption" aria-live="off">
              {rec.live}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
export function Transcribe({
  session,
  patch,
  pending,
  retry,
  canRetry,
  toCompare,
  hasAudio,
}) {
  const [showNotes, setShowNotes] = useState(false);
  return (
    <div className="practice-columns">
      <section className="panel">
        <div className="panel-title">
          <div className="title-row">
            <span className="tile">
              <ScanText />
            </span>
            <h3>Recall transcript</h3>
          </div>
          <span className="pill muted-pill">
            {pending ? "Transcribing…" : session.source}
          </span>
        </div>
        <div className="form-body">
          <label htmlFor="transcript">
            Your explanation{" "}
            <small>{words(session.transcript).length} words</small>
          </label>
          <textarea
            autoFocus={!session.transcript && !pending}
            id="transcript"
            maxLength={24000}
            rows="9"
            value={session.transcript}
            disabled={pending}
            placeholder="Type what you remember, or review the words captured from your recording."
            onChange={(e) => patch({ transcript: e.target.value })}
          />
          <p className="helper">
            Keep any “um” or “you know” you hear when reviewing the audio.
            Speech engines can omit them.
          </p>
          <label htmlFor="duration">
            Speaking duration <small>seconds</small>
          </label>
          <input
            id="duration"
            type="number"
            min=".1"
            step="any"
            max="86400"
            placeholder="Optional for typed recalls"
            disabled={pending || hasAudio}
            value={session.duration ?? ""}
            onChange={(e) => {
              const v = Number(e.target.value);
              patch({
                duration:
                  Number.isFinite(v) && v > 0 ? Math.min(86400, v) : null,
              });
            }}
          />
          <div className="form-actions">
            {canRetry && (
              <button
                className="button white"
                onClick={retry}
                disabled={pending}
              >
                Retry Whisper
              </button>
            )}
            <button
              className="button blue"
              disabled={pending || !session.transcript.trim()}
              onClick={toCompare}
            >
              {pending ? <LoaderCircle className="spin" /> : <ArrowRight />}
              Review comparison
            </button>
          </div>
        </div>
      </section>
      <aside className="panel note-preview">
        <div className="panel-title">
          <div className="title-row">
            <span className="tile">
              <BookOpen />
            </span>
            <h3>Reference notes</h3>
          </div>
        </div>
        <div className="form-body">
          <h4>{session.title || "Untitled topic"}</h4>
          <button
            className="text-button"
            onClick={() => setShowNotes(!showNotes)}
          >
            {showNotes ? "Hide notes" : "Reveal notes"}
          </button>
          {showNotes && (
            <p className="preserve">
              {session.notes || "Add your study notes in Speak."}
            </p>
          )}
        </div>
      </aside>
    </div>
  );
}
export function Compare({ session, keys, busy, grade, go }) {
  const engine = keys.gemini
    ? "Google Gemini"
    : keys.groq
      ? "Groq Llama"
      : "Local estimate";
  return (
    <section className="panel compare">
      <div className="panel-title">
        <div className="title-row">
          <span className="tile">
            <ArrowLeftRight />
          </span>
          <h3>Compare your recall</h3>
        </div>
        <span className="pill muted-pill">{busy || engine}</span>
      </div>
      <div className="comparison">
        <div>
          <span className="minor-label">
            <BookOpen size={15} />
            Your notes
          </span>
          <p className="preserve">
            {session.notes || "Add reference notes to grade this recall."}
          </p>
          <button
            className="text-button"
            disabled={!!busy}
            onClick={() => go(0)}
          >
            Edit notes
            <ArrowRight size={13} />
          </button>
        </div>
        <div>
          <span className="minor-label">
            <ScanText size={15} />
            Your transcript
          </span>
          <p className="preserve">
            {session.transcript || "Record or type an explanation to begin."}
          </p>
          <button
            className="text-button"
            disabled={!!busy}
            onClick={() => go(1)}
          >
            Edit transcript
            <ArrowRight size={13} />
          </button>
        </div>
      </div>
      <div className="compare-footer">
        <p>
          {engine === "Local estimate"
            ? "Local grading estimates overlap and flags possible conflicts."
            : "The AI grader checks meanings and claims against your notes."}
        </p>
        <button
          className="button blue"
          onClick={grade}
          disabled={
            !!busy || !session.notes.trim() || !session.transcript.trim()
          }
        >
          {busy ? <LoaderCircle className="spin" /> : <ClipboardCheck />}
          {busy ? "Comparing…" : "Grade my recall"}
        </button>
      </div>
    </section>
  );
}
