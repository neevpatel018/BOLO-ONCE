const assert = require('node:assert/strict');
global.window = global;
require('../static/extractor.js');
const parser = global.BoloNarrationExtractor;

const rekha = parser.extract('રેખાબેનના ત્યાં પાંચ વર્ષનું બાળક છે તેનું તાપમાન એસી ફોરનહીટ જેટલું છે તેનું વજન દસ કિલો જેટલું છે');
assert.equal(rekha.householdMention, 'રેખાબેન');
assert.equal(rekha.suggestions.child_age_reported, '5 years');
assert.equal(rekha.suggestions.child_available, 'yes');
assert.equal(rekha.suggestions.temperature_f, 80);
assert.equal(rekha.suggestions.weight_g, 10000);
assert.ok(rekha.warnings.some((warning) => warning.includes('configured for newborn visits')));

const numeric = parser.extract('આજે બાળક હાજર હતું. વજન ૨૭૦૦ ગ્રામ નોંધ્યું. તાપમાન 98.6 Fahrenheit હતું.');
assert.equal(numeric.suggestions.child_available, 'yes');
assert.equal(numeric.suggestions.weight_g, 2700);
assert.equal(numeric.suggestions.temperature_f, 98.6);

const negative = parser.extract('બાળક હાજર નથી.');
assert.equal(negative.suggestions.child_available, 'no');

const noClinicalInference = parser.extract('બાળકને શ્વાસ લેવામાં તકલીફ નથી.');
assert.equal(noClinicalInference.suggestions.danger_signs, undefined);

console.log('Gujarati narration extractor tests passed (4 cases).');
