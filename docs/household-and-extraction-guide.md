# Household selection and narration extraction (v0.4.0)

1. Select the correct caregiver/child using **Visit at this household** before recording.
2. To add a training profile, select **Add household** and enter its synthetic caregiver/child details. Add the caregiver name in Gujarati in the optional alias field (for example `રેખાબેન`) so it can be matched to a spoken reference.
3. Record or paste a Gujarati narration. The parser can suggest a limited set of values from numeric digits and common Gujarati number words. It does not use a cloud LLM.
4. Review the extracted summary, selected household, age, units and every editable field. If a spoken name has no exact alias match, select or create the right profile manually.
5. A five-year-old is outside the newborn-specific workflow. The warning is deliberate: verify the correct form before saving.

The parser is a convenience layer only. Speech recognition may mishear words, numbers and negation. It never selects danger signs. Do not use real beneficiary information in this demo.
