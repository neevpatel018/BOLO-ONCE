# Bolo-Once — Gujarati-first ASHA Visit Assistant

Bolo-Once is a **local-first demonstration prototype** that explores a simpler workflow for ASHA newborn home-visit documentation: plan the visit, capture a Gujarati narration, review the transcript and fields, save or resume a draft, and track the next follow-up.

> **Prototype boundary:** This is not an official government application. It does not integrate with Shaishav, JANANI, TeCHO+, ABHA or any government database. It does not diagnose, triage, prescribe treatment, or transmit referrals. Do not use real beneficiary or patient information.

> **Speech accuracy:** Gujarati speech-to-text is not perfect translation. It can mishear accents, names, numbers, units, negation and clinical terms. Always edit the transcript and verify every field against the source notes and approved form. No clinical-grade accuracy claim is made.

## Version 0.6.1 — Gujarati-first worker interface

- Worker-facing labels, prompts, options, status messages, printable reports and navigation are localized into Gujarati. Brand names, standard units and record identifiers remain unchanged.
- Ten fictional Gujarati household profiles are seeded for demonstration.
- The visit form, measurement fields, danger-sign options, counselling choices, review prompts and helper text are displayed in Gujarati.
- The visit day is required and can be selected from the six configured schedule options.
- The Gujarati form labels and visible worker workflow are rendered directly in Gujarati; dynamic workspace text is also localized. The refreshed locale assets are included in a new service-worker cache shell.

## What's included in Version 0.6.1

### Before the visit
- **Today's workboard:** counts of synthetic household profiles, visits due today, overdue follow-ups and saved drafts.
- **Household directory:** create, select and reuse fictional household profiles so demonstration data need not be re-entered each time. A household picker is visible directly in the visit form; caregiver names can include a Gujarati alias for matching a spoken household reference.
- **Household history:** inspect confirmed demo records associated with the selected household and print individual reports.
- **Visit schedule:** illustrative newborn follow-up dates for days 3, 7, 14, 21, 28 and 42, with due-today, overdue, upcoming and completed states. The worker can mark a visit complete or reschedule it. Confirm the current applicable schedule with official local guidance.

### During the visit
- **Gujarati on-device voice capture:** Shruti Gujarati runs in a browser worker with the Cactus/needle WebAssembly engine. The first use downloads the runtime/model; cached assets may work offline later.
- **Guided conversation prompts:** step through short Gujarati prompts and use browser speech output when a Gujarati voice is installed.
- **Editable transcript and field review:** a deterministic Gujarati phrase/number parser suggests common values including spoken ages, temperatures, gram/kilogram weights and a child-present answer. It shows what it interpreted, flags age/form mismatches, and leaves all values subject to worker verification. Unmatched spoken household references require explicit selection before saving.
- **Gujarati glossary:** searchable plain-language terms for common newborn documentation and counselling vocabulary.
- **Practice mode:** loads a fictional narration to rehearse the workflow without a real household.

### After the visit
- **Save and resume drafts:** preserve an unfinished visit locally and restore it later.
- **Worker confirmation:** the original visit workflow requires manual review and explicit confirmation before a visit record can be saved.
- **Offline-oriented storage:** local drafts and workspace collections stay in browser storage and can be synchronized to the local FastAPI container when connectivity returns. Visit records have a local outbox retry path.
- **Printable report:** produce a print-friendly copy of a confirmed synthetic demo record.
- **Demo supervisor review:** attach a review status and note to a confirmed record. This is a mock workflow only; there is no login, identity verification, or role-based access control.

## Start with Docker Compose

Requirements: Docker Desktop / Docker Engine with Docker Compose.

```powershell
cd bolo-once
docker compose up --build --force-recreate
```

Open <http://localhost:8000> in Chrome or Edge. Keep the terminal running while using the app.

There is no `package.json`: the frontend is static HTML/CSS/JavaScript and the backend is Python FastAPI. Do **not** run `npm install` or `npm start`.

Stop with `Ctrl+C`, or from another terminal:

```powershell
docker compose down
```

The Docker named volume `bolo_data` stores local API demo data. To remove it as well:

```powershell
docker compose down -v
```

## Gujarati speech setup

1. Open `http://localhost:8000` in Chrome / Edge.
2. Click **Enable Gujarati voice**.
3. On first use, internet access is required to download the pinned Gujarati model and WebAssembly runtime assets. Wait for **Ready · on device**.
4. Allow microphone access, record a short 5–10 second Gujarati sample, then stop.
5. Edit the transcript. Check names, dates, numbers, negation and units carefully.
6. Review every structured field manually. Danger-sign controls are never selected from speech-recognition output.
7. Confirm before saving.

If the old shell remains visible after rebuilding, use `Ctrl+Shift+R`. If necessary, clear site data for `localhost`; doing so may remove the browser's cached model and require a fresh download.

## Local checks

From the `bolo-once` folder:

```bash
python -m pip install -r requirements.txt
python -m unittest discover -s tests -v
node --check static/extractor.js
node --check static/app.js
node --check static/features.js
node --check static/gujarati-ui.js
node tests/test_extractor.js
node --check static/asr-worker.js
node --check static/service-worker.js
node tests/test_speech_worker_harness.js
node tests/test_gujarati_ui.js
```

A separate real-device microphone test is still required. Automated tests cannot verify the user's microphone, browser runtime, accent-specific accuracy or Gujarati TTS availability.

## API

### Visit records
- `GET /api/health`
- `GET /api/visits?limit=20`
- `POST /api/visits` — worker-confirmed demo record; required fields and manual danger-assessment status are validated.
- `GET /api/visits/{visit_id}`

### Workspace collections
The following local demo collections are available through the same JSON API:
- `GET /api/workspace/households`, `POST /api/workspace/households`, `DELETE /api/workspace/households/{id}`
- `GET /api/workspace/followups`, `POST /api/workspace/followups`, `DELETE /api/workspace/followups/{id}`
- `GET /api/workspace/drafts`, `POST /api/workspace/drafts`, `DELETE /api/workspace/drafts/{id}`
- `GET /api/workspace/reviews`, `POST /api/workspace/reviews`, `DELETE /api/workspace/reviews/{id}`

The workspace API is unauthenticated for a closed hackathon demonstration. **Do not expose it to the public internet or use it for real beneficiary information.** Browser localStorage is not encrypted. There is no production security, audit trail, retention policy, consent workflow or role-based access control.

## Important safety and privacy rules

- Use only the clearly fictional seeded/example households.
- Do not store phone numbers, exact addresses, ABHA IDs, patient identifiers or real health details.
- This is a documentation assistant, not a clinical decision-support tool.
- ASR output and automatic field hints can be wrong. Worker review and explicit confirmation remain mandatory.
- Danger signs are manually entered. A selected observation may create a human-review flag only; follow the current approved local referral pathway and inform qualified staff yourself.
- Supervisor annotations are mock demo metadata, not a real supervisor sign-off.
- The app does not submit an official form or transmit a referral.

## Project structure

```text
app/main.py                  FastAPI + SQLite API
static/index.html             Capture UI and workspace shell
static/styles.css             Responsive visual system and feature styling
static/app.js                 Voice capture, field suggestions, confirmation and visit records
static/extractor.js           Deterministic Gujarati number, unit, age and household phrase hints
static/features.js            Dashboard, households, follow-ups, drafts, glossary and supervisor demo
static/asr-worker.js          Shruti Gujarati WebAssembly speech worker
static/capture-worklet.js     Microphone audio capture
static/service-worker.js      Versioned offline shell
 tests/                       API and speech-worker checks
Dockerfile
docker-compose.yml
```

## External references and dependencies

The selected visit workflow is informed by the Government of India SSBSK Operational Guidelines 2026 and publicly available HBNC materials. The prototype is only a partial demonstration, not a certified reproduction of the full reporting form. See `docs/sources.md` and `THIRD_PARTY_NOTICES.md` for source context, licenses and model limitations.


## Version 0.5.0 — Household selection and narration field hints

- A household dropdown is available directly in the visit capture header.
- Household profiles accept an optional Gujarati caregiver name/alias. If the narration mentions a caregiver name, the app attempts an exact alias match; it does not treat an unmatched spoken name as an identity.
- A deterministic Gujarati number-and-unit parser can suggest common spoken quantities such as “એસી ફોરનહીટ” (80 °F), “દસ કિલો” (10,000 g), and ages such as “પાંચ વર્ષ”.
- Extracted suggestions are shown with source/context hints and remain editable. Manual field edits are not overwritten by subsequent transcript edits.
- Age above the newborn range triggers a visible warning to check the selected household and form. The app does not automatically change the visit type.
- Danger signs remain manual-only.

The parser is intentionally conservative and not a guarantee of perfect Gujarati transcription or medical interpretation. Every suggested value must be verified. Synthetic data only.

For the new household picker and number/unit extraction examples, see `docs/household-and-extraction-guide.md`.
#   B O L O - O N C E  
 