import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Mic,
  BookOpen,
  MessageCircle,
  RefreshCw,
  Brain,
} from "lucide-react";
import { Dialog } from "./Chrome.jsx";
import { coach, transcribeAudio } from "./providers.js";
import { useRecorder } from "./useRecorder.js";
import { prefsOf, levels, nextLevel } from "./ai/config.js";
import { questionKey } from "./ai/contracts.js";
import { AttemptChanges } from "./Learning.jsx";
import { targetNotes } from "./learning.js";

function Dictation({ keys, options, onText, warn, onLock, language }) {
  const [uploading, setUploading] = useState(false);
  const guard = useRef(null);
  useEffect(() => () => guard.current?.abort(), []);
  const recording = useRecorder({
    onBegin: () => {},
    onWarn: warn,
    onFinish: async ({ blob, transcript }) => {
      if (!keys.groq) {
        if (transcript) onText(transcript);
        else
          warn(
            "No speech transcript was captured. Type your answer or connect Whisper.",
          );
        return;
      }
      const controller = new AbortController();
      guard.current = controller;
      setUploading(true);
      try {
        onText(
          await transcribeAudio(blob, keys.groq, {
            ...options,
            signal: controller.signal,
          }),
        );
      } catch (e) {
        if (!controller.signal.aborted) warn(e.message);
      } finally {
        setUploading(false);
      }
    },
  });
  const active = recording.mode !== "idle" || uploading;
  useEffect(() => {
    onLock(active);
    return () => onLock(false);
  }, [active, onLock]);
  return (
    <div className="dictate">
      {uploading ? (
        <button className="text-button" onClick={() => guard.current?.abort()}>
          Cancel transcription
        </button>
      ) : active ? (
        <button
          className="button white"
          onClick={recording.stop}
          disabled={recording.mode === "finishing"}
        >
          {recording.mode === "requesting"
            ? "Cancel microphone"
            : "Finish spoken answer"}
        </button>
      ) : (
        <button
          className="text-button"
          onClick={() =>
            recording.start(
              !keys.groq,
              language === "English" ? "en-IN" : "hi-IN",
            )
          }
        >
          <Mic />
          Speak answer
        </button>
      )}
      {recording.mode === "recording" && (
        <p>{recording.live || "Listening…"}</p>
      )}
    </div>
  );
}
function ReviewDetails({ result }) {
  const ai = result.ai;
  if (!ai)
    return (
      <p className="muted">
        {result.engine === "Local estimate"
          ? "Local grading estimates wording overlap and possible conflicts. It cannot assess deep reasoning reliably."
          : "This earlier session contains the original note-by-note review."}{" "}
        {result.fallbackReason}
      </p>
    );
  return (
    <>
      <div className="mode-review">
        <b>{ai.modeReview.criterion}</b>
        <p>{ai.modeReview.observation}</p>
        <p>
          <b>Targeted exercise</b> · {ai.modeReview.exercise}
        </p>
      </div>
      <div className="coach-priorities">
        <h4>Three things to practise</h4>
        <ol>
          {ai.feedback.priorities.map((x, i) => (
            <li key={i}>{x}</li>
          ))}
        </ol>
      </div>
      <details className="coach-detail">
        <summary>Understanding &amp; reasoning</summary>
        {Object.entries(ai.skills).map(([skill, s]) => (
          <div className="evidence-row" key={skill}>
            <b>
              {skill} · {s.status}
            </b>
            <p>{s.reason}</p>
            {s.quote && <blockquote>“{s.quote}”</blockquote>}
            <small>Reference · {result.concepts[s.noteId]?.note}</small>
          </div>
        ))}
        {Object.entries({
          Strength: ai.feedback.strength,
          Missed: ai.feedback.gap,
          Reasoning: ai.feedback.reasoning,
          "Explore further": ai.feedback.deepen,
          "Try saying": ai.feedback.rephrase,
          "Next study": ai.feedback.next,
        }).map(([k, v]) => (
          <p key={k}>
            <b>{k}</b> · {v}
          </p>
        ))}
      </details>
      <details className="coach-detail">
        <summary>Misconceptions ({ai.misconceptions.length})</summary>
        {!ai.misconceptions.length && (
          <p>No specific misconception was identified in this attempt.</p>
        )}
        {ai.misconceptions.map((m, i) => (
          <div key={i} className="evidence-row">
            <b>
              {m.kind} · {m.issue}
            </b>
            <blockquote>“{m.quote}”</blockquote>
            <p>Reference · {result.concepts[m.noteId]?.note}</p>
            <p>Reason · {m.why}</p>
            <p>Correction · {m.correction}</p>
            <p>Illustrative example · {m.example}</p>
            <p>Practice question · {m.question}</p>
          </div>
        ))}
      </details>
      <details className="coach-detail">
        <summary>Communication coaching</summary>
        {Object.entries({ ...ai.communication, ...ai.contextAdvice }).map(
          ([k, v]) => (
            <p key={k}>
              <b>{k}</b> · {v}
            </p>
          ),
        )}
      </details>
      {ai.extra.length > 0 && (
        <details className="coach-detail">
          <summary>Additional AI knowledge · unverified</summary>
          {ai.extra.map((e, i) => (
            <p key={i}>
              <b>{result.concepts[e.noteId]?.note}</b>
              <br />
              {e.observation}
            </p>
          ))}
        </details>
      )}
    </>
  );
}
export function Coach({
  session,
  revision,
  history,
  keys,
  options,
  update,
  retry,
  semanticReview,
  connect,
}) {
  const settings = {
      ...prefsOf(session),
      ...(revision ? { mode: "Revision" } : {}),
    },
    r = session.result,
    practice = session.practice || {},
    turns = practice.turns || [];
  const notes = targetNotes(session);
  const weak = [
    ...new Set(
      [
        ...r.concepts.filter((c) => c.status !== "covered").map((c) => c.note),
        ...r.claims.filter((c) => c.status === "review").map((c) => c.note),
        ...(r.ai?.misconceptions || []).map((m) => r.concepts[m.noteId]?.note),
      ].filter(Boolean),
    ),
  ];
  const [focus, setFocus] = useState(
      revision?.focus || session.focus || weak[0] || notes[0] || "",
    ),
    [viva, setViva] = useState(false),
    [action, setAction] = useState(""),
    [error, setError] = useState(""),
    [answer, setAnswer] = useState(""),
    [voice, setVoice] = useState(false);
  const pending = useRef(null);
  useEffect(() => () => pending.current?.abort(), []);
  const turn = turns.at(-1),
    latest = turn?.attempts?.at(-1),
    available = !!(keys.gemini || keys.groq);
  const previous = history.find((s) => s.id === session.parentId);
  const persist = (patch) => update({ ...practice, ...patch });
  async function run(task, input, apply) {
    if (pending.current) return;
    if (!available) {
      setError("Connect an AI provider to use this coaching activity.");
      return;
    }
    const controller = new AbortController();
    pending.current = controller;
    setAction(task);
    setError("");
    try {
      const output = await coach(task, { ...settings, ...input }, keys, {
        ...options,
        signal: controller.signal,
      });
      controller.signal.throwIfAborted();
      apply(output.data, output.engine, output.model);
      if (output.notices.length) setError(output.notices.join(" / "));
    } catch (e) {
      if (!controller.signal.aborted)
        setError(
          e.message +
            ". Your work is still here. Retry the activity or use local recall.",
        );
    } finally {
      if (pending.current === controller) {
        pending.current = null;
        setAction("");
      }
    }
  }
  const saveTurn = (next) => persist({ turns: [...turns.slice(0, -1), next] });
  function ask(check) {
    if (check) {
      persist({
        turns: [
          ...turns,
          {
            question: check,
            type: "Reasoning",
            note: focus,
            level: settings.difficulty,
            attempts: [],
            engine: practice.lessonEngine,
          },
        ],
      });
      setAnswer("");
      setViva(true);
      return;
    }
    const earlier = history
      .filter(
        (s) =>
          s.id !== session.id &&
          s.title.toLowerCase() === session.title.toLowerCase(),
      )
      .flatMap((s) => s.practice?.turns || [])
      .filter((t) => t.attempts?.some((a) => a.verdict === "correct"));
    const avoid = [...earlier, ...turns].map((t) => t.question);
    const level = latest
      ? nextLevel(turn.level, latest.verdict)
      : settings.difficulty;
    const candidates = weak.length ? weak : notes;
    const target =
      !revision && latest?.verdict === "correct" && candidates.length > 1
        ? candidates[
            (Math.max(0, candidates.indexOf(turn.note)) + 1) % candidates.length
          ]
        : focus;
    const recent = turns.slice(-3).map((t) => ({
      question: t.question,
      answer: t.attempts.at(-1)?.answer?.slice(0, 800),
      verdict: t.attempts.at(-1)?.verdict,
    }));
    run(
      "question",
      {
        note: target,
        level,
        recent,
        baseline: session.transcript.slice(0, 1800),
        avoid: avoid.slice(-16),
      },
      (data, engine, model) => {
        if (avoid.some((q) => questionKey(q) === questionKey(data.question)))
          throw new Error(
            "The provider repeated a question. Try another question",
          );
        persist({
          turns: [
            ...turns,
            { ...data, note: target, level, attempts: [], engine, model },
          ],
        });
        setFocus(target);
        setAnswer("");
        setRevisionIntro(false);
        setViva(true);
      },
    );
  }
  function assess() {
    const submitted = answer.trim();
    if (!submitted || !turn) return;
    run(
      "answer",
      {
        note: turn.note,
        question: turn.question,
        answer: submitted,
        level: turn.level,
        priorHint: latest?.hint || "",
      },
      (data, engine, model) => {
        saveTurn({
          ...turn,
          attempts: [
            ...turn.attempts,
            {
              ...data,
              answer: submitted,
              engine,
              model,
              date: new Date().toISOString(),
            },
          ],
        });
        setAnswer("");
      },
    );
  }
  const [revisionIntro, setRevisionIntro] = useState(!!revision);
  const errorLine = error && (
    <p role="status" className="notice">
      {error}
    </p>
  );
  const wait = action && (
    <div className="work-status" role="status">
      Working on {action}…{" "}
      <button className="text-button" onClick={() => pending.current?.abort()}>
        Cancel request
      </button>
    </div>
  );
  const locked = !!action || voice;
  return (
    <section className="panel coach">
      <div className="panel-title">
        <div className="title-row">
          <span className="tile lavender">
            <Brain />
          </span>
          <h3>Learning coach</h3>
        </div>
        <span className="pill muted-pill">{settings.mode}</span>
      </div>
      <div className="form-body">
        <p className="minor-label">
          {r.ai
            ? "AI semantic evaluation · " + r.engine + " · " + r.model
            : r.engine}
        </p>
        <ReviewDetails result={r} />
        {previous && (
          <>
            <AttemptChanges before={previous} session={session} />
            {practice.comparison ? (
              <div>
                <b>AI comparison · {practice.comparisonEngine}</b>
                {practice.comparison.changes.map((c, i) => (
                  <div className="evidence-row" key={i}>
                    <strong>
                      {c.judgment} · {c.why}
                    </strong>
                    <blockquote>First · {c.before}</blockquote>
                    <blockquote>Now · {c.after}</blockquote>
                  </div>
                ))}
                <p>{practice.comparison.next}</p>
              </div>
            ) : (
              <button
                className="button white"
                disabled={!available || locked}
                onClick={() =>
                  run(
                    "compare",
                    {
                      points: r.concepts.map((c) => c.note),
                      before: previous.transcript,
                      after: session.transcript,
                    },
                    (data, engine) =>
                      persist({ comparison: data, comparisonEngine: engine }),
                  )
                }
              >
                Compare the wording with AI
              </button>
            )}
          </>
        )}
        <div className="coach-actions">
          <button
            className="button white"
            disabled={locked}
            onClick={() => retry(session)}
          >
            <RefreshCw />
            Try another explanation
          </button>
          {available && !r.ai && (
            <button
              disabled={locked}
              className="button blue"
              onClick={semanticReview}
            >
              Run AI semantic review
            </button>
          )}
          {!available && (
            <button className="button blue" onClick={connect}>
              Connect AI for coaching
            </button>
          )}
        </div>
        <label>
          Practice focus
          <select
            value={focus}
            disabled={locked}
            onChange={(e) => setFocus(e.target.value)}
          >
            {notes.map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        <div className="coach-actions">
          <button
            className="button blue"
            disabled={!available || locked}
            onClick={() => (turn ? setViva(true) : ask())}
          >
            <MessageCircle />
            {turn
              ? "Resume questions"
              : settings.mode === "Interview"
                ? "Start interview"
                : settings.mode === "Revision"
                  ? "Ask a revision question"
                  : "Start viva"}
          </button>
          <button
            className="button white"
            disabled={!available || locked || !weak.includes(focus)}
            onClick={() =>
              run(
                "teach",
                {
                  note: focus,
                  learnerEvidence:
                    r.concepts.find((c) => c.note === focus)?.evidence ||
                    "Not covered",
                },
                (data, engine) =>
                  persist({
                    lesson: data,
                    lessonNote: focus,
                    lessonEngine: engine,
                  }),
              )
            }
          >
            <BookOpen />
            Teach this weak concept
          </button>
          <button
            className="button white"
            disabled={!available || locked}
            onClick={() =>
              run(
                "feynman",
                {
                  points: r.concepts.map((c) => c.note),
                  transcript: session.transcript,
                },
                (data, engine) =>
                  persist({ feynman: data, feynmanEngine: engine }),
              )
            }
          >
            Simplify my explanation
          </button>
        </div>
        {practice.lesson && practice.lessonNote === focus && (
          <details open className="coach-detail">
            <summary>Targeted lesson · {practice.lessonEngine}</summary>
            {Object.entries(practice.lesson).map(([k, v]) => (
              <p key={k}>
                <b>{k}</b> · {Array.isArray(v) ? v.join(" • ") : v}
              </p>
            ))}
            <button
              className="button white"
              disabled={!available || locked}
              onClick={() => ask(practice.lesson.check)}
            >
              Try understanding check
            </button>
          </details>
        )}
        {practice.feynman && (
          <details open className="coach-detail">
            <summary>Feynman coaching · {practice.feynmanEngine}</summary>
            {practice.feynman.issues.map((i, n) => (
              <p key={n}>
                <b>{i.issue}</b> · “{i.quote}” · {i.suggestion}
              </p>
            ))}
            <blockquote>{practice.feynman.rewrite}</blockquote>
            <p>{practice.feynman.challenge}</p>
            <button
              className="button blue"
              disabled={locked}
              onClick={() => retry(session, "Feynman")}
            >
              Hide rewrite &amp; try again
            </button>
          </details>
        )}
        {!viva && !revisionIntro && (
          <>
            {wait}
            {errorLine}
          </>
        )}
        {revisionIntro && !viva && (
          <Dialog
            title="Revision practice"
            close={() => setRevisionIntro(false)}
            locked={locked}
          >
            <div className="question-box">
              <h2>Revision practice</h2>
              <p>Recall a previously studied concept in {session.title}.</p>
              <button
                disabled={!available || locked}
                className="button blue"
                onClick={() => ask()}
              >
                Generate revision question
              </button>
              {wait}
              {errorLine}
            </div>
          </Dialog>
        )}
        {viva && turn && (
          <Dialog
            title="Practice question"
            close={() => setViva(false)}
            locked={locked}
          >
            <div className="question-box">
              <span className="pill muted-pill">
                {turn.type} · {turn.level} · {turn.engine}
              </span>
              <h2>Question {turns.length}</h2>
              <p className="question-text">{turn.question}</p>
              {turn.attempts.map((a, i) => (
                <div className="answer-note" key={i}>
                  <b>Your answer · {a.verdict}</b>
                  <p>{a.answer}</p>
                  <p>{a.comment}</p>
                  {a.verdict !== "correct" && a.hint && (
                    <p>
                      <b>Hint</b> · {a.hint}
                    </p>
                  )}
                </div>
              ))}
              {turn.solution && (
                <div className="answer-note">
                  <b>Worked answer · {turn.solutionEngine}</b>
                  <p>{turn.solution.explanation}</p>
                  <p>{turn.solution.example}</p>
                </div>
              )}
              {!turn.solution && latest?.verdict !== "correct" && (
                <>
                  <label>
                    Your answer
                    <textarea
                      autoFocus
                      value={answer}
                      maxLength={8000}
                      rows="3"
                      onChange={(e) => setAnswer(e.target.value)}
                    />
                  </label>
                  {!action && (
                    <Dictation
                      language={settings.language}
                      keys={keys}
                      options={options}
                      onText={(t) =>
                        setAnswer((a) => [a, t].filter(Boolean).join(" "))
                      }
                      warn={setError}
                      onLock={setVoice}
                    />
                  )}
                  <button
                    className="button blue"
                    disabled={locked || !answer.trim()}
                    onClick={assess}
                  >
                    {latest ? "Check retry" : "Check answer"}
                  </button>
                </>
              )}
              {latest && (
                <div className="coach-actions">
                  {!turn.solution && (
                    <button
                      className="text-button"
                      disabled={locked}
                      onClick={() =>
                        run(
                          "solution",
                          {
                            note: turn.note,
                            question: turn.question,
                            answer: latest.answer,
                          },
                          (data, engine) =>
                            saveTurn({
                              ...turn,
                              solution: data,
                              solutionEngine: engine,
                            }),
                        )
                      }
                    >
                      Reveal worked answer
                    </button>
                  )}
                  <button
                    className="button white"
                    disabled={locked}
                    onClick={() => ask()}
                  >
                    Next question <ArrowRight />
                  </button>
                </div>
              )}
              {wait}
              {errorLine}
            </div>
          </Dialog>
        )}
      </div>
    </section>
  );
}
