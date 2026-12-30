# Recall Studio

A local-first active recall coach that checks your spoken or typed explanations against your own study notes. Explain a topic from memory, inspect the exact evidence behind your scores, practice viva follow-ups, review weak concepts, and schedule revisions—all from your browser.

It works offline with a built-in local grader, and optionally connects to **Gemini** or **Groq** for semantic grading, coaching, and Whisper speech-to-text.

---

## Key Features

- **Notes-Grounded Feedback:** Scores every claim against your own notes instead of generic textbook text, highlighting exact quotes and missing points.
- **Voice or Typed Recall:** Record answers with pause/resume (excludes pause time) or type directly for a quiet, fully offline workflow.
- **6 Practice Modes:** Active Recall, Feynman, AI Viva, Interview, Revision, and Communication.
- **Interactive Coaching:** Drill weak concepts with hints first, retry before revealing the worked answer, or request simpler explanations in **English, Hindi, or Hinglish**.
- **Linked Second Attempts:** Re-explain the same topic and compare both attempts side-by-side against shared note labels.
- **Local Library & Revision Schedule:** Organize notes by subject, add or delete notes and sessions cleanly, track calibration against your own hand marks, and get review dates calculated from saved sessions.
- **Bring Your Own Key (or Server Env):** Use personal API keys in the browser profile, or configure server-side keys for shared group access.

---

## Quick Start

### Prerequisites
- **Node.js** `20.19+` or `22.12+`
- Microphone access works on `localhost` or `HTTPS`. Typed recall works completely offline.

### Run Locally
```bash
git clone [https://github.com/tannuranga25-lab/recall-studio.git](https://github.com/tannuranga25-lab/recall-studio.git)
cd recall-studio
npm install
npm run build
npm start
```
Open the `localhost` URL printed in your terminal.

> **For development (hot reload):**
> ```bash
> npm run dev
> ```
> Stop the dev server before running `npm start` on the same port.

> **Run tests:**
> ```bash
> npm test
> ```

---

## How to Use Recall Studio

### 1. Pick a Note (or Add Your Own)
- Open **My notes** to browse the study library across 6 CS/semester subjects (81 sections across 304 pages — DSA, Operating Systems & Linux, Computer Networking, Introduction to ChatGPT, Semester 3 Web Development, and New Age Life Skills 3).
- Click **Practise this note** to load a section straight into the editor, or **Source PDF** to view original diagrams and tables *(when local source PDFs are present)*.
- To add personal notes, go to **My notes → Add note**, or copy whatever is currently in your editor.

### 2. Run Your First Recall Session
1. Choose a **learning mode**, **coach language** (English / Hindi / Hinglish), **difficulty**, and **reference policy**.
2. Enter a topic title and paste notes *(short bullets with one idea per line work best)*.
3. Click **Start recording** to explain from memory, or **Type instead** for offline typed practice.
4. Review your transcript *(keep natural hesitations like "um" if you want delivery feedback)*, then click **Review comparison → Grade my recall**.
   - With Gemini/Groq configured, this runs semantic grading.
   - Without API keys, the local background worker returns a fast keyword/overlap estimate.
5. Click any score to inspect the supporting lines and evidence behind it.

### 3. Fix Weak Spots with Learning Coach
- In **Learning coach**, pick any missed or weak concept.
- Start a **viva question**, ask for a **targeted lesson**, or request a **simpler explanation**.
- Partial or wrong answers give a **hint first**; the worked answer only opens when you explicitly ask for it after trying.
- Click **Try another explanation** to create a linked second attempt and compare both transcripts side-by-side (with an optional AI wording comparison).

### 4. Track Revisions & Manage Data
- **Dashboard:** Schedules upcoming reviews automatically from completed sessions and highlights recurring misconceptions.
- **History & Calibration:** Reopen past attempts, compare grader scores with your own hand marks, and keep records locally in your browser (`localStorage` + `IndexedDB` for graded audio). Opening history never makes a new AI call.
- **Delete notes:** Open a note → **Delete note**, or open a subject → **Delete subject notes**.
- **Delete sessions:** Go to **History & Calibration → Delete session** to permanently remove that attempt's transcript, snapshot, scores, practice turns, calibration marks, and saved audio. *(Dashboard stats recalculate immediately; use the same browser profile and localhost port to keep your history.)*

---

## Practice Modes

| Mode | What It Checks & Does |
| :--- | :--- |
| **Active recall** | Core facts, relationships, and examples retrieved from memory. |
| **Feynman** | Spots jargon, circular definitions, and missing "why" steps; compares a simpler rewrite. |
| **AI viva** | Takes a baseline answer, then asks adaptive *why / how / what-if* or debugging questions. |
| **Interview** | Focuses on trade-offs and technical or real-world scenarios. |
| **Revision** | Targets previously weak concepts via fresh AI questions or focused offline recall. |
| **Communication** | Reviews explanation quality across 8 aspects and adapts answers for exams, interviews, or talks. |

Coaching prose adapts to **English, Hindi, or Hinglish**, while direct quotations stay in their original source language.

---

## Optional AI Setup

The app runs offline out of the box. Connect **Gemini** and/or **Groq** whenever you want semantic grading, viva coaching, or Whisper audio transcription.

### Option A: Browser-Side Keys (Personal Local Use)
1. Open **API Keys** in the app header.
2. Add your **Gemini** and/or **Groq** key (stored locally in your browser profile and sent directly to the provider).
3. Optionally customize model IDs under **Provider models**.

| Task | Default Provider & Model | Notes |
| :--- | :--- | :--- |
| **Primary grading & coaching** | Google `gemini-3.5-flash-lite` | Used first when configured. |
| **Fallback grading & coaching** | Groq `llama-3.3-70b-versatile` | Used if only Groq is set or if Gemini fails. |
| **Recorded audio transcription** | Groq `whisper-large-v3` | Configurable (e.g., `whisper-large-v3-turbo`). Falls back to browser speech recognition when Groq isn't configured. |

*(Quotas, pricing, and model availability depend on your provider account. The key-check button verifies access to the model list endpoint.)*

### Option B: Server-Managed Keys (Shared Group Access)
Set environment variables before running `npm start` so keys never reach the browser:

```bash
export GEMINI_API_KEY="your-gemini-key"
export GROQ_API_KEY="your-groq-key"
# Optional overrides:
export GEMINI_MODEL="gemini-3.5-flash-lite"
export GROQ_MODEL="llama-3.3-70b-versatile"
export WHISPER_MODEL="whisper-large-v3"
export PORT=3000
npm start
```

For shared deployment behind an HTTPS reverse proxy, also set:
- `RECALL_PUBLIC_ORIGIN`: exact HTTPS origin (no trailing slash)
- `RECALL_ACCESS_PASSWORD`: strong password (enables HTTP Basic auth with username `recall`)

Server mode enforces origin/client-header checks and global limits of **4 concurrent AI operations** and **40 requests/minute**. Sessions still remain local to each browser profile (single-group access gate, not multi-tenant cloud sync).

---

## How Scoring & Scheduling Work

- **Coverage:** `1` (covered), `0.5` (partial), or `0` (missed) per note point.
- **Correctness:** Supported claims ÷ checked claims. Claims outside your notes are marked unverified (`—` means insufficient evidence).
- **Clarity (0–100):** Combines filler density (**40%**), opening structure (**35%**), and measured speaking pace (**25%**, target 120–150 WPM). Untimed/typed entries normalize across the remaining weights. *Note: English filler matching can overcount meaningful uses of "like" and miss Hindi fillers.*
- **Reference Policy:** *Reference-based* scores strictly against your supplied notes. *Knowledge-enhanced* adds clearly labeled, unverified AI observations for extra context or potential errors (no external fact-checking or fabricated citations).
- **Spaced Revision:** Recalling a concept cleanly across separate days expands its interval through **1 → 3 → 7 → 14 → 30 days**. Partial or missed evidence resets it to **1 day**; same-day repeats don't advance the streak.
- **Misconceptions & Calibration:** Recurring misconceptions require the same category and note across at least 2 distinct saved sessions. Calibration shows the mean absolute difference between grader scores and your manual marks.

---

## Tech Stack & Project Structure

- **Frontend:** React, Vite, Tailwind CSS, Lucide Icons, `MediaRecorder` + canvas waveform
- **Storage:** `localStorage` (notes, transcripts, feedback, practice history) + `IndexedDB` (graded audio)
- **Server:** Node.js (`server/api.mjs`) for static serving, optional server-side AI proxy, and Basic auth gating

```text
src/
├── ai/             # Model config, task prompts, response schemas, transport
├── providers.js    # Routing, cancellation, 8-entry memory cache & offline fallback
├── learning.js     # Revision scheduling & progress calculations
├── Coach.jsx       # Interactive viva, hints & teaching flow
└── Learning.jsx    # Preferences & revision dashboard
server/
└── api.mjs         # Server-managed AI proxy & shared access gate
tests/              # Node test suite (scoring, contracts & error handling)
```

All AI responses pass through strict schema and evidence checks that bind quotes and note IDs to the actual supplied text. Learner text and notes are passed as separate data messages to reduce instruction injection.

---

## Known Limitations

- **Browser-local storage:** Clearing site data, switching browser profiles, or changing the `localhost` port starts a fresh shelf/history.
- **Local offline grader:** Keyword/overlap-based and English-oriented; connect Gemini or Groq for true semantic feedback and Hinglish/Hindi coaching.
- **Test coverage note:** Automated tests use deterministic math checks and mocked AI responses covering paraphrases, wrong reasoning, Hinglish, timeouts, rate limits, invalid JSON, and offline fallback.
- **External limits:** Live speech accuracy, latency, and API quotas depend on your browser, network, and provider accounts.

---

## Planned Roadmap (v2)

- Database persistence (PostgreSQL + Prisma) so notes and history survive browser resets
- Smaller 60–90 second micro-cards with a calmer 3-screen daily drill UI
- Deterministic code-only scoring separated from LLM verdict classification