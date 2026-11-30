# Sources and evidence notes

## 1. Official workflow reference

**Government of India, Ministry of Health and Family Welfare / National Health Mission.** *Samagra Shishu Bal Swasthya Karyakram (SSBSK) Operational Guidelines*, dated 6 August 2026.

Official PDF: https://www.nhm.gov.in/New-Update-2025-26/Guidelines/SSBSK/SSBSK_Operational%20Guidline_Final_06-08-2026.pdf

Relevant sections:

- Annexure 3, “Shaishav App Reporting Format”, Section 1: “For ASHA during home visits”, General Form (Form 1), including provider and child details.
- Form 3: newborn reporting format for ages 0–2 months, including visit-specific temperature, danger signs, newborn wellbeing/weight, exclusive breastfeeding and feeding adequacy fields.
- The official guideline identifies danger signs and says that any “yes” triggers the referral workflow to an appropriate facility / qualified staff. Bolo-Once only mirrors a subset as an informational review flag; it does not perform the referral.

## 2. Addressable user population

**Rajya Sabha, Unstarred Question No. 1247, “Personnel under NHM and NUHM”, answered 10 February 2026.** Annexure-I reports 44,850 ASHAs in position in Gujarat as of March 2025; the national total was 1,035,930 as of March 2025.

Official parliamentary PDF: https://sansad.in/getFile/annex/270/AU1247_DHfPgL.pdf?source=pqars

Interpretation: 44,850 is the wider Gujarat ASHA workforce, not a measured count of ASHAs who conduct the selected newborn visit workflow, have compatible phones, or would adopt Bolo-Once. It is a ceiling/context figure, not a serviceable obtainable market estimate.

## 3. Speech recognition dependency

**Udgam Labs, Shruti Gujarati model card**, released 4 November 2026.

Model page: https://udgamlabs.com/models/shruti/gujarati

GitHub: https://github.com/udgamlabs/shruti

Hugging Face: https://huggingface.co/udgamlabs/shruti-gujarati

The model card describes a roughly 29.7 MB on-device Gujarati-English speech-to-text model. Its reported benchmark values are developer-published and should not be presented as independent evaluation. The upstream documentation notes limitations such as no punctuation, numbers output as words, and Gujarati noise/live-microphone performance not yet tested. Bolo-Once consequently requires review and correction of every field.

## 4. Market and problem framing

Bolo-Once's problem framing is based on the ASHA home-visit documentation workflow defined by SSBSK 2026 and broader research reporting ASHA documentation burdens. This prototype does not claim that every ASHA worker duplicates every form across multiple apps, nor that all states use identical workflows. The exact overlap between paper records and digital reporting must be validated with local ASHA workers and supervisors before a pilot.

## 5. What remains unverified

- Actual time taken by a Gujarati-speaking ASHA worker to complete the selected newborn record today.
- Whether a spoken narration is materially faster than the current Shaishav workflow on the specific devices used in the pilot location.
- Gujarati ASR accuracy across dialects, background noise, low-cost phones, code-switching and clinical vocabulary.
- Whether an authorised interface can be obtained for integration with Shaishav / JANANI.
- Whether health authorities will permit a third-party documentation layer and what data-security controls they require.

No interviews, adoption rates, time savings or deployment outcomes are claimed by this prototype.
