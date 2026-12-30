import { lazy, Suspense } from "react";
import {
  deleteSession,
  storeSession,
  retryAudioCleanup,
  isDeleted,
} from "./sessionDeletion.js";
import { Coach } from "./Coach.jsx";
import { Dashboard, StudySetup } from "./Learning.jsx";
import { defaults, preferences, prefsOf } from "./ai/config.js";
import { useEffect, useRef, useState } from "react";
import { CheckCircle2, Info, X } from "lucide-react";
import { Header, Hero, HistoryDrawer, KeysDialog } from "./Chrome.jsx";
import { ApiSetupPage } from "./ApiSetupPage.jsx";
import { Feedback } from "./Feedback.jsx";
import { Pipeline, Speak, Transcribe, Compare } from "./Practice.jsx";
import {
  checkKey,
  evaluate,
  transcribeAudio,
  clearEvaluationCache,
  readConfig,
  personalKeysAllowed,
} from "./providers.js";
import {
  createId,
  emptySession,
  loadHistory,
  loadKeys,
  storage,
} from "./session.js";
import { readTake, saveTake } from "./audioArchive.js";
import { useRecorder } from "./useRecorder.js";

const NotesDrawer = lazy(() => import("./NotesDrawer.jsx"));

export default function App() {
  const [history, setHistory] = useState([]);
  const [session, setSession] = useState(emptySession);
  const [personalKeys, setKeys] = useState(() =>
      personalKeysAllowed() ? loadKeys() : {},
    ),
    [deployment, setDeployment] = useState({ managed: !personalKeysAllowed() }),
    [models, setModels] = useState(() => ({
      ...defaults,
      ...storage.read("models", {}),
    })),
    [revision, setRevision] = useState(null),
    [verified, setVerified] = useState(false);
  const [setupDone, setSetupDone] = useState(() => {
    if (personalKeysAllowed()) {
      const saved = loadKeys();
      if (saved?.gemini || saved?.groq) return true;
    }
    try {
      return sessionStorage.getItem("recall_setup_done") === "1";
    } catch {
      return false;
    }
  });
  const [dialog, setDialog] = useState(""),
    [step, setStep] = useState(0);
  const [blind, setBlind] = useState(true),
    [notice, setNotice] = useState(null);
  const [pending, setPending] = useState(false),
    [busy, setBusy] = useState(""),
    [clip, setClip] = useState(null),
    [objectUrl, setObjectUrl] = useState("");
  const keys = deployment.managed
    ? { groq: !!deployment.groq, gemini: !!deployment.gemini }
    : personalKeys;
  const options = {
    models: deployment.managed ? deployment.models : models,
    server: deployment.managed,
  };
  const operation = useRef(null);
  const checking = useRef(0),
    recordingKeys = useRef(null);
  const notify = (text, tone = "info") => setNotice({ text, tone });
  const audio = clip ? objectUrl : "";
  useEffect(() => {
    if (!clip) {
      setObjectUrl("");
      return;
    }
    const url = URL.createObjectURL(clip);
    setObjectUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [clip]);
  useEffect(() => {
    let current = true;
    if (session.audioSaved && !clip) {
      readTake(session.id)
        .then((saved) => {
          if (current && saved) setClip(saved);
          else if (current)
            setNotice({
              text: "The saved audio is unavailable. Your transcript and scores are still here.",
              tone: "info",
            });
        })
        .catch(() => {
          if (current)
            setNotice({
              text: "Saved audio could not be opened in this browser.",
              tone: "info",
            });
        });
    }
    return () => {
      current = false;
    };
  }, [session.id, session.audioSaved, clip]);
  useEffect(() => {
    retryAudioCleanup();
    let alive = true;
    const token = checking.current;
    const controller = new AbortController();
    readConfig(controller.signal)
      .catch(() => ({ managed: !personalKeysAllowed() }))
      .then(async (config) => {
        if (!alive) return;
        setDeployment(config);
        if (config.managed) return;
        const initial = loadKeys();
        const providers = Object.keys(initial).filter((k) => initial[k]);
        if (!providers.length) return;
        const results = await Promise.allSettled(
          providers.map((k) => checkKey(k, initial[k])),
        );
        if (alive && token === checking.current)
          setVerified(results.every((x) => x.status === "fulfilled"));
      });
    function refresh(event) {
      if (event.key === "recall-studio.v1.history") setHistory(loadHistory());
    }
    window.addEventListener("storage", refresh);
    return () => {
      alive = false;
      controller.abort();
      window.removeEventListener("storage", refresh);
    };
  }, []);
  useEffect(() => {
    function handleRemoval(event) {
      if (event.key === "recall-studio.v1.history" && isDeleted(session.id)) {
        operation.current?.abort();
        clearEvaluationCache();
        switchSession(emptySession(), 0);
        notify("This session was deleted in another tab.");
      }
    }
    window.addEventListener("storage", handleRemoval);
    return () => window.removeEventListener("storage", handleRemoval);
  }, [session.id]);
  async function eraseSession(item) {
    const outcome = await deleteSession(item.id);
    clearEvaluationCache();
    if (session.id === item.id) {
      switchSession(emptySession(), 0);
      setDialog("history");
    }
    setHistory(loadHistory());
    return outcome.pending
      ? "Session deleted. Audio removal will retry when browser storage is available."
      : "Session and saved practice data deleted.";
  }
  function startFromNote(item, notes) {
    gate(() =>
      switchSession(
        {
          ...emptySession(),
          title: item.title,
          subject: item.subject,
          notes,
          preferences: prefsOf(session),
        },
        0,
      ),
    );
  }
  function closeDialog() {
    setDialog("");
  }
  async function saveKeys(next, selectedModels = models) {
    clearEvaluationCache();
    const clean = Object.fromEntries(
      Object.keys(defaults).map((k) => [
        k,
        selectedModels[k]?.trim() || defaults[k],
      ]),
    );
    setModels(clean);
    storage.write("models", clean);
    ++checking.current;
    const providers = Object.keys(next).filter((p) => next[p]);
    const checks = await Promise.allSettled(
      providers.map((p) => checkKey(p, next[p])),
    );
    const failed = checks.flatMap((res, i) =>
      res.status === "rejected"
        ? [providers[i] + " (" + res.reason.message + ")"]
        : [],
    );
    setVerified(!!providers.length && !failed.length);
    setKeys(next);
    const stored = storage.write("keys", next);
    closeDialog();
    notify(
      [
        stored
          ? ""
          : "Browser storage is unavailable. Keys last for this tab only.",
        failed.length
          ? "Could not verify " +
            failed.join(", ") +
            ". Check your keys or use local grading."
          : providers.length
            ? "API connection verified."
            : "Offline free mode is ready.",
      ]
        .filter(Boolean)
        .join(" "),
      failed.length || !stored ? "info" : "success",
    );
  }
  function patch(fields) {
    setSession((prev) => ({
      ...prev,
      ...(prev.result
        ? { id: createId(), parentId: prev.id, audioSaved: false }
        : {}),
      practice: null,
      ...fields,
      result: null,
      manual: null,
      date: null,
    }));
  }
  function gate(fn) {
    if (
      !session.result &&
      (session.notes.trim() ||
        session.transcript.trim() ||
        session.title.trim() ||
        clip) &&
      !window.confirm(
        "Leave this unfinished session? Your current draft and recording will be cleared.",
      )
    )
      return;
    fn();
  }
  function switchSession(next, target) {
    setRevision(null);
    setBlind(true);
    setClip(null);
    setSession(next);
    setStep(target);
    setNotice(null);
    setDialog("");
    window.scrollTo({ top: 0, behavior: "instant" });
  }
  function persist(next) {
    if (!storeSession(next)) return false;
    setHistory(loadHistory());
    return true;
  }
  async function runWhisper(blob, key) {
    if (operation.current) return;
    const controller = new AbortController();
    operation.current = controller;
    setPending(true);
    try {
      const text = await transcribeAudio(blob, key, {
        ...options,
        signal: controller.signal,
      });
      setSession((prev) => ({
        ...prev,
        transcript: text,
        source: "Groq Whisper",
        result: null,
        practice: null,
        manual: null,
        date: null,
      }));
      notify(
        "Transcription ready. Review the wording before grading.",
        "success",
      );
    } catch (error) {
      if (controller.signal.aborted) {
        notify("Transcription cancelled. Your recording is available.");
        return;
      }
      notify(
        "Whisper could not transcribe this take: " +
          error.message +
          ". Your recording is available above. Enter the transcript or retry.",
      );
    } finally {
      operation.current = null;
      setPending(false);
    }
  }
  const rec = useRecorder({
    onWarn: notify,
    onBegin: () => {
      setNotice(null);
      setClip(null);
      setSession((prev) => ({
        ...prev,
        id: createId(),
        parentId: prev.result ? prev.id : prev.parentId,
        practice: null,
        audioSaved: false,
        source: "Microphone",
        duration: null,
        transcript: "",
        result: null,
        manual: null,
        date: null,
      }));
    },
    onFinish: ({ blob, duration, transcript }) => {
      setClip(blob.size ? blob : null);
      setStep(1);
      setSession((prev) => ({
        ...prev,
        duration: Math.max(0.1, Math.round(duration * 10) / 10),
        transcript,
        source: transcript ? "Browser speech" : "Manual text",
      }));
      if (recordingKeys.current?.groq && keys.groq && blob.size)
        runWhisper(blob, keys.groq);
      else if (!transcript)
        notify(
          "No live transcript was captured. Play your take above and enter the words below.",
        );
    },
  });
  const locked = rec.mode !== "idle" || pending || !!busy;
  function start() {
    if (!session.notes.trim()) {
      notify("Add your reference notes before recording.");
      document.getElementById("notes")?.focus();
      return;
    }
    if (
      clip &&
      !window.confirm("Replace the current take with a new recording?")
    )
      return;
    recordingKeys.current = { ...keys };
    rec.start(
      !keys.groq,
      prefsOf(session).language === "English" ? "en-IN" : "hi-IN",
    );
  }
  async function grade() {
    if (operation.current) return;
    const controller = new AbortController();
    operation.current = controller;
    setBusy("Comparing…");
    setNotice(null);
    try {
      const { result, notices } = await evaluate(session, keys, setBusy, {
        ...options,
        signal: controller.signal,
      });
      controller.signal.throwIfAborted();
      const next = {
        ...session,
        ...(session.result
          ? { id: createId(), parentId: session.id, audioSaved: false }
          : {}),
        practice: null,
        title: session.title.trim() || "Untitled recall",
        result,
        manual: null,
        date: new Date().toISOString(),
      };
      if (clip && !next.audioSaved) {
        try {
          await saveTake(next.id, clip);
          next.audioSaved = true;
        } catch {
          notices.push(
            "Audio storage is unavailable. Replay this take before leaving the session.",
          );
        }
      }
      const saved = persist(next);
      setSession(next);
      setStep(3);
      notify(
        [
          ...notices,
          "Graded with " + result.engine + ".",
          saved
            ? "Session saved."
            : "Browser storage is full or unavailable. This result is available in this tab.",
        ].join(" "),
        notices.length || !saved ? "info" : "success",
      );
    } catch (error) {
      notify(
        controller.signal.aborted
          ? "Review cancelled. Your notes and transcript are still here."
          : error.message,
      );
    } finally {
      operation.current = null;
      setBusy("");
    }
  }
  function startRetry(original, mode) {
    const next = {
      ...emptySession(),
      title: original.title,
      notes: original.notes,
      parentId: original.id,
      preferences: {
        ...prefsOf(original),
        mode: mode || prefsOf(original).mode,
      },
    };
    switchSession(next, 0);
  }
  function savePractice(practice) {
    const next = { ...session, practice };
    if (!persist(next))
      notify(
        "Storage is unavailable. The coaching activity remains in this tab.",
      );
    setSession(next);
  }
  function startRevision(item) {
    const original = loadHistory().find((s) => s.id === item.sessionId);
    if (!original) return;
    gate(() => {
      if (keys.gemini || keys.groq) {
        switchSession(original, 3);
        setRevision({ focus: item.note, mode: "Revision", id: createId() });
      } else
        switchSession(
          {
            ...emptySession(),
            title: original.title,
            notes: item.note,
            focus: item.note,
            preferences: { ...prefsOf(original), mode: "Revision" },
          },
          0,
        );
    });
  }
  function saveCalibration(manual) {
    const next = {
      ...session,
      manual: { ...manual },
      date: session.date || new Date().toISOString(),
    };
    const ok = persist(next);
    setSession(next);
    notify(
      ok
        ? "Calibration saved. Open History & Calibration to compare sessions."
        : "Browser storage is full or unavailable. Your hand scores are available in this tab.",
      ok ? "success" : "info",
    );
    return ok;
  }

  if (
    !deployment.managed &&
    !setupDone &&
    !personalKeys?.gemini &&
    !personalKeys?.groq
  ) {
    return (
      <ApiSetupPage
        keys={personalKeys}
        models={options.models || defaults}
        save={async (next, selectedModels) => {
          await saveKeys(next, selectedModels);
          try {
            sessionStorage.setItem("recall_setup_done", "1");
          } catch {}
          setDialog("");
          setSetupDone(true);
        }}
        skip={() => {
          try {
            sessionStorage.setItem("recall_setup_done", "1");
          } catch {}
          setDialog("");
          setSetupDone(true);
        }}
      />
    );
  }

  return (
    <>
      <Header
        onNotes={() => setDialog("notes")}
        onDashboard={() => {
          setHistory(loadHistory());
          setDialog("dashboard");
        }}
        onHistory={() => {
          setHistory(loadHistory());
          setDialog("history");
        }}
        onKeys={() => setDialog("keys")}
        hasKeys={!!(keys.groq || keys.gemini)}
        verified={verified}
        locked={locked}
      />
      <main className="workspace">
        <Hero
          session={session}
          audio={audio}
          locked={locked}
          playbackError={notify}
          onNew={() => gate(() => switchSession(emptySession(), 0))}
        />
        <Pipeline
          step={step}
          setStep={setStep}
          session={session}
          locked={locked}
        />
        {notice && (
          <div className={"notice " + notice.tone} role="status">
            {notice.tone === "success" ? <CheckCircle2 /> : <Info />}
            <span>{notice.text}</span>
            <button
              className="icon-button"
              onClick={() => setNotice(null)}
              aria-label="Dismiss message"
            >
              <X size={14} />
            </button>
          </div>
        )}
        {(pending || busy) && (
          <button
            className="button white cancel-action"
            onClick={() => operation.current?.abort()}
          >
            Cancel request
          </button>
        )}
        {step === 0 && (
          <StudySetup
            session={session}
            locked={locked}
            onChange={(v) => patch({ preferences: v })}
          />
        )}
        {step === 0 && (
          <Speak
            session={session}
            patch={patch}
            rec={rec}
            start={start}
            blind={blind}
            setBlind={setBlind}
            typeInstead={() => setStep(1)}
            groq={!!keys.groq}
          />
        )}
        {step === 1 && (
          <Transcribe
            session={session}
            patch={patch}
            pending={pending}
            hasAudio={!!audio}
            toCompare={() => setStep(2)}
            canRetry={!!clip && !!keys.groq}
            retry={() => runWhisper(clip, keys.groq)}
          />
        )}
        {step === 2 && (
          <Compare
            session={session}
            keys={keys}
            busy={busy}
            grade={grade}
            go={setStep}
          />
        )}
        {step === 3 && session.result && (
          <Coach
            key={"coach-" + session.id + (revision?.id || "")}
            session={session}
            revision={revision}
            history={history}
            keys={keys}
            options={options}
            update={savePractice}
            retry={startRetry}
            semanticReview={() => {
              setStep(2);
              grade();
            }}
            connect={() => setDialog("keys")}
          />
        )}
        {step === 3 && (
          <Feedback
            key={session.id}
            session={session}
            onSave={saveCalibration}
            onCompare={() => setStep(2)}
          />
        )}
      </main>
      {dialog === "keys" && (
        <KeysDialog
          models={options.models || defaults}
          managed={deployment.managed}
          keys={personalKeys}
          save={saveKeys}
          close={closeDialog}
        />
      )}
      {dialog === "dashboard" && (
        <Dashboard
          history={history}
          close={closeDialog}
          review={startRevision}
          open={(s) => gate(() => switchSession(s, 3))}
        />
      )}
      {dialog === "notes" && (
        <Suspense
          fallback={
            <div className="notice" role="status">
              Opening My notes…
            </div>
          }
        >
          <NotesDrawer
            close={closeDialog}
            useNote={startFromNote}
            draft={session}
          />
        </Suspense>
      )}
      {dialog === "history" && (
        <HistoryDrawer
          remove={eraseSession}
          history={history}
          close={closeDialog}
          open={(h) => gate(() => switchSession(h, 3))}
        />
      )}
    </>
  );
}