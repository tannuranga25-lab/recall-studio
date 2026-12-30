# Recall Studio 2.1

A personal recall coach for a student's own study notes. Explain a topic, inspect the evidence behind the feedback, answer a viva question, learn a weak concept and try again. The first launch opens an empty workspace.

## Run the included build

Use Node.js 22.12+ or Node 20.19. Extract the ZIP into a folder and open a terminal beside `package.json`. Run:

```sh
npm start
```

Open the localhost address printed by the server. The production build, fonts and local grader are bundled. Starting it needs no package installation, billing setup or internet. Microphone recording uses localhost or HTTPS. Browser speech recognition depends on browser support and may contact the browser vendor. Use typed recall for a fully offline workflow.

## My notes and deletion

Open **My notes** to browse six subjects from your five semester PDFs. Data Structures & Algorithms uses pages 1–16 of dsa.pdf. Operating Systems & Linux uses pages 17–40. Computer Networking, Introduction to ChatGPT, Semester 3 Web Development and New Age Life Skills 3 use the other four PDFs. All 304 source pages are represented. The shelf contains 81 manageable sections. Page ranges use the uploaded PDF's original numbering. Use **Source PDF** for diagrams, tables and the original layout, or **Practise this note** to load the section into a new recall.

**My notes → Add note** saves a personal note, or copies the current editor contents into your shelf. Open one note and select **Delete note**, or open a subject and select **Delete subject notes**. Confirmed removals persist in the current browser. The bundled source files remain in the ZIP. Clearing site data, opening a different browser profile, or changing the app address creates a fresh shelf. Notes are separate from saved sessions, which contain a snapshot of the text used for grading.

**History & Calibration → Delete session** removes the saved transcript, reference snapshot, scores, practice turns, calibration and archived recording for that attempt. The dashboard recalculates from the remaining sessions. If audio storage is temporarily unavailable, removal retries at startup. To keep access to your existing history, use the same browser and localhost address as before.

## First session

1. Choose the learning mode, coach language, difficulty and reference policy. Add a title and notes, ideally one idea per bullet.
2. Record your explanation or select **Type instead**. The timer excludes pauses. Review the transcript, preserving audible hesitations.
3. Select **Review comparison** and **Grade my recall**. With eligible provider credentials this runs a semantic review. Otherwise the local worker returns a labeled estimate. Select any score to inspect its evidence.
4. In **Learning coach**, select a weak concept. Start a viva, request a targeted lesson, or ask for a simpler explanation. Spoken and typed viva answers are supported. A partial or incorrect answer gets a hint. The worked answer appears on explicit request after an attempt.
5. **Try another explanation** creates a separate linked attempt. Feedback compares shared note labels and both transcripts. Request an AI wording comparison for paired quotations. **Dashboard** schedules revision from actual completed sessions. **History & Calibration** reopens saved work and keeps manual marks.

### Mode-specific practice

| Mode | Evidence and activity |
| --- | --- |
| Active recall | Recall core facts, relationships and examples unaided. |
| Feynman | Identify jargon, circular definitions and missing reasons. Compare a simpler second explanation. |
| AI viva | Give a baseline, then answer adaptive why/how/what-if or debugging questions. |
| Interview | Explain trade-offs and solve technical or real-world scenarios. |
| Revision | Retrieve a previously weak concept. Dashboard recommendations can open a fresh AI question or a focused offline recall. |
| Communication | Receive feedback on eight aspects of explanation and adapt the same knowledge for an exam, interview or presentation. |

AI reviews distinguish factual recall, conceptual understanding, reasoning and application. “Not observed” indicates insufficient evidence. Hindi, Hinglish and English apply to coaching prose. Quotations remain in the source language. Teaching, viva and rewrites are requested individually. Opening history never triggers a new paid review.

## Provider configuration

For personal localhost use, open **API Keys**. Add one or both keys. **Provider models** allows custom IDs. Keys remain in the browser profile and are sent directly to the chosen provider for authentication. Each provider may receive the notes, transcript or recorded audio needed for the operation, including during configured fallback. Use provider accounts for which you are eligible. Pricing, quotas, regions and model access are account-specific.

| Operation | Default | Configuration |
| --- | --- | --- |
| Semantic grading and coaching | Google `gemini-3.5-flash-lite` | Gemini first when configured. [Model catalog](https://ai.google.dev/gemini-api/docs/models) · [Key management](https://aistudio.google.com/apikey) |
| Alternate grading and coaching | Groq `llama-3.3-70b-versatile` | Used directly with a Groq-only connection or after a Gemini failure. [Supported models](https://console.groq.com/docs/models) · [Key management](https://console.groq.com/keys) |
| Recorded audio | Groq `whisper-large-v3` | Configurable, including `whisper-large-v3-turbo`. Without Groq, capture uses browser speech when available. [Speech models](https://console.groq.com/docs/speech-to-text) |

Model IDs were checked against official catalogs on 10 December 2026. A successful key check confirms access to the model-list endpoint. Individual models may still be unavailable for the account.

### Server-managed keys and shared use

The included Node server supports server-side provider calls. Set `GEMINI_API_KEY` or `GROQ_API_KEY` in the server environment before running `npm start`. Keys stay server-side. Optional overrides are `GEMINI_MODEL`, `GROQ_MODEL`, `WHISPER_MODEL` and `PORT`. The browser sees configured provider flags and model IDs. No key goes into a session, a Vite build variable or an application log.

For shared access, place the loopback server behind an **HTTPS reverse proxy**. Set `RECALL_PUBLIC_ORIGIN` to the exact HTTPS origin (no trailing slash) and `RECALL_ACCESS_PASSWORD` to a strong private password via your host's secret configuration. Preserve the public Host header, forward Authorization, and avoid logging credentials or request bodies. The server challenges all routes with HTTP Basic authentication, username `recall`. AI POST requests require the expected origin and client header. Global limits are four simultaneous AI operations and forty requests per minute. A shared installation uses the administrator's model choices. Browser sessions remain local to each browser profile. This is a single-group access gate, not a multi-tenant account or cloud sync system. The ZIP is a local application, not a deployed service.

## How feedback and revision work

- Coverage gives 1, 0.5 or 0 credit per covered, partial or missed note point. Correctness uses supported claims divided by checked claims. Claims beyond the notes remain unverified. A dash means there was insufficient evidence.
- Word count, WPM and possible fillers are calculated from the reviewed transcript. English filler matching can overcount meaningful uses of “like” and miss Hindi fillers. WPM needs a duration. The clarity score combines filler density (40%), opening structure (35%) and measured pace (25%, target 120–150 WPM). The remaining weights are normalized for untimed text. Opening structure is a grader judgment. AI communication advice is displayed separately.
- Reference-based scores always use the supplied notes. Knowledge-enhanced mode can add clearly labeled, unverified AI observations about possible errors or additional context. The app performs no external fact verification and generates no source citations.
- Successful recall on different days increases a concept's review interval through 1, 3, 7, 14 and 30 days. Partial or missed evidence resets it to one day. Same-day repeats do not advance the streak. Deterministic scheduling prioritizes due and weak items. The dashboard shows the latest evidence source and difficulty. A recurring misconception requires the same category and note across at least two distinct saved sessions. Concept matching across sessions uses normalized topic and note text. Reworded reference notes may form a new item.
- History shows actual coverage and communication changes. Calibration reports the mean absolute difference between available grader scores and hand marks. These observations are practice signals, not proof of mastery.

## Architecture and compatibility

React, Vite, Tailwind and Lucide are retained from 1.1. Recording remains in MediaRecorder, with canvas audio levels; notes, transcripts, feedback and practice turns use the existing localStorage history. IndexedDB keeps graded audio. Existing 1.1 sessions load with their original scores and evidence. Use the same browser profile and localhost address, including the port, to access prior sessions. Close the old local server first if it occupies the usual port.

`src/ai/` separates model configuration, task-specific system prompts, response contracts and transport. Localhost personal mode and the server use the same validators. A schema checks every field and status, and evidence checks bind quotes and note IDs to the actual supplied data. Notes and learner text are passed in a separate data message. This mitigates instruction injection, but cannot guarantee a model interprets evidence correctly.

`src/providers.js` handles routing, cancellation, an eight-entry in-memory evaluation cache, and labeled fallback. Repeated identical reviews reuse validated AI judgments and recompute timing metrics. Changing keys clears the cache. Background workers handle local grading. Question requests include the target, a short baseline excerpt, up to three recent turns and a bounded question list. Local duplicate checks also consider older answered questions. The app never sends a student's whole history.

`src/learning.js` calculates scheduling and progress. `src/Coach.jsx` runs interactive coaching, and `src/Learning.jsx` displays preferences and the dashboard. `server/api.mjs` implements server-managed access. No new runtime dependencies were introduced.

## Development and verification

```sh
npm install --include=dev
npm run dev
npm test
npm run build
npm start
```

Use `npm run dev` for local source editing. Stop that server before starting the packaged build on the same port. Test server-managed AI with `npm start`. The Node tests use deterministic calculations and mocked model responses covering paraphrases, keyword-rich wrong answers, partial/missing concepts, wrong reasoning, Hindi/Hinglish, adaptive questions, comparison, credential errors, cancellation, timeout, rate limits, invalid JSON, offline fallback, untrusted notes and old history.

Live paid inference and recognition accuracy were not verified with private credentials. Mocked tests verify the application's handling of those cases, not real model grading quality. Network delays, incomplete speech recognition, provider quotas and browser storage limits still apply. The local grader is English-oriented and cannot substitute for semantic coaching. If a follow-up service fails, the current session stays available for retry or offline practice.

An optional browser test covers recording, calibration, adaptive viva hints and retries, teaching, comparison and dashboard revision on the bundled build. Install Python Playwright and its Chromium browser, then run `python tests/browser_smoke.py` with port 5188 available. Set `CHROMIUM_PATH` if using an existing Chromium executable. This test uses simulated microphone input and provider responses.
