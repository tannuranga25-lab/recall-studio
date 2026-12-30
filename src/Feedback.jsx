import { useState } from "react";
import {
  ArrowRight,
  AudioLines,
  BookOpenCheck,
  CheckCheck,
  ClipboardCheck,
  Flag,
  Gauge,
  ListChecks,
  MessageSquareQuote,
  Save,
  ShieldCheck,
  SlidersHorizontal,
} from "lucide-react";
import { fillerPattern, metrics } from "./grader.js";
import { metricNames } from "./Chrome.jsx";

const icons = {
  coverage: BookOpenCheck,
  correctness: ShieldCheck,
  clarity: AudioLines,
};
const statusName = {
  covered: "Covered",
  partial: "Partial",
  missed: "Missed",
  supported: "Supported",
  review: "Check this",
  unverified: "Unverified",
};
const colors = {
  covered: "mint",
  partial: "gold",
  missed: "gray",
  supported: "mint",
  review: "gold",
  unverified: "gray",
};
export function Highlights({ text }) {
  return (
    <>
      {text
        .split(fillerPattern)
        .map((part, i) => (i % 2 ? <mark key={i}>{part}</mark> : part))}
    </>
  );
}
function ScoreCard({ name, result, show }) {
  const value = result[name],
    Icon = icons[name],
    assessed = result.claims.filter((c) => c.status !== "unverified");
  const sub =
    name === "coverage"
      ? result.concepts.filter((c) => c.status === "covered").length +
        " of " +
        result.concepts.length +
        " fully covered"
      : name === "correctness"
        ? assessed.filter((c) => c.status === "supported").length +
          " of " +
          assessed.length +
          " checked claims supported"
        : result.stats.wpm === null
          ? "Fillers & opening structure"
          : result.stats.wpm + " words per minute";
  return (
    <button
      className={"score-card " + name}
      onClick={show}
      aria-label={"View " + name + " breakdown"}
    >
      <div className="score-ring" aria-hidden="true">
        <svg viewBox="0 0 76 76">
          <circle className="ring-track" cx="38" cy="38" r="31" />
          <circle
            className="ring-value"
            cx="38"
            cy="38"
            r="31"
            pathLength="100"
            style={{ "--offset": 100 - (value ?? 0) }}
          />
        </svg>
        <span>
          {value ?? "—"}
          {value !== null && <sup>%</sup>}
        </span>
      </div>
      <div>
        <span className="metric-title">
          <Icon size={14} />
          {metricNames[name]}
        </span>
        <p>{sub}</p>
      </div>
    </button>
  );
}
function Calibration({ session, onSave }) {
  const original =
    session.manual ||
    Object.fromEntries(metrics.map((k) => [k, session.result[k] ?? 50]));
  const [marks, setMarks] = useState(original),
    [saved, setSaved] = useState(!!session.manual);
  return (
    <aside className="panel calibration">
      <span className="tile lavender">
        <SlidersHorizontal size={18} />
      </span>
      <h3>Marked by hand</h3>
      <p className="muted">
        Give your own scores and compare them with the grader.
      </p>
      <div className="calib-label">
        <span>Criterion</span>
        <span>Grader / Yours</span>
      </div>
      {metrics.map((k) => (
        <div className={"slider-row " + k} key={k}>
          <label htmlFor={"manual-" + k}>{metricNames[k]}</label>
          <span className="score-pair">
            {session.result[k] ?? "—"} <b>/</b> <strong>{marks[k]}</strong>
          </span>
          <input
            id={"manual-" + k}
            type="range"
            min="0"
            max="100"
            value={marks[k]}
            style={{ "--progress": marks[k] + "%" }}
            onChange={(e) => {
              setSaved(false);
              setMarks({ ...marks, [k]: Number(e.target.value) });
            }}
          />
          {session.manual && saved && session.result[k] != null && (
            <small className="slider-diff">
              {Math.abs(marks[k] - session.result[k])} pt gap
            </small>
          )}
        </div>
      ))}
      <button
        className="button white wide"
        onClick={() => {
          if (onSave(marks)) setSaved(true);
        }}
      >
        {saved ? <CheckCheck /> : <Save />}
        {saved ? "Calibration saved" : "Save calibration"}
      </button>
    </aside>
  );
}
export function Feedback({ session, onSave, onCompare }) {
  const r = session.result;
  const [tab, setTab] = useState("coverage");
  const [limit, setLimit] = useState(20);
  function selectTab(next) {
    setTab(next);
    setLimit(20);
  }
  if (!r)
    return (
      <div className="panel empty-state">
        <span className="tile">
          <ClipboardCheck />
        </span>
        <h2>Your feedback will appear here</h2>
        <p>Compare a transcript with your study notes to see your scores.</p>
        <button className="button blue" onClick={onCompare}>
          Go to compare
          <ArrowRight />
        </button>
      </div>
    );
  return (
    <section>
      <div className="section-head">
        <div className="title-row">
          <span className="tile">
            <ListChecks size={18} />
          </span>
          <h2>Session feedback</h2>
        </div>
        <span className="pill muted-pill">{r.engine}</span>
      </div>
      <div className="score-grid">
        {metrics.map((k) => (
          <ScoreCard name={k} key={k} result={r} show={() => selectTab(k)} />
        ))}
      </div>
      <div className="feedback-columns">
        <div className="panel evidence">
          <div className="panel-title">
            <h3>Score breakdown</h3>
          </div>
          <div className="tab-strip" aria-label="Score breakdown">
            {metrics.map((k) => (
              <button
                key={k}
                aria-pressed={tab === k}
                className={tab === k ? "active" : ""}
                onClick={() => selectTab(k)}
              >
                {metricNames[k]}
              </button>
            ))}
          </div>
          <div className="evidence-body">
            {tab === "coverage" && (
              <>
                <p className="section-description">
                  Each note point earns full, half, or zero credit.
                </p>
                {r.concepts.slice(0, limit).map((c, i) => (
                  <div className="evidence-row" key={i}>
                    <div className="evidence-head">
                      <span className={"pill " + colors[c.status]}>
                        {statusName[c.status]}
                      </span>
                    </div>
                    <strong>{c.note}</strong>
                    {c.evidence && <blockquote>“{c.evidence}”</blockquote>}
                    {c.status === "missed" && (
                      <small>
                        Try including this point in your next recall.
                      </small>
                    )}
                  </div>
                ))}
              </>
            )}
            {tab === "correctness" && (
              <>
                <p className="section-description">
                  {r.engine === "Local estimate"
                    ? "Local estimates match wording and flag possible conflicts. Check paraphrases and relationships by hand."
                    : "Check each statement against the supporting line in your notes."}{" "}
                  Unverified claims are excluded from this score.
                </p>
                {r.claims.slice(0, limit).map((c, i) => (
                  <div className="evidence-row" key={i}>
                    <span className={"pill " + colors[c.status]}>
                      {statusName[c.status]}
                    </span>
                    <strong>“{c.quote}”</strong>
                    {c.note ? (
                      <p>
                        <b>
                          {c.status === "review"
                            ? "Revisit this note"
                            : "Your note"}
                        </b>{" "}
                        · {c.note}
                      </p>
                    ) : (
                      <small>
                        Your notes provide too little evidence to check this
                        claim.
                      </small>
                    )}
                  </div>
                ))}
              </>
            )}
            {((tab === "coverage" && r.concepts.length > limit) ||
              (tab === "correctness" && r.claims.length > limit)) && (
              <button
                className="button white"
                onClick={() => setLimit(limit + 20)}
              >
                Show more evidence
              </button>
            )}
            {tab === "clarity" && (
              <>
                <div className="clarity-metric">
                  <span className="tile">
                    <Gauge />
                  </span>
                  <div>
                    <h4>Speaking pace</h4>
                    <p>
                      {r.stats.wpm === null
                        ? "Add a speaking duration in Transcribe to measure pace."
                        : r.stats.wpm +
                          " WPM · " +
                          (r.stats.wpm < 120
                            ? "Below target"
                            : r.stats.wpm > 150
                              ? "Above target"
                              : "Within target")}
                    </p>
                  </div>
                </div>
                <div
                  className="pace-line"
                  aria-label="Target range 120 to 150 words per minute"
                >
                  <i />
                  {r.stats.wpm !== null && (
                    <b
                      style={{
                        left: Math.min(99, (r.stats.wpm / 240) * 100) + "%",
                      }}
                    />
                  )}
                </div>
                <small className="pace-legend">
                  Target range · 120–150 WPM
                </small>
                <div className="clarity-metric">
                  <span className="tile">
                    <Flag />
                  </span>
                  <div>
                    <h4>Point-first structure</h4>
                    <p>
                      {r.stats.pointFirst
                        ? "Your opening states the main idea."
                        : "Try starting with the main idea before giving details."}
                    </p>
                  </div>
                </div>
                <div className="clarity-metric">
                  <span className="tile">
                    <MessageSquareQuote />
                  </span>
                  <div>
                    <h4>
                      {r.stats.fillers} possible filler{" "}
                      {r.stats.fillers === 1 ? "phrase" : "phrases"}
                    </h4>
                    <p>
                      Highlighted in context. Words like “like” can also carry
                      meaning.
                    </p>
                  </div>
                </div>
                <p className="highlighted">
                  <Highlights text={session.transcript} />
                </p>
              </>
            )}
          </div>
        </div>
        <Calibration
          key={session.id + "-" + (session.date || "")}
          session={session}
          onSave={onSave}
        />
      </div>
    </section>
  );
}
