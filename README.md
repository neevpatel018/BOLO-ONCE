Bolo-Once — Gujarati-First ASHA Visit Assistant
Bolo-Once is a local-first demonstration prototype designed to explore a simpler way for ASHA workers to document newborn home visits. It brings household selection, visit planning, Gujarati voice capture, editable field suggestions, draft saving, and follow-up tracking into one workspace.
Prototype only: Bolo-Once is not an official government application and is not affiliated with or integrated with Shaishav, JANANI, TeCHO+, ABHA, or any government database. It does not diagnose, triage, recommend treatment, or transmit referrals. Use fictional demonstration data only.

Speech recognition is not perfect: Gujarati speech-to-text can mishear accents, names, numbers, units, negation, and clinical terms. It is speech-to-text, not guaranteed translation or clinical interpretation. Always review the transcript and every suggested field against the worker's observation and the applicable approved form before saving.

Project at a glance
	
Project	Bolo-Once
Release represented here	0.6.1 — Gujarati-first worker interface
Primary users	ASHA workers and demo reviewers
Initial workflow	Newborn home-visit documentation
Interface language	Gujarati-first
Deployment	Local Docker Compose prototype
Backend	Python, FastAPI, SQLite
Frontend	HTML, CSS, JavaScript
Speech recognition	Shruti Gujarati running locally in the browser with WebAssembly
License	MIT for this project; see third-party notices for component/model terms


Why Bolo-Once?
A home visit involves more than speaking with a family. The worker may need to identify the household, remember which follow-up is due, record observations and measurements, complete structured fields, and ensure the record is reviewed. Bolo-Once explores whether a Gujarati-first voice-led workflow can make the documentation part easier while keeping the worker responsible for checking and confirming the record.

The exact time saved and fit with local ASHA workflows have not yet been established. These need to be validated with ASHA workers and supervisors before any real-world pilot.
What is included
Before the visit
- Today's workboard — overview of demo households, visits due, overdue follow-ups, and saved drafts.
- Household directory — create, select, and reuse household profiles.
- Demo profiles — ten fictional Gujarati household/child profiles for practice and demonstrations.
- Household history — view confirmed demo records linked to the selected household and print an individual report.
- Visit-day selection — choose the visit day from the configured schedule: Day 3, 7, 14, 21, 28, or 42.
- Follow-up planner — view illustrative due, overdue, upcoming, and completed follow-ups; mark or reschedule demo visits.
During the visit
- Gujarati voice capture — record a narration and run on-device speech-to-text in a browser worker.
- Guided prompts — move through short prompts to help structure the narration.
- Editable transcript — inspect and correct what the speech model heard.
- Field suggestions — a deterministic Gujarati phrase/number parser can suggest selected values such as age, temperature, weight, child availability, and a matching caregiver alias.
- Household matching — spoken caregiver references may be matched against a saved alias. An unmatched name must be resolved by the worker; the app should not silently assign a visit to a different household.
- Gujarati glossary — search plain-language terms used in newborn documentation and counselling.
- Practice mode — rehearse with fictional sample narration without entering real household information.
After the visit
- Structured review — inspect and manually correct suggested fields before saving.
- Save and resume drafts — keep an unfinished demo visit and return to it later.
- Worker confirmation — a visit record requires explicit worker confirmation before it is saved.
- Offline-oriented workflow — browser drafts and workspace data are stored locally; queued visit records can retry synchronization with the local FastAPI service when it is reachable.
- Printable report — create a print-friendly copy of a confirmed demo record.
- Supervisor review demo — attach mock review status and notes to a record. This is not a real authenticated supervisor approval.
How the voice workflow works
1. Select the household in the visit form.
2. Select the visit date and the applicable visit day.
3. Enable Gujarati voice. On first use, the browser downloads the speech model and WebAssembly runtime assets.
4. Allow microphone access and record a short Gujarati narration.
5. Stop recording and inspect the transcript.
6. Correct names, ages, measurements, negations, and other words that may have been misheard.
7. Review each suggested structured field. Confirm the household and visit day.
8. Manually assess danger-sign fields according to the approved form; these are not automatically selected from speech.
9. Confirm and save the record.
Example narration for practice only
આજે બાળક હાજર હતું. માતાએ જણાવ્યું કે બાળકને માતાનું દૂધ પીવડાવે છે.
બાળકનું વજન ૨૭૦૦ ગ્રામ નોંધ્યું. હાથ ધોવા અને સ્તનપાન અંગે સમજાવ્યું.
This example is fictional. A model-generated transcript or field suggestion is never proof that the information is correct.
Quick start with Docker Compose
Requirements
- Windows, macOS, or Linux
- Docker Desktop or Docker Engine
- Docker Compose (included with current Docker Desktop)
- Chrome or Edge recommended for browser microphone and WebAssembly support
- Internet connection for the first Gujarati speech-model/runtime download
Run locally
Clone the repository and enter the project directory:
git clone https://github.com/neevpatel018/BOLO-ONCE.git
cd BOLO-ONCE
Build and start the app:
docker compose up --build
Open the application:

http://localhost:8000

Keep the terminal running while using the app. The frontend is static HTML/CSS/JavaScript served by FastAPI; there is no package.json. Do not run npm install or npm start for this project.
Stop the app
Press Ctrl+C in the terminal, then run:
docker compose down
Docker Compose stores local API demo records in the named volume bolo_data. To remove that volume and its contents as well:
docker compose down -v
Removing the volume permanently deletes the local demo-server records stored in it.

Gujarati speech setup and troubleshooting
1. Open http://localhost:8000 in Chrome or Edge.
2. Choose Enable Gujarati voice.
3. On first use, allow the browser to download the Gujarati model and WebAssembly runtime. Wait until the application reports that the voice engine is ready.
4. Allow microphone access when prompted by the browser.
5. Record a short 5–10 second Gujarati sample and stop the recording.
6. Review and edit the transcript and every suggested field before saving.
The model is cached by the browser where storage is available. Later use may work offline after the required assets have been cached. Browser storage can be cleared by the user or browser, in which case the model may need to be downloaded again.

If a previous interface version remains visible after an update:
- Rebuild the container with docker compose up --build --force-recreate.
- Hard-refresh the page with Ctrl+Shift+R.
- If needed, clear site data for localhost. This may also clear the cached speech model and require another download.
A successful Docker build does not prove microphone access or recognition quality on a particular computer. Test the microphone and Gujarati recognition on the target device before recording a demo.
Configuration
The app starts without API keys or a .env file. .env.example documents the optional database path used by the container.
Variable	Purpose	Default in Docker Compose
BOLO_DB_PATH	SQLite database file for local API demo records	/app/data/bolo_once.sqlite3


Do not put credentials, personal data, real beneficiary information, or production secrets in .env.example or the public repository.
API overview
The local FastAPI service exposes the following routes:
Health and visit records
Method	Route	Purpose
GET	/api/health	App health and prototype version
GET	/api/visits?limit=20	List recent demo visit records
POST	/api/visits	Save a worker-confirmed demo visit
GET	/api/visits/{visit_id}	Retrieve one saved visit


Workspace collections
Method	Route	Purpose
GET	/api/workspace/households	List household demo profiles
POST	/api/workspace/households	Create/update a household profile
DELETE	/api/workspace/households/{id}	Delete a household profile
GET	/api/workspace/followups	List demo follow-ups
POST	/api/workspace/followups	Create/update a follow-up
DELETE	/api/workspace/followups/{id}	Delete a follow-up
GET	/api/workspace/drafts	List saved drafts
POST	/api/workspace/drafts	Create/update a draft
DELETE	/api/workspace/drafts/{id}	Delete a draft
GET	/api/workspace/reviews	List mock supervisor reviews
POST	/api/workspace/reviews	Create/update a mock review
DELETE	/api/workspace/reviews/{id}	Delete a mock review


The workspace API is unauthenticated and intended only for a closed local demonstration. Do not expose it directly to the public internet or use it for real beneficiary records.
Development and tests
Backend
Python 3.12 is used in the Docker image. To run the backend tests locally:
python -m pip install -r requirements.txt
python -m unittest discover -s tests -v
Frontend and speech-worker checks
The frontend uses plain JavaScript and does not require a Node build step. If Node.js is installed, run:
node --check static/extractor.js
node --check static/app.js
node --check static/features.js
node --check static/gujarati-ui.js
node --check static/asr-worker.js
node --check static/service-worker.js
node tests/test_extractor.js
node tests/test_speech_worker_harness.js
node tests/test_gujarati_ui.js
Automated tests and mocks do not replace end-to-end testing with the actual browser, WebAssembly runtime, physical microphone, Gujarati speakers, or target devices.
Project structure
BOLO-ONCE/
├── app/
│   └── main.py                  FastAPI API and SQLite persistence
├── static/
│   ├── index.html               Main visit workspace and UI shell
│   ├── styles.css               Responsive UI styles
│   ├── app.js                   Voice capture, visit fields and confirmation
│   ├── extractor.js              Gujarati phrase/number/unit suggestions
│   ├── features.js               Dashboard, households, follow-ups and drafts
│   ├── gujarati-ui.js            Gujarati worker-facing interface strings
│   ├── asr-worker.js             Shruti Gujarati speech worker
│   ├── capture-worklet.js        Browser microphone audio capture
│   └── service-worker.js         Versioned offline asset cache
├── tests/                        Backend, extraction, UI and worker tests
├── docs/                          Guides, sources and demo script
├── Dockerfile
├── docker-compose.yml
├── requirements.txt
├── .env.example
├── THIRD_PARTY_NOTICES.md
└── README.md
Privacy, safety, and prototype limitations
- Synthetic data only: use the fictional seeded profiles. Do not enter real patient or beneficiary names, phone numbers, exact addresses, ABHA IDs, or health records.
- No production security: the demo workspace API has no authentication, role-based access control, audit trail, production retention policy, or consent workflow. Browser localStorage is not encrypted.
- No official integration: this project does not connect to Shaishav, JANANI, TeCHO+, ABHA, or other government platforms.
- No diagnosis or triage: Bolo-Once is a documentation prototype, not a clinical decision-support system.
- Manual danger-sign review: danger signs are manually selected by the worker. Speech recognition must never silently select a danger-sign option or make a referral decision.
- Human confirmation: every transcript and extracted field must be reviewed and confirmed by the worker before the record is saved.
- Schedule validation: the Day 3, 7, 14, 21, 28, and 42 planner is illustrative. Verify the current schedule and form requirements against applicable official local guidance.
- Not a certified form: the prototype demonstrates a selected subset of newborn home-visit documentation fields and is not a certified reproduction of a government reporting form.
References and acknowledgements
- Shruti Gujarati by Udgam Labs — https://github.com/udgamlabs/shruti · Model: https://huggingface.co/udgamlabs/shruti-gujarati. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for license and attribution information.
- Government of India / National Health Mission, SSBSK Operational Guidelines (6 August 2026) — workflow reference only. Official PDF: https://www.nhm.gov.in/New-Update-2025-26/Guidelines/SSBSK/SSBSK_Operational%20Guidline_Final_06-08-2026.pdf.
- Additional source notes and limitations are documented in [sources.md](docs/sources.md).
License
This project's original code is provided under the MIT License. See LICENSE. Third-party components and model assets remain subject to their respective licenses and notices.
Bolo-Once — Speak once. Review carefully. Record responsibly.