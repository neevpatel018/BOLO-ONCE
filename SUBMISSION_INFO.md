# Round 2 submission fields

- **Build type:** An extension of my Round 1 idea
- **Project name:** Bolo-Once
- **Theme:** Healthcare access
- **State:** Gujarat
- **GitHub repository:** Create a public repository named `bolo-once` and paste its URL after pushing this folder.
- **YouTube demo:** Upload a public or unlisted demo no longer than 3 minutes. Follow `docs/demo-script.md` and paste its URL.
- **Pitch deck:** `Bolo-Once-Pitch-Deck.pdf` (existing 11-page Round 2 deck; update screenshots / feature claims in a future deck revision if the final UI is shown).
- **Live link:** Optional; do not deploy the unauthenticated demo API with real data.

## Before submission

1. Confirm the GitHub repository is public and includes the complete `bolo-once` directory.
2. Confirm `docker compose up --build --force-recreate` starts on port 8000 without secret keys.
3. Run the Python unit tests, JavaScript syntax checks and speech-worker harness described in `README.md`.
4. Perform a real microphone test on the target laptop/browser. Automated tests do not prove real Gujarati recognition accuracy.
5. Record a demo with synthetic household profiles only; show household selection, guided Gujarati capture, editable transcript, draft saving/resume, follow-up planner and confirmed record review.
6. Upload the PDF pitch deck and ensure all public materials state that no official government integration exists.

## Publish the source to GitHub

Create a public empty repository named `bolo-once`. Run these commands from the project folder:

```bash
git init -b main
git add .
git commit -m "Expand Bolo-Once ASHA visit assistant"
git remote add origin https://github.com/<your-github-username>/bolo-once.git
git push -u origin main
```

Replace `<your-github-username>` with your GitHub login. Do not upload `.env` files containing secrets or real beneficiary data.
