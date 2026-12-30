import { useEffect, useRef, useState } from "react";
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  FileText,
  Play,
  Plus,
  Trash2,
  ExternalLink,
} from "lucide-react";
import { Dialog } from "./Chrome.jsx";
import {
  listNotes,
  readNote,
  removeNote,
  removeSubject,
  saveNote,
} from "./noteStore.js";

export default function NotesDrawer({ close, useNote, draft }) {
  const [items, setItems] = useState(null),
    [subject, setSubject] = useState(""),
    [query, setQuery] = useState("");
  const [selected, setSelected] = useState(null),
    [body, setBody] = useState(""),
    [writing, setWriting] = useState(false);
  const [newSubject, setNewSubject] = useState(""),
    [title, setTitle] = useState(""),
    [text, setText] = useState("");
  const [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  const channel = useRef(null),
    alive = useRef(true),
    generation = useRef(0);
  async function refresh() {
    const all = await listNotes();
    if (!alive.current) return;
    setItems(all);
    setSelected((old) => (all.some((i) => i.id === old?.id) ? old : null));
    setSubject((old) => (all.some((i) => i.subject === old) ? old : ""));
  }
  useEffect(() => {
    alive.current = true;
    refresh().catch((e) =>
      setMessage(e.message || "Browser storage is unavailable."),
    );
    if (typeof BroadcastChannel !== "undefined") {
      channel.current = new BroadcastChannel("recall-studio-notes");
      channel.current.onmessage = () =>
        refresh().catch((e) => setMessage(e.message));
    }
    return () => {
      alive.current = false;
      channel.current?.close();
      channel.current = null;
    };
  }, []);
  async function act(fn) {
    setBusy(true);
    setMessage("");
    try {
      await fn();
    } catch (e) {
      if (alive.current)
        setMessage(e.message || "Browser storage is unavailable.");
    } finally {
      if (alive.current) setBusy(false);
    }
  }
  async function changed(msg) {
    await refresh();
    channel.current?.postMessage("changed");
    setMessage(msg);
  }
  function enter(item) {
    const version = ++generation.current;
    act(async () => {
      const content = await readNote(item);
      if (alive.current && version === generation.current) {
        setSelected(item);
        setBody(content);
        setSubject(item.subject);
      }
    });
  }
  function back() {
    setMessage("");
    if (writing) setWriting(false);
    else if (selected) {
      setSelected(null);
      setBody("");
    } else {
      setSubject("");
      setQuery("");
    }
  }
  function add() {
    setNewSubject(subject || draft.subject || "");
    setTitle(draft.title || "");
    setText(draft.notes || "");
    setWriting(true);
    setMessage("");
  }
  const allSubjects = [...new Set((items || []).map((i) => i.subject))].sort();
  const match = (q) => q.toLowerCase().includes(query.trim().toLowerCase());
  const filtered = (items || [])
    .filter(
      (i) =>
        (!subject || i.subject === subject) && match(i.title + " " + i.subject),
    )
    .sort(
      (a, b) =>
        (a.first || Infinity) - (b.first || Infinity) ||
        a.title.localeCompare(b.title),
    );
  const range = (i) =>
    i.first === i.last ? "p. " + i.first : "pp. " + i.first + "–" + i.last;
  return (
    <Dialog title="My notes" close={close} drawer locked={busy}>
      <div className="drawer-head">
        <span className="tile">
          <BookOpen />
        </span>
        <h2>My notes</h2>
        <p className="muted">Pick a section to read or practise from memory.</p>
      </div>
      <div className="drawer-content shelf">
        {(subject || selected || writing) && (
          <button className="text-button" onClick={back} disabled={busy}>
            <ChevronLeft />
            Back
          </button>
        )}
        {message && (
          <p role="status" className="shelf-message">
            {message}
          </p>
        )}
        {writing ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              act(async () => {
                const saved = await saveNote(newSubject, title, text);
                await changed("Note saved.");
                setSubject(saved.subject);
                setSelected(saved);
                setBody(saved.body);
                setWriting(false);
              });
            }}
          >
            <h3>Save a note</h3>
            <label>
              Subject
              <input
                list="note-subjects"
                required
                maxLength={120}
                value={newSubject}
                onChange={(e) => setNewSubject(e.target.value)}
              />
            </label>
            <datalist id="note-subjects">
              {allSubjects.map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
            <label>
              Note title
              <input
                required
                maxLength={140}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </label>
            <label>
              Notes
              <textarea
                rows={8}
                required
                maxLength={18000}
                value={text}
                onChange={(e) => setText(e.target.value)}
              />
            </label>
            <button
              className="button blue"
              disabled={
                busy || !title.trim() || !text.trim() || !newSubject.trim()
              }
            >
              Save note
            </button>
          </form>
        ) : selected ? (
          <>
            <h3>{selected.title}</h3>
            <p className="muted">
              {selected.subject}
              {selected.asset && " · " + range(selected)}
            </p>
            <div className="shelf-actions">
              <button
                className="button blue"
                disabled={busy}
                onClick={() =>
                  act(async () => useNote(selected, await readNote(selected)))
                }
              >
                <Play />
                Practise this note
              </button>
              {selected.pdf && (
                <a
                  className="button white"
                  href={import.meta.env.BASE_URL + selected.pdf}
                  rel="noreferrer"
                  target="_blank"
                >
                  Source PDF <ExternalLink size={14} />
                </a>
              )}
            </div>
            <p className="shelf-preview">{body}</p>
            <button
              className="delete-action"
              disabled={busy}
              onClick={() => {
                if (
                  window.confirm(
                    "Delete “" +
                      selected.title +
                      "” from My notes in this browser?",
                  )
                )
                  act(async () => {
                    await removeNote(selected.id);
                    setSelected(null);
                    setBody("");
                    await changed("Note deleted.");
                  });
              }}
            >
              <Trash2 />
              Delete note
            </button>
          </>
        ) : (
          <>
            <div className="shelf-heading">
              <h3>{subject || "Subjects"}</h3>
              <button
                className="text-button"
                onClick={add}
                disabled={busy || !items}
              >
                <Plus />
                Add note
              </button>
            </div>
            <label>
              Search notes
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Subject or section title"
              />
            </label>
            {!items ? (
              <p className="muted">
                {message ? "Reopen My notes to retry." : "Opening your notes…"}
              </p>
            ) : !subject && !query.trim() ? (
              allSubjects.length ? (
                allSubjects.map((s) => (
                  <button
                    className="shelf-row"
                    key={s}
                    onClick={() => {
                      setSubject(s);
                      setQuery("");
                      setMessage("");
                    }}
                  >
                    <BookOpen />
                    <span>
                      <strong>{s}</strong>
                      <small>
                        {items.filter((i) => i.subject === s).length} notes
                      </small>
                    </span>
                    <ChevronRight />
                  </button>
                ))
              ) : (
                <p>
                  Your notes shelf is empty. Add a note to start practising.
                </p>
              )
            ) : filtered.length ? (
              filtered.map((i) => (
                <button
                  className="shelf-row"
                  key={i.id}
                  disabled={busy}
                  onClick={() => enter(i)}
                >
                  <FileText />
                  <span>
                    <strong>{i.title}</strong>
                    <small>
                      {!subject && i.subject + " · "}
                      {i.asset ? range(i) : "Personal note"}
                    </small>
                  </span>
                  <ChevronRight />
                </button>
              ))
            ) : (
              <p className="muted">No matching notes.</p>
            )}
            {subject && (
              <button
                className="delete-action"
                disabled={busy}
                onClick={() => {
                  const count = items.filter(
                    (i) => i.subject === subject,
                  ).length;
                  if (
                    window.confirm(
                      "Delete all " +
                        count +
                        " notes in “" +
                        subject +
                        "” from this browser? Saved practice sessions are separate.",
                    )
                  )
                    act(async () => {
                      await removeSubject(subject);
                      setSubject("");
                      setQuery("");
                      await changed("Subject notes deleted.");
                    });
                }}
              >
                <Trash2 />
                Delete subject notes
              </button>
            )}
          </>
        )}
      </div>
    </Dialog>
  );
}
