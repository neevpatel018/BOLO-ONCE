# Bolo-Once 0.6.1 — Gujarati interface and visit-day selection

## Worker interface
The worker-facing UI is Gujarati-first: navigation, capture workflow, household directory, visit planner, draft and practice screens, glossary, supervisor demo, buttons, field labels, helper text, alerts and validation messages. The locale layer only changes UI text and accessible labels; it deliberately does not rewrite the spoken transcript or values entered by the worker.

Gujarati read-aloud still depends on a Gujarati voice installed in the browser/operating system. The ASR model performs speech-to-text, not perfect translation.

## Fictional demo profiles
Ten local sample households are available by default:

- રેખાબેન પટેલ — કાવ્યા પટેલ — નમૂના ગામ ૧, સાણંદ
- સેજલબેન શાહ — ઇરા શાહ — નમૂના ગામ ૨, સાણંદ
- રીનાબેન દેસાઈ — આરવ દેસાઈ — નમૂના ગામ ૩, દસ્ક્રોઈ
- જિજ્ઞાબેન જોષી — મિહિર જોષી — નમૂના ગામ ૪, બાવળા
- હેતલબેન ત્રિવેદી — અનાયા ત્રિવેદી — નમૂના ગામ ૫, દસ્ક્રોઈ
- મનીષાબેન પરમાર — ધ્રુવ પરમાર — નમૂના ગામ ૬, સાણંદ
- કિરણબેન રાઠોડ — આરોહી રાઠોડ — નમૂના ગામ ૭, બાવળા
- ભાવનાબેન પટેલ — વિવાન પટેલ — નમૂના ગામ ૮, દસ્ક્રોઈ
- નિશાબેન મકવાણા — કિયારા મકવાણા — નમૂના ગામ ૯, સાણંદ
- પૂજાબેન ચૌધરી — રુદ્ર ચૌધરી — નમૂના ગામ ૧૦, બાવળા

Their dates of birth are generated relative to the installation date for safe workflow demonstrations. These are invented examples, not real beneficiary information. Existing user-created profiles are preserved.

## Explicit visit day
A worker must select the day after birth for the visit: 3, 7, 14, 21, 28 or 42. The field is required before a record can be saved. Choosing a scheduled follow-up from the planner selects the matching day in the visit form automatically. The selected day is included in the visit label so the planner can mark that specific checkpoint complete after confirmation.

The planner is illustrative and must be checked against applicable current local programme instructions. This prototype is not an official government application and does not submit reports to government systems.


## Gujarati interface update 0.6.1

The worker-facing interface, status messages, dynamic workspace views, form headings, all visit measurement fields, danger-sign options, counselling choices and printable report labels are localized in Gujarati. Product names, official abbreviations, measurement units and record identifiers are retained where appropriate. The visit-day field is required and offers days 3, 7, 14, 21, 28 and 42.


## Version 0.6.1 update

The worker-facing visit form now renders its static headings, field labels, danger-sign options, counselling options, visit summary and prototype safeguards directly in Gujarati. The demo directory includes ten clearly fictional household profiles. A new service-worker cache version forces the refreshed interface assets to install.
