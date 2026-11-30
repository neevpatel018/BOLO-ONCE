# Third-party notices

## Shruti Gujarati

- Project: <https://github.com/udgamlabs/shruti>
- Model: <https://huggingface.co/udgamlabs/shruti-gujarati>
- Model documentation: <https://github.com/udgamlabs/shruti>
- License stated by upstream: Apache License 2.0.
- Model file: `shruti-gujarati.cact` (29,742,045 bytes).
- Expected SHA-256: `23fd52c8edb36b24383c70b82d6dd21bfa7b070ca1606b15510e75bbf3822e1f`.
- Runtime JavaScript and WebAssembly are fetched from upstream repository commit `68a8d77e88e58ed1201cc20a9c4adc5d9750723f` and cached by the browser where permitted.
- The model returns speech-to-text output in Gujarati / Gujarati-English code-mixed form. It does not translate the transcript into another language.
- Published upstream notes describe limits such as missing punctuation and number words rather than normalized numerals; the project does not claim perfect transcription or clinical-grade recognition.

## Cactus / needle browser runtime

The WebAssembly speech runtime is from the Shruti browser example and is attributed by the upstream project to Apache-2.0 licensed components. Bolo-Once follows the upstream browser memory-copy pattern: float audio is passed as its underlying bytes through the module's exposed `HEAPU8` view. See <https://github.com/udgamlabs/shruti>.

## Fonts and icons

The interface uses system fallbacks and Google Fonts (`DM Sans`, `Manrope`, `Noto Sans Gujarati`) when network access is available. It has system-font fallbacks. No paid UI framework or icon package is bundled.

## No third-party patient data

All beneficiary and visit information included in the demonstration is fictional. No external patient dataset is bundled.
