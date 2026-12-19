# RoleLens — AI Career Copilot (Advanced Path)

**RoleLens** is the **Advanced (+10 XP)** build of the ApnoAI *“AI Career Copilot — Engineer Your First LLM Product”* project, extended from the provided starter HTML into a deployable, security-minded web application powered by Google’s Gemini API.

> **Honesty & Status Notice:** No real Gemini API key, GitHub repository, or Vercel deployment has been created or connected yet. You must supply your own Gemini API key, push this folder to your GitHub account, and deploy it on Vercel to make the live app work.

---

## Features Implemented (Advanced Path)

### Core Workflow (Preserved & Upgraded)
- Editable **Resume** and **Job Description** fields with live word/character counters and JD completeness hints (`Role Title`, `Skills`, `Responsibilities`, `Qualifications`).
- **Google Gemini API integration** using the current active Flash tier (`gemini-3.8-flash` by default; `gemini-3.6-flash` and `gemini-3.5-flash-lite` selectable), with native `systemInstruction` and structured JSON output via `responseMimeType: "application/json"` + `responseSchema`. *(Note: the starter’s `gemini-2.0-flash` was retired in June 2026 and has been replaced.)*
- **Safe validation & XSS-proof rendering:** every response is parsed, schema-validated, clamped, and HTML-escaped before entering the DOM (handles scores of `0`, markdown-fenced JSON, empty responses, truncated output, rate limits, auth errors, and retired models).
- Clear **ATS estimate disclaimer:** explicitly marks scores as heuristic AI estimates, not hiring guarantees.

### Substantial Advanced Features
1. **PDF Resume Upload (`PDF.js` v3.11.174):** Drag-and-drop or file picker for `.pdf`, `.txt`, and `.md` resumes (up to 10 MB). Groups text items by vertical position to preserve line structure, displays a page extraction progress bar, populates the editable resume field, and warns clearly on oversized, empty, corrupted, password-protected, or image-only/scanned PDFs.
2. **Saved Analysis History (`localStorage`):** Automatically saves past reports with timestamps, resume/role labels, advisor persona, prompt version, language, and model. Supports search/filtering, reopening full reports, **side-by-side comparison** (score delta + resolved/newly missing keywords), individual delete, clear-all (two-step confirm), and JSON export.
3. **Skill-Gap Action Matrix & Grounded Bullet Rewrites:** Beyond the basic score/summary/strengths/keywords/improvements, returns:
   - 4-part score breakdown (`keyword_match`, `experience_alignment`, `impact_metrics`, `formatting_clarity`)
   - Exact `matched_keywords` vs. `missing_keywords`
   - Prioritized `skill_gaps` (`high` / `medium` / `low`, `missing` / `partial`) with honest upskilling actions
   - `sample_rewrites` (`before` → `after` + `why`) using bracketed placeholders like `[X%]` when metrics aren’t present in the resume
4. **Prompt Studio & Versioning (with Few-Shot Toggle):** Switch between all 4 ApnoAI advisor roles (*Tech-Industry Specialist*, *General Career Coach & ATS*, *Fresh Graduate & Internship*, *Career-Changer Guide*), inspect/edit the 4-part system prompt (`ROLE`, `TASK`, `OUTPUT FORMAT`, `RULES`), toggle the embedded few-shot grounding example ON/OFF, and save/load/delete named prompt versions in `localStorage`.
5. **Bilingual Output (`EN` / `हिंदी`):** Switch Gemini’s explanation language between English and Hindi (Devanagari) while keeping exact technical keywords from the job description intact for honest keyword matching.
6. **5-Resume Evaluation Lab:** Built-in interactive tracker for ApnoAI Step 6 (starts honestly at `0/5` — no fabricated tests). Log real runs directly from results, grade score realism, keyword accuracy, and actionability, add iteration notes, and export to **Markdown** or **CSV**.
7. **Export, Print / Save PDF & Dark/Light Theme:** Copy full report as Markdown, download JSON, print cleanly to PDF via `@media print` styles, and toggle Light/Dark mode (`localStorage`).

---

## Project Structure

```text
ai-career-copilot/
├── index.html            # Complete frontend app (exact filename required by Vercel/ApnoAI)
├── api/
│   └── analyze.js        # Vercel Serverless Function — keeps GEMINI_API_KEY server-side
├── vercel.json           # Function timeout + security & no-store API headers
├── package.json          # ESM config & Node test script (no npm install needed to deploy)
├── .env.example          # Placeholder environment variables only
├── .gitignore            # Prevents committing .env, secrets, .vercel, node_modules
├── tests/
│   └── verify-api.mjs    # Automated tests for backend validation, JSON parsing & errors
└── README.md             # Setup, prompt engineering, evaluation & deployment guide
```

---

## Why `process.env` Does Not Work in Plain Static HTML (Security Note)

The ApnoAI screenshot mentions changing `const GEMINI_API_KEY = process.env.GEMINI_API_KEY;` inside `index.html`. **In a plain browser HTML file, `process` does not exist** — browsers cannot read Vercel environment variables, and any key placed in frontend JS can be viewed by anyone using DevTools or inspecting the network request.

**How RoleLens handles this securely:**
- **Production / Public Vercel Deployment (Recommended):** `index.html` sends requests to `/api/analyze`. The serverless function in `api/analyze.js` reads `process.env.GEMINI_API_KEY` on Vercel’s server and passes it to Google Gemini via the `x-goog-api-key` header. The secret key never enters the repository or browser bundle.
- **Local Student Demo Mode (Optional):** If you open `index.html` directly from disk (`file://`) or without a configured backend, the app offers an optional **Session API Key** box. That key lives **strictly in JavaScript memory** (never written to `localStorage`, cookies, or files) and clears on reload, with an explicit warning that browser-sent keys are inspectable in DevTools.
- **Never commit a real API key** to GitHub and never paste your key into public chats.

---

## Prompt Engineering Framework

RoleLens explicitly structures every system prompt with the 4 required sections:
1. **ROLE** — Defines the persona (default: *Tech-Industry Specialist* — senior technical recruiter & ATS specialist; 3 other presets available).
2. **TASK** — Evaluates the resume strictly against the target job description.
3. **OUTPUT FORMAT** — Enforces predictable structured JSON via both instructions and Gemini’s `responseSchema`.
4. **RULES (+ Few-Shot & Guardrails)** — Grounds every claim in input text, forbids inventing experience/skills/metrics, uses `[X%]` placeholders for missing metrics, separates missing vs. partial gaps, and isolates untrusted `<RESUME>` / `<JOB_DESCRIPTION>` content against prompt injection.

### Iterating & Evaluating with 5 Real Resumes (ApnoAI Step 6)
Use the in-app **Eval Lab (0/5)** button after you connect your Gemini API key:
1. Run 5 diverse resumes (e.g., strong match, weak match, fresh graduate, career switcher, and a PDF upload).
2. Click **Log to Eval Lab** on each report and honestly check:
   - Is the ATS score realistic relative to the match?
   - Are every listed `missing_keywords` truly absent from the resume?
   - Are improvements specific and actionable (not generic filler)?
3. If an output is weak, refine the prompt in **Prompt Studio**, save a new version tag (e.g. `v1.3-strict-keywords`), and retest.
4. Export your evaluation table as Markdown or CSV for your ApnoAI submission evidence.

---

## Setup & Deployment Instructions

### 1. Create a Free Gemini API Key
1. Go to [Google AI Studio](https://aistudio.google.com/apikey) and sign in with your Google account.
2. Click **Create API Key** and copy it somewhere private (never commit it).
3. Wait 1–2 minutes after creation before your first test request.

### 2. Run Locally
- **Option A (Quick UI / Demo Key test):** Open `index.html` in Chrome/Edge. Click **API Setup Needed** to enter a temporary key in session memory only, or test UI/PDF upload/sample loading without a key.
- **Option B (Test Server Mode locally):** Copy `.env.example` to `.env.local`, fill in `GEMINI_API_KEY`, and run Vercel CLI (`npx vercel dev`). Do not commit `.env.local`.

### 3. Push to GitHub
1. On GitHub, create a new repository named `ai-career-copilot-yourname` (lowercase letters and hyphens, replacing `yourname` with yours).
2. Upload all project files preserving the folder layout (`index.html`, `api/analyze.js`, `vercel.json`, `package.json`, `.env.example`, `.gitignore`, `README.md`, `tests/verify-api.mjs`).
3. Confirm **no `.env` file or real API key** is included before committing.

### 4. Deploy on Vercel
1. Go to [vercel.com](https://vercel.com), sign in with GitHub, and click **Add New → Project**.
2. Import your `ai-career-copilot-yourname` repository.
3. Keep **Framework Preset: `Other`** (no build command needed).
4. Before or right after deploying, go to **Settings → Environment Variables** and add:
   - `GEMINI_API_KEY` = *(your Google AI Studio key)*
   - `GEMINI_MODEL` = `gemini-3.8-flash` *(optional override)*
5. Click **Deploy** (or **Redeploy** after adding env vars).
6. Wait for deployment to finish, then open your live `https://<project>.vercel.app` URL in an **incognito/private window**.
   - Check the top-right status pill reads **Server API Ready** (green).
   - Run a real resume + JD test (including a text-based PDF upload).

### 5. ApnoAI Submission Notes Template
Update the bracketed parts with your own links/details before submitting:
- **Main Link Box:** `https://your-live-app.vercel.app`
- **Notes (GitHub + Prompt Style + 1-line description):**
  `GitHub: https://github.com/your-username/ai-career-copilot-yourname | Prompt Style: Tech-Industry Specialist (with selectable General, Fresh Grad, and Career-Changer modes + few-shot grounding & versioning) | Built RoleLens, an advanced AI Career Copilot with PDF.js upload, structured skill-gap matrix, grounded bullet rewrites, EN/Hindi output, saved history, 5-resume Eval Lab, and a secure Vercel serverless Gemini proxy.`
- **AI Usage Box (1 line):**
  `Used an AI coding assistant to design the secure Vercel backend, refine the 4-part few-shot prompt, and add PDF.js upload, history, and evaluation tooling.`

---

## Troubleshooting

| Symptom | Likely Cause | Fix |
|---|---|---|
| Status pill shows `API Setup Needed` on Vercel | `GEMINI_API_KEY` not set or app not redeployed | Add `GEMINI_API_KEY` in Vercel Settings → Environment Variables and trigger a **Redeploy**. |
| `401 / 403` authorization error | Copied key has extra spaces, just created, or API disabled | Re-copy key without spaces, wait 2 minutes, check key permissions in Google AI Studio. |
| `404` model unavailable | Configured model name retired or unavailable for your key | Pick another model from the dropdown or update `GEMINI_MODEL` in Vercel. |
| `429` rate limit / quota exceeded | Free-tier requests-per-minute or daily limit hit | Wait ~60 seconds and retry; check quota in Google AI Studio. |
| Malformed / empty JSON error | Output hit token limit or custom prompt broke structure | Reset Prompt Studio to default or shorten the input/custom prompt and retry. |
| Scanned / image-only PDF warning | PDF has embedded page images instead of selectable text | Export a text-based PDF from Google Docs/Word/Overleaf, run OCR, or paste text directly. |
| `PDF.js did not load` | Offline browser or ad-blocker blocked `cdnjs.cloudflare.com` | Allow `cdnjs.cloudflare.com` or paste the resume text directly into the textarea. |

---

## Automated Verification

Run the included Node test suite (no dependencies required, Node 20+):

```bash
npm test
```

This tests input validation, payload limits, model allowlist/fallback, 4-part prompt construction, JSON fence stripping, malformed/empty JSON handling, `ats_score: 0` edge cases, Gemini HTTP error mapping (`400`, `401`, `403`, `404`, `429`, `500`), and the serverless handler (`GET` status, `405` method guard, `503` missing key, and mocked `POST` success/error paths).

