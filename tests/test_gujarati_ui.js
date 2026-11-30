'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

global.Node = { TEXT_NODE: 3, ELEMENT_NODE: 1 };
global.document = { documentElement: {}, body: { childNodes: [] } };
global.MutationObserver = class { observe() {} };
global.window = {};

const source = fs.readFileSync(require('node:path').join(__dirname, '..', 'static', 'gujarati-ui.js'), 'utf8');
vm.runInThisContext(source, { filename: 'gujarati-ui.js' });
const t = window.BoloGujaratiUI.translate;

assert.equal(t('VISIT DATE'), 'મુલાકાતની તારીખ');
assert.equal(t('Start a home visit record'), 'ઘર મુલાકાતનો રેકોર્ડ શરૂ કરો');
assert.equal(t('VISIT AT THIS HOUSEHOLD'), 'કયા પરિવારમાં મુલાકાત છે?');
assert.equal(t('WAS THE CHILD AVAILABLE?'), 'મુલાકાત વખતે બાળક હાજર હતું?');
assert.equal(t('EXCLUSIVELY BREASTFED?'), 'માત્ર માતાનું દૂધ આપવામાં આવે છે?');
assert.equal(t('Danger signs reported or observed'), 'જોખમી લક્ષણો જણાવ્યાં અથવા જોવા મળ્યાં');
assert.equal(t('Weight'), 'વજન');

assert.equal(t('TEMPERATURE (°F)'), 'તાપમાન (°F)');
assert.equal(t('WEIGHT (GRAMS)'), 'વજન (ગ્રામ)');
assert.equal(t('Not recorded'), 'નોંધાયેલ નથી');
assert.equal(t('Yes'), 'હા');
assert.equal(t('No'), 'ના');
assert.equal(t('Day 14'), 'દિવસ 14');
assert.equal(t('Newborn home visit · Day 14'), 'નવજાત શિશુની ઘર મુલાકાત · દિવસ 14');
assert.equal(t('Bolo-Once home'), 'બોલો-વન્સનું મુખ્ય પાનું');
assert.equal(t('3 profiles'), '3 પરિવારની માહિતી');
assert.equal(t('Editable Gujarati voice transcript'), 'ગુજરાતી અવાજનું લખાણ અહીં સુધારો');
assert.equal(t('2 suggestions · please verify'), '2 સૂચનો · કૃપા કરીને ચકાસો');
assert.equal(t('12 terms'), '12 શબ્દો');
assert.equal(t('🔊 Listen (if Gujarati voice available)'), '🔊 સાંભળો (ગુજરાતી અવાજ ઉપલબ્ધ હોય તો)');
assert.equal(t('Complete and confirm a home-visit draft to see it here.'), 'ઘર મુલાકાતનો મુસદ્દો પૂર્ણ કરીને ખાતરી આપશો પછી અહીં દેખાશે.');
const transcript = 'રેખાબેનના ત્યાં પાંચ વર્ષનું બાળક છે અને તેનું તાપમાન એંસી ફેરનહીટ છે.';
assert.equal(t(transcript), transcript, 'user-provided Gujarati transcript must never be rewritten');
assert.equal(t('BO-DEMO-2048'), 'BO-DEMO-2048', 'synthetic profile identifier must remain intact');
console.log('Gujarati UI translation tests passed.');
