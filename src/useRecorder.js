import { useEffect, useRef, useState } from "react";

const measure = (r) =>
  (r.elapsed + (r.since === null ? 0 : performance.now() - r.since)) / 1000;
const combined = (r) =>
  [...r.pieces, r.partial].filter(Boolean).join(" ").trim();

function release(r) {
  clearInterval(r.timer);
  cancelAnimationFrame(r.frame || 0);
  if (r.speech) {
    r.speech.onend = r.speech.onresult = r.speech.onerror = null;
    try {
      r.speech.abort();
    } catch {
      /* Already ended. */
    }
  }
  r.stream?.getTracks().forEach((track) => track.stop());
  if (r.ctx && r.ctx.state !== "closed") r.ctx.close().catch(() => {});
}
function startMeter(r, canvas) {
  const Audio = window.AudioContext || window.webkitAudioContext;
  const pen = canvas?.getContext("2d");
  if (!Audio || !pen) return;
  try {
    r.ctx = new Audio();
    r.ctx.resume().catch(() => {});
    const input = r.ctx.createMediaStreamSource(r.stream);
    const analyser = r.ctx.createAnalyser();
    analyser.fftSize = 512;
    input.connect(analyser);
    const samples = new Uint8Array(analyser.fftSize);
    let last = 0;
    const frame = (now) => {
      if (now - last > 65 && r.mode === "recording") {
        analyser.getByteTimeDomainData(samples);
        pen.clearRect(0, 0, canvas.width, canvas.height);
        pen.fillStyle = "#0284c7";
        for (let i = 0; i < 44; i++) {
          let peak = 0;
          for (let j = i * 11; j < (i + 1) * 11; j++)
            peak = Math.max(peak, Math.abs(samples[j] - 128));
          const height = 4 + 46 * Math.min(1, peak / 48);
          pen.fillRect(i * 6, (52 - height) / 2, 4, height);
        }
        last = now;
      }
      r.frame = requestAnimationFrame(frame);
    };
    r.frame = requestAnimationFrame(frame);
  } catch {
    /* Audio recording also works on browsers without a visualizer. */
  }
}
function listen(r, publish, warn, locale) {
  const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Speech) {
    warn(
      "Live transcription is unavailable in this browser. You can replay the recording and type your transcript.",
    );
    return;
  }
  let speech;
  try {
    speech = new Speech();
  } catch {
    warn(
      "Live speech recognition is unavailable. Use the transcript editor after recording.",
    );
    return;
  }
  r.speech = speech;
  speech.lang = locale || navigator.language || "en-US";
  speech.continuous = true;
  speech.interimResults = true;
  speech.onresult = (event) => {
    const parts = Array.from(event.results)
      .map((result) => result[0].transcript.trim())
      .filter(Boolean);
    r.partial = parts.join(" ");
    publish(combined(r));
  };
  speech.onerror = (event) => {
    if (event.error === "aborted" || event.error === "no-speech") return;
    r.speechFailed = true;
    warn(
      "Browser transcription stopped (" +
        event.error +
        "). Your audio is still recording. You can complete the transcript by hand.",
    );
  };
  speech.onend = () => {
    if (r.partial) r.pieces.push(r.partial);
    r.partial = "";
    if (r.mode === "recording" && !r.speechFailed) {
      try {
        speech.start();
      } catch {
        warn(
          "Live speech recognition stopped. Review the transcript after recording.",
        );
      }
    }
    r.speechEnded?.();
  };
  try {
    speech.start();
  } catch {
    warn(
      "Live transcription could not start. You can still record and enter text.",
    );
  }
}

export function useRecorder(callbacks) {
  const handlers = useRef(callbacks);
  handlers.current = callbacks;
  const active = useRef(null);
  const [mode, setMode] = useState("idle");
  const [seconds, setSeconds] = useState(0);
  const meter = useRef(null);
  const [live, setLive] = useState("");
  useEffect(
    () => () => {
      const r = active.current;
      active.current = null;
      if (r) {
        r.mode = "disposed";
        if (r.recorder && r.recorder.state !== "inactive") {
          r.recorder.onstop = null;
          r.recorder.stop();
        }
        release(r);
      }
    },
    [],
  );
  async function start(useBrowserSpeech, locale) {
    if (active.current) return;
    const r = {
      mode: "requesting",
      elapsed: 0,
      since: null,
      pieces: [],
      partial: "",
      chunks: [],
    };
    active.current = r;
    setMode("requesting");
    try {
      if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder)
        throw new Error(
          "Recording is unavailable here. Use localhost or HTTPS, or enter your transcript manually.",
        );
      r.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (active.current !== r) {
        release(r);
        return;
      }
      const mime = [
        "audio/webm;codecs=opus",
        "audio/mp4",
        "audio/ogg;codecs=opus",
        "audio/webm",
      ].find((t) => MediaRecorder.isTypeSupported?.(t));
      r.recorder = new MediaRecorder(r.stream, mime ? { mimeType: mime } : {});
      r.recorder.ondataavailable = (event) => {
        if (event.data.size) r.chunks.push(event.data);
      };
      r.recorder.onerror = () => {
        handlers.current.onWarn(
          "The microphone was interrupted. Review any captured audio or enter the transcript by hand.",
        );
        if (r.recorder.state !== "inactive") r.recorder.stop();
      };
      r.recorder.onstop = async () => {
        if (active.current !== r) return;
        const duration = measure(r);
        r.mode = "finishing";
        setMode("finishing");
        clearInterval(r.timer);
        if (r.speech && !r.speechFailed) {
          await new Promise((resolve) => {
            const timeout = setTimeout(resolve, 500);
            r.speechEnded = () => {
              clearTimeout(timeout);
              resolve();
            };
            try {
              r.speech.stop();
            } catch {
              r.speechEnded();
            }
          });
        }
        const blob = new Blob(r.chunks, {
          type: r.recorder.mimeType || r.chunks[0]?.type || "audio/webm",
        });
        release(r);
        if (active.current !== r) return;
        active.current = null;
        setMode("idle");

        setSeconds(duration);
        handlers.current.onFinish({ blob, duration, transcript: combined(r) });
      };
      r.recorder.start(300);
      r.since = performance.now();
      r.mode = "recording";
      setSeconds(0);
      setLive("");
      setMode("recording");
      handlers.current.onBegin();
      startMeter(r, meter.current);
      r.timer = setInterval(() => setSeconds(Math.floor(measure(r))), 250);
      if (useBrowserSpeech)
        listen(
          r,
          setLive,
          (message) => handlers.current.onWarn(message),
          locale,
        );
    } catch (error) {
      release(r);
      if (active.current !== r) return;
      active.current = null;
      setMode("idle");
      handlers.current.onWarn(
        error.name === "NotAllowedError"
          ? "Microphone access was declined. Allow it in your browser or use Type instead."
          : error.name === "NotFoundError"
            ? "No microphone was found. Use Type instead to continue."
            : error.message,
      );
    }
  }
  function pause() {
    const r = active.current;
    if (r?.mode !== "recording") return;
    r.recorder.pause();
    r.elapsed = measure(r) * 1000;
    r.since = null;
    r.mode = "paused";
    setMode("paused");

    try {
      r.speech?.stop();
    } catch {
      /* Recognition can stop independently. */
    }
  }
  function resume() {
    const r = active.current;
    if (r?.mode !== "paused") return;
    r.recorder.resume();
    r.since = performance.now();
    r.mode = "recording";
    setMode("recording");
    if (!r.speechFailed) {
      try {
        r.speech?.start();
      } catch {
        /* onend restarts recognition if still closing. */
      }
    }
  }
  function stop() {
    const r = active.current;
    if (r?.mode === "requesting") {
      active.current = null;
      setMode("idle");
      return;
    }
    if (!r || !["recording", "paused"].includes(r.mode)) return;
    r.elapsed = measure(r) * 1000;
    r.since = null;
    r.mode = "finishing";
    setMode("finishing");
    if (r.recorder.state !== "inactive") r.recorder.stop();
    else r.recorder.onstop?.();
  }
  return { mode, seconds, meter, live, start, pause, resume, stop };
}
