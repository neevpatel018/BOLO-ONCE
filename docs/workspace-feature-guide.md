# Bolo-Once 0.4.0 — Workspace feature guide

All examples are fictional. The browser and API store demonstration data; do not enter real beneficiary details.

## 1. Today's dashboard

Open **Today's dashboard** to see the number of demo household profiles, visits due today, overdue follow-ups and saved drafts. Use the quick actions to open the directory, draft list, glossary or mock supervisor review.

## 2. Household directory and history

Open **Households** and add a synthetic profile with a caregiver name, child name, date of birth, village and block. The app creates an illustrative set of follow-up dates for days 3, 7, 14, 21, 28 and 42 after the recorded date of birth. Select **Use profile** before starting a visit. **Schedule** filters the planner; **History** lists confirmed demo visit records for that profile.

Avoid phone numbers, exact addresses, ABHA IDs or real clinical notes. Browser localStorage is not encrypted.

## 3. Visit schedule

Open **Visit schedule**. Filter by status and household. **Start** selects the household and a matching visit-day label in the capture form. **Mark done** changes only the planner status after an explicit confirmation. **Move date** changes the local due date. A confirmed worker visit record also marks a matching day-based follow-up as completed. Export the schedule as CSV for a training review.

The day sequence is illustrative. Confirm the applicable official schedule and local implementation instructions before any real-world use.

## 4. Guided Gujarati capture

Open the capture workspace, load the Gujarati speech model, select the household and visit type, then record a narration. The guided prompt panel is under **Drafts & practice**. Use a prompt, return to the capture workspace and record the answer. Speech-to-text can be wrong; correct the transcript and verify every field. It is not perfect translation.

## 5. Save and resume a draft

Use **Save draft** beside the visit confirmation control or **Save current draft** in Drafts & practice. Resume a saved draft to restore the transcript and fields. A draft is not a confirmed visit record and is not submitted to any health system.

## 6. Practice mode

Click **Load fictional practice example**. The sample transcript is synthetic and is inserted for demonstration only; it is not a substitute for showing a live microphone interaction in a hackathon video.

## 7. Gujarati glossary

Search the glossary by Gujarati or English terms. It provides brief language support only and is not a clinical protocol.

## 8. Print and supervisor review

Saved records include a print report action. The printout is clearly labelled a synthetic demo report, not an official form. **Supervisor review** lets a demo reviewer attach a local status and note. There is no login, user identity verification or role-based security. These annotations are not official clinical sign-offs.

## 9. Offline behavior

Browser localStorage keeps local workspace items. When the browser comes online, the feature module retries syncing local households, follow-ups, drafts and review notes to the local FastAPI API. Confirmed visit records use a separate local outbox. These are local prototype behaviors; they are not official offline submission or government-system synchronization.


For direct household selection, Gujarati caregiver aliases, spoken number/unit suggestions and newborn age warnings, see `household-and-extraction-guide.md`.
