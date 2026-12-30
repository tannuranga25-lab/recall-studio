import { useState, useMemo } from "react";
import {
  BookOpen,
  CalendarDays,
  ArrowRight,
  Brain,
  Settings2,
} from "lucide-react";
import { modes, languages, levels, prefsOf, defaults } from "./ai/config.js";
import { buildProfile, changes } from "./learning.js";
import { Dialog } from "./Chrome.jsx";
export function StudySetup({ session, onChange, locked }) {
  const current = prefsOf(session);
  return (
    <section className="study-setup panel">
      <div className="setup-heading">
        <span className="tile">
          <Brain />
        </span>
        <div>
          <h3>Practice settings</h3>
          <p>{modes[current.mode]}</p>
        </div>
      </div>
      <div className="setup-fields">
        {Object.entries({
          mode: ["Learning mode", Object.keys(modes)],
          language: ["Coach language", languages],
          difficulty: ["Difficulty", levels],
          reference: [
            "Reference policy",
            ["Reference-based", "Knowledge-enhanced"],
          ],
        }).map(([key, [title, options]]) => (
          <label key={key}>
            {title}
            <select
              aria-label={title} disabled={locked}
              value={current[key]}
              onChange={(e) => onChange({ ...current, [key]: e.target.value })}
            >
              {options.map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
        ))}
      </div>
      {current.reference === "Knowledge-enhanced" && (
        <small>
          Extra AI knowledge is labeled separately. Note-based scores use only
          your reference.
        </small>
      )}
    </section>
  );
}
export function ModelFields({ models, change, managed }) {
  return (
    <details className="models">
      <summary>Provider models</summary>
      {Object.keys(defaults).map((k) => (
        <label key={k}>
          {k === "whisper" ? "Groq transcription" : k + " grading"}
          <input
            disabled={managed}
            value={models[k]}
            placeholder={defaults[k]}
            maxLength={100}
            onChange={(e) => change({ ...models, [k]: e.target.value })}
          />
        </label>
      ))}
    </details>
  );
}
export function Dashboard({ history, close, review, open }) {
  const [query, setQuery] = useState(""),
    [filter, setFilter] = useState("All concepts"),
    [limit, setLimit] = useState(20);
  const profile = useMemo(() => buildProfile(history), [history]);
  const matches = (text) => text.toLowerCase().includes(query.toLowerCase());
  const visible = profile.concepts.filter(
    (c) =>
      matches(c.topic + " " + c.note) &&
      (filter === "All concepts" ||
        (filter === "Needs practice" && c.status !== "covered") ||
        (filter === "Due now" && c.due <= profile.today)),
  );
  return (
    <Dialog title="Learning dashboard" close={close} drawer>
      <div className="drawer-head">
        <span className="tile">
          <CalendarDays />
        </span>
        <h2>Learning dashboard</h2>
        <p className="muted">Evidence from your saved practice.</p>
      </div>
      <div className="drawer-content dashboard">
        {!history.length ? (
          <p>Complete your first recall to see your learning profile.</p>
        ) : (
          <>
            <h3>Today's practice</h3>
            {profile.concepts[0] && (
              <div className="recommend">
                <strong>{profile.concepts[0].topic}</strong>
                <p>{profile.concepts[0].note}</p>
                <small>
                  {profile.concepts[0].due <= profile.today
                    ? "Scheduled for review"
                    : "Next scheduled review · " + profile.concepts[0].due}
                </small>
                <button
                  className="button blue"
                  onClick={() => review(profile.concepts[0])}
                >
                  Practise this concept <ArrowRight />
                </button>
              </div>
            )}
            <label>
              Search topics and concepts
              <input
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setLimit(20);
                }}
              />
            </label>
            <h3>Topics &amp; communication</h3>
            {profile.topics
              .filter((list) => matches(list.at(-1).title))
              .map((list) => {
                const last = list.at(-1);
                return (
                  <details className="topic-progress" key={last.id}>
                    <summary>
                      {last.title} · {list.length}{" "}
                      {list.length === 1 ? "recall" : "recalls"}
                    </summary>
                    {list
                      .slice()
                      .reverse()
                      .map((s) => (
                        <button
                          className="progress-row"
                          key={s.id}
                          onClick={() => open(s)}
                        >
                          <span>
                            {new Date(s.date).toLocaleDateString()} ·{" "}
                            {s.result.engine}
                          </span>
                          <span>
                            Coverage {s.result.coverage}%{" "}
                            <meter
                              min="0"
                              max="100"
                              value={s.result.coverage}
                            />
                          </span>
                          <span>
                            Clarity {s.result.clarity}% ·{" "}
                            {s.result.stats.wpm ?? "—"} WPM ·{" "}
                            {s.result.stats.fillers} fillers
                          </span>
                        </button>
                      ))}
                  </details>
                );
              })}
            <h3>Revision schedule</h3>
            <label>
              Show
              <select
                value={filter}
                onChange={(e) => {
                  setFilter(e.target.value);
                  setLimit(20);
                }}
              >
                {["All concepts", "Needs practice", "Due now"].map((f) => (
                  <option key={f}>{f}</option>
                ))}
              </select>
            </label>
            {visible.slice(0, limit).map((c) => (
              <div className="revision-row" key={c.id}>
                <b>{c.topic}</b>
                <p>{c.note}</p>
                <small>
                  {c.status} · {c.source} · {c.level}
                  <br />
                  Last practice {c.day} · Next {c.due} · {c.count} observations
                </small>
                <button className="text-button" onClick={() => review(c)}>
                  Practise <ArrowRight />
                </button>
              </div>
            ))}
            {!visible.length && <p>No concepts match this filter.</p>}
            {visible.length > limit && (
              <button
                className="button white"
                onClick={() => setLimit(limit + 20)}
              >
                Show more concepts
              </button>
            )}
            <h3>Recurring misconceptions</h3>
            {profile.recurring.length ? (
              profile.recurring.map((c) => (
                <p key={c.topic + c.note + c.kind}>
                  {c.kind} · {c.topic} · {c.note} ({c.sessions.size} sessions)
                </p>
              ))
            ) : (
              <p>
                No misconception has been observed in two separate sessions yet.
              </p>
            )}
            <details>
              <summary>How to read these metrics</summary>
              <p>
                Coverage assigns 1 point for covered, ½ for partial and 0 for
                missed. Correctness counts supported claims among checked
                claims. Clarity combines filler density, opening structure and
                measured pace. Each row records its engine. Repeated supported
                recall on different days schedules reviews after 1, 3, 7, 14 and
                30 days. A partial or missed answer returns the interval to one
                day. Due and weak concepts come first. These observations never
                establish mastery.
              </p>
            </details>
          </>
        )}
      </div>
    </Dialog>
  );
}
export function AttemptChanges({ before, session }) {
  const rows = changes(before, session);
  return (
    <details open className="coach-detail">
      <summary>Changes since your previous attempt</summary>
      <p>
        Coverage {before.result.coverage}% → {session.result.coverage}% ·
        Clarity {before.result.clarity}% → {session.result.clarity}%
      </p>
      <small>
        {before.result.engine} → {session.result.engine}
      </small>
      {rows
        .filter((r) => r.before !== r.after)
        .map((r) => (
          <p key={r.note}>
            <b>
              {r.before} → {r.after}
            </b>{" "}
            · {r.note}
          </p>
        ))}
      {rows.every((r) => r.before === r.after) && (
        <p>Shared note points have the same coverage labels.</p>
      )}
      <div className="attempt-pair">
        <blockquote>{before.transcript}</blockquote>
        <blockquote>{session.transcript}</blockquote>
      </div>
    </details>
  );
}
