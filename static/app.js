"use strict";

const $ = (id) => document.getElementById(id);
const STORAGE_RECORDS = "bolo-once-local-records-v1";
const STORAGE_OUTBOX = "bolo-once-outbox-v1";
const DEMO_BENEFICIARY = {
  id: "BO-DEMO-2048",
  childName: "કાવ્યા પટેલ",
  motherName: "રેખાબેન પટેલ",
  village: "નમૂના ગામ ૧",
  block: "સાણંદ",
  age: "14 દિવસ",
};

let asrWorker = null;
let asrReady = false;
let microphoneSession = null;
let recordingStartedAt = 0;
let recordingTimer = null;
let waitingTranscription = false;
let transcriptionRequestId = 0;
let lastSavedId = null;
let followupPromptText = "";
let unresolvedHouseholdMention = null;
let lastExtractionResult = null;

function safeParse(raw, fallback = []) {
  try { return JSON.parse(raw || "null") || fallback; }
  catch (_error) { return fallback; }
}
function storageGet(key, fallback = "[]") {
  try { return localStorage.getItem(key) || fallback; } catch (_error) { return fallback; }
}
function storageSet(key, value) {
  try { localStorage.setItem(key, value); return true; } catch (_error) { showToast("Browser storage is unavailable. This demo cannot save a local draft."); return false; }
}
function readLocalRecords() { return safeParse(storageGet(STORAGE_RECORDS), []); }
function writeLocalRecords(records) { return storageSet(STORAGE_RECORDS, JSON.stringify(records)); }
function readOutbox() { return safeParse(storageGet(STORAGE_OUTBOX), []); }
function writeOutbox(records) { return storageSet(STORAGE_OUTBOX, JSON.stringify(records)); }
function showToast(message) {
  const toast = $("toast");
  toast.textContent = message;
  toast.classList.add("show");
  window.clearTimeout(showToast.timer);
  showToast.timer = window.setTimeout(() => toast.classList.remove("show"), 2600);
}
window.showBoloToast = showToast;
function localDateString() {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[character]));
}

// ---------------------------- Navigation -----------------------------------
function switchView(name) {
  document.querySelectorAll(".view").forEach((view) => view.classList.remove("active"));
  document.querySelectorAll(".nav-item").forEach((item) => item.classList.remove("active"));
  $(`view-${name}`).classList.add("active");
  const nav = document.querySelector(`.nav-item[data-view="${name}"]`);
  if (nav) nav.classList.add("active");
  const labels = { capture: "Visit workspace", records: "Saved records", about: "About the pilot" };
  $("breadcrumb-current").textContent = labels[name] || "Workspace";
  if (name === "records") refreshRecords();
}
document.querySelectorAll(".nav-item").forEach((item) => {
  item.addEventListener("click", () => switchView(item.dataset.view));
});
$("new-record-from-list").addEventListener("click", () => switchView("capture"));
$("show-sources").addEventListener("click", () => switchView("about"));
$("dismiss-demo").addEventListener("click", () => { $("demo-notice").hidden = true; });
$("change-beneficiary").addEventListener("click", () => { if (window.BoloFeatures) window.BoloFeatures.openHouseholds(); else showToast("Household directory is loading."); });

// -------------------------- Connection status -------------------------------
function updateConnectionStatus() {
  const pill = $("connection-pill");
  if (navigator.onLine) {
    pill.classList.remove("offline");
    pill.querySelector("span").textContent = "Online · local model";
  } else {
    pill.classList.add("offline");
    pill.querySelector("span").textContent = "Offline mode";
  }
}
window.addEventListener("online", () => { updateConnectionStatus(); syncOutbox(); });
window.addEventListener("offline", updateConnectionStatus);

// --------------------------- Local speech ASR -------------------------------
function setEngineStatus(text, state = "") {
  const status = $("engine-status");
  status.className = `engine-status ${state}`;
  status.innerHTML = `<i></i> ${escapeHtml(text)}`;
}
function showSpeechError(message, stack = "") {
  const cleanMessage = String(message || "The speech engine could not start.");
  setEngineStatus("Voice engine error", "error");
  $("voice-title").textContent = "Voice engine needs attention";
  $("voice-description").textContent = cleanMessage;
  $("speech-debug").hidden = false;
  $("speech-debug-message").textContent = [cleanMessage, stack].filter(Boolean).join("\n\n");
  $("load-model").hidden = asrReady;
  $("load-model").disabled = false;
  $("record-button").disabled = !asrReady;
  if (!asrReady) $("record-label").textContent = "Start recording";
  showToast(cleanMessage);
}

function startAsrWorker() {
  if (asrWorker) return;
  asrWorker = new Worker("/static/asr-worker.js?v=20261130-gujarati-v061");
  asrWorker.onmessage = handleAsrMessage;
  asrWorker.onerror = (event) => {
    const detail = [event.message || "Worker script error", event.filename || "", event.lineno ? `Line ${event.lineno}` : ""].filter(Boolean).join(" · ");
    asrWorker = null;
    asrReady = false;
    $("download-progress").hidden = true;
    showSpeechError(detail, "The browser stopped the speech worker before it could report a normal error.");
  };
  asrWorker.onmessageerror = () => {
    asrReady = false;
    showSpeechError("The browser could not read a message from the speech worker. Reload the page and retry.");
  };
}

function loadGujaratiModel() {
  if (asrReady) return;
  if (typeof Worker === "undefined" || typeof WebAssembly === "undefined") {
    showSpeechError("This browser does not support the local speech engine. Please use a recent version of Chrome or Edge.");
    return;
  }
  startAsrWorker();
  $("load-model").disabled = true;
  $("download-progress").hidden = false;
  $("progress-fill").style.width = "0%";
  $("progress-label").textContent = "Loading local speech engine and Gujarati model…";
  $("speech-debug").hidden = true;
  setEngineStatus("Preparing on device");
  $("voice-title").textContent = "Preparing Gujarati voice";
  $("voice-description").textContent = "Checking the speech runtime and the cached model on this device.";
  asrWorker.postMessage({ type: "load" });
}
$("load-model").addEventListener("click", loadGujaratiModel);

function handleAsrMessage(event) {
  const message = event.data || {};
  if (message.type === "asset-progress") {
    const percent = message.total > 0 ? Math.min(100, Math.round(message.loaded / message.total * 100)) : 0;
    $("progress-fill").style.width = `${percent}%`;
    const stageLabels = { "engine-js": "Preparing speech runtime", "engine-wasm": "Preparing WebAssembly engine", model: "Gujarati model" };
    const mb = (message.loaded / 1e6).toFixed(1);
    const total = message.total ? (message.total / 1e6).toFixed(1) : "?";
    $("progress-label").textContent = `${stageLabels[message.stage] || "Preparing"} · ${mb} / ${total} MB${message.cached ? " · cached" : ""}`;
    return;
  }
  if (message.type === "status") {
    $("progress-label").textContent = message.message;
    return;
  }
  if (message.type === "engine-log") {
    return;
  }
  if (message.type === "ready") {
    asrReady = true;
    $("download-progress").hidden = true;
    $("load-model").hidden = true;
    $("record-button").disabled = false;
    $("record-label").textContent = "Start recording";
    $("voice-title").textContent = "Gujarati voice is ready";
    $("voice-description").textContent = "You can record in Gujarati with common English words. Audio is processed on this device.";
    $("speech-debug").hidden = true;
    setEngineStatus("Ready · on device", "ready");
    showToast("Gujarati speech model is ready. Record a short test narration.");
    return;
  }
  if (message.type === "transcript") {
    waitingTranscription = false;
    if (!String(message.text || "").trim()) {
      $("record-button").disabled = false;
      $("record-label").textContent = "Record again";
      $("voice-title").textContent = "No clear speech detected";
      $("voice-description").textContent = "Move closer to the microphone, reduce background noise and try again.";
      setEngineStatus("Ready · on device", "ready");
      showToast("No speech was recognised in that clip. Please try again.");
      return;
    }
    const previousTranscript = $("transcript").value.trim();
    $("transcript").value = previousTranscript
      ? `${previousTranscript}\n\nવધારાની માહિતી: ${message.text}`
      : message.text;
    $("transcript-section").hidden = false;
    const languageLabel = message.language ? ` · ${message.language}` : "";
    $("transcript-state").textContent = `On-device transcript · ${(message.elapsedMs / 1000).toFixed(1)} s${languageLabel}`;
    $("field-extraction").hidden = false;
    applyTranscriptSuggestions(message.text);
    $("voice-title").textContent = "Narration captured";
    $("voice-description").textContent = "Read the transcript carefully, edit any errors, then review each suggested field.";
    $("sound-orb").classList.remove("recording");
    $("record-button").disabled = false;
    $("record-label").textContent = "Record another clip";
    setEngineStatus("Ready · on device", "ready");
    showToast("Transcript ready. Please review every word and field.");
    return;
  }
  if (message.type === "error") {
    waitingTranscription = false;
    $("download-progress").hidden = true;
    if (message.stage === "load") asrReady = false;
    showSpeechError(message.message || "Speech processing failed.", message.stack || "");
  }
}

function mergeChunks(chunks) {
  const length = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
  const merged = new Float32Array(length);
  let offset = 0;
  for (const chunk of chunks) { merged.set(chunk, offset); offset += chunk.length; }
  return merged;
}
function makePcmWav(samples, sampleRate) {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  const writeText = (offset, value) => {
    for (let index = 0; index < value.length; index += 1) view.setUint8(offset + index, value.charCodeAt(index));
  };
  writeText(0, "RIFF");
  view.setUint32(4, 36 + samples.length * 2, true);
  writeText(8, "WAVE");
  writeText(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeText(36, "data");
  view.setUint32(40, samples.length * 2, true);
  for (let index = 0; index < samples.length; index += 1) {
    const sample = Math.max(-1, Math.min(1, Number(samples[index]) || 0));
    view.setInt16(44 + index * 2, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
  }
  return buffer;
}

async function resampleMono(input, sourceRate, targetRate) {
  if (sourceRate === targetRate) return input;
  if (!input || !input.length) throw new Error("No microphone audio was captured. Check the microphone and try again.");
  const Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  if (!Offline) throw new Error("This browser cannot resample microphone audio. Please use current Chrome or Edge.");
  // Let the browser's audio decoder perform the sample-rate conversion instead of
  // reducing 44.1/48 kHz audio with a low-quality hand-written downsampler.
  const decoder = new Offline(1, 1, targetRate);
  const decoded = await decoder.decodeAudioData(makePcmWav(input, sourceRate));
  return decoded.getChannelData(0).slice();
}
async function beginMicrophone() {
  if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
    throw new Error("Microphone access requires HTTPS or http://localhost in a supported browser.");
  }
  const context = new AudioContext();
  const resumePromise = context.resume();
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    });
    await resumePromise;
    await context.audioWorklet.addModule("/static/capture-worklet.js");
  } catch (error) {
    if (stream) stream.getTracks().forEach((track) => track.stop());
    await context.close();
    throw error;
  }
  const source = context.createMediaStreamSource(stream);
  const capture = new AudioWorkletNode(context, "bolo-capture");
  const mute = context.createGain();
  mute.gain.value = 0;
  const chunks = [];
  capture.port.onmessage = (event) => chunks.push(event.data);
  source.connect(capture);
  capture.connect(mute);
  mute.connect(context.destination);
  microphoneSession = {
    context, stream, source, capture, chunks,
    async stop() {
      capture.port.postMessage("stop");
      await new Promise((resolve) => window.setTimeout(resolve, 80));
      source.disconnect();
      capture.disconnect();
      stream.getTracks().forEach((track) => track.stop());
      const sampleRate = context.sampleRate;
      await context.close();
      return resampleMono(mergeChunks(chunks), sampleRate, 16000);
    },
  };
}

$("record-button").addEventListener("click", async () => {
  if (!asrReady || waitingTranscription) return;
  if (microphoneSession) {
    await stopAndTranscribe();
  } else {
    await startRecording();
  }
});
async function startRecording() {
  try {
    $("record-button").disabled = true;
    await beginMicrophone();
    recordingStartedAt = Date.now();
    $("record-button").disabled = false;
    $("record-button").classList.add("is-recording");
    $("record-label").textContent = "Stop and transcribe";
    $("voice-title").textContent = "Listening to your visit narration";
    $("voice-description").textContent = "Speak clearly near the device. Stop when your narration is complete.";
    $("sound-orb").classList.add("recording");
    recordingTimer = window.setInterval(() => {
      const seconds = Math.floor((Date.now() - recordingStartedAt) / 1000);
      $("voice-description").textContent = `Recording · ${seconds}s · Keep this clip under 90 seconds.`;
      if (seconds >= 90) stopAndTranscribe();
    }, 500);
  } catch (error) {
    $("record-button").disabled = false;
    showToast(error.message || "Could not open the microphone.");
  }
}
async function stopAndTranscribe() {
  if (!microphoneSession) return;
  const session = microphoneSession;
  microphoneSession = null;
  window.clearInterval(recordingTimer);
  $("record-button").disabled = true;
  $("record-button").classList.remove("is-recording");
  $("record-label").textContent = "Transcribing…";
  $("voice-title").textContent = "Transcribing on this device";
  $("voice-description").textContent = "Audio is processed locally. Please keep this page open.";
  $("sound-orb").classList.remove("recording");
  try {
    const pcm = await session.stop();
    if (!pcm || pcm.length < 8000) throw new Error("That recording was too short. Please record at least half a second of speech.");
    let peak = 0;
    for (let index = 0; index < pcm.length; index += 16) peak = Math.max(peak, Math.abs(pcm[index]));
    if (peak < 0.002) throw new Error("The recording was almost silent. Check the selected microphone and speak a little closer.");
    waitingTranscription = true;
    transcriptionRequestId += 1;
    asrWorker.postMessage({ type: "transcribe", id: transcriptionRequestId, pcm }, [pcm.buffer]);
  } catch (error) {
    $("record-button").disabled = false;
    $("record-label").textContent = "Record again";
    showToast(error.message || "Could not process the recording.");
  }
}

// ---------------------------- Gujarati field hints --------------------------
const gujaratiDigits = { "૦":"0", "૧":"1", "૨":"2", "૩":"3", "૪":"4", "૫":"5", "૬":"6", "૭":"7", "૮":"8", "૯":"9" };
const devanagariDigits = { "०":"0", "१":"1", "२":"2", "३":"3", "४":"4", "५":"5", "६":"6", "७":"7", "८":"8", "९":"9" };
function normaliseDigits(text) {
  return String(text).replace(/[૦-૯]/g, (char) => gujaratiDigits[char]).replace(/[०-९]/g, (char) => devanagariDigits[char]);
}
function findNumberNear(text, patterns) {
  const normalised = normaliseDigits(text.toLowerCase());
  for (const pattern of patterns) {
    const match = normalised.match(pattern);
    if (match) return Number(match[1]);
  }
  return null;
}
function hasAny(text, phrases) { return phrases.some((phrase) => text.includes(phrase)); }
function negativeNear(text, positivePhrases) {
  for (const phrase of positivePhrases) {
    const index = text.indexOf(phrase);
    if (index >= 0) {
      const context = text.slice(Math.max(0, index - 14), Math.min(text.length, index + phrase.length + 12));
      if (hasAny(context, ["નથી", "નહિ", "નહીં", "ના ", "no ", "not "])) return true;
    }
  }
  return false;
}
function setIfClear(selectId, positive, negative) {
  const text = $("transcript").value;
  if (hasAny(text, negative)) $(selectId).value = "no";
  else if (hasAny(text, positive)) $(selectId).value = "yes";
}
const manuallyEditedFields = new Set();
let manuallyEditedCounselling = false;
document.querySelectorAll("#counselling-options input").forEach(box=>box.addEventListener("change",()=>{manuallyEditedCounselling=true;}));
["child-available","temperature","weight","child-age-reported","breastfed","feed-2h","feed-night","urine","weight-gain"].forEach((id)=>{
  const field=$(id);
  if(field) field.addEventListener("change",()=>manuallyEditedFields.add(id));
});
function setSuggested(id, value) {
  const field=$(id);
  if(!field || value===undefined || value===null || manuallyEditedFields.has(id))return false;
  field.value=String(value);
  field.dataset.suggested="true";
  return true;
}
function showExtractionSummary(result) {
  const panel=$("extraction-summary");
  if(!panel)return;
  const rows=(result.detected||[]).filter(item=>item.field!=="household");
  const householdLine=result.householdMention
    ? `<div class="extraction-hint"><b>બોલાણમાં પરિવારનું નામ:</b> ${escapeHtml(result.householdMention)}. ${result.householdMatch?.matched?`આ પરિવાર સાથે મેળ મળ્યો: ${escapeHtml(result.householdMatch.household.child_name)} — પસંદગી ચકાસો.`:result.householdManuallyConfirmed?`તમે આ પરિવાર પસંદ કર્યો: ${escapeHtml(result.householdSelectedName||"એક પરિવાર")}. બોલાણમાં જણાવેલા પરિવાર સાથે મેળ ખાતો હોવાની ખાતરી કરો.`:"આ નામ સાથે મેળ ખાતો પરિવાર મળ્યો નથી. સાચવતાં પહેલાં યાદીમાંથી યોગ્ય પરિવાર પસંદ કરો અથવા નવી માહિતી ઉમેરો."}</div>`
    : "";
  const chips=rows.length?`<div class="extraction-chip-list">${rows.map(item=>`<span class="extraction-chip"><b>${escapeHtml(item.label)}:</b> ${escapeHtml(item.value)}</span>`).join("")}</div>`:`<div class="extraction-hint">હજુ ચોક્કસ માહિતી ઓળખી શકાઈ નથી. એકમ સાથે આંકડા બોલો (જેમ કે “વજન દસ કિલો”) અથવા નીચેના ખાના ભરો.</div>`;
  const warnings=(result.warnings||[]).map(w=>`<li>${escapeHtml(w)}</li>`).join("");
  panel.innerHTML=`<div class="extraction-summary-head"><strong>બોલો-વન્સે શું ઓળખ્યું</strong><span>${rows.length} સૂચન · કૃપા કરીને ચકાસો</span></div>${chips}${householdLine}${warnings?`<ul class="extraction-warning-list">${warnings}</ul>`:""}`;
  panel.hidden=false;
  const ageWarning=$("spoken-age-warning");
  if(ageWarning){
    const selected=window.BoloFeatures?.getActiveHousehold?.();
    const profileAge=selected?.child_dob?window.BoloFeatures?.getAgeLabel?.(selected):"";
    const mismatch=result.age && result.age.approximateMonths>2;
    const profileContext=selected?`પસંદ કરેલી માહિતી: ${escapeHtml(selected.child_name)} (${escapeHtml(profileAge||"ઉંમર ઉપલબ્ધ નથી")}).`:"કોઈ પરિવાર પસંદ કર્યો નથી.";
    ageWarning.innerHTML=mismatch?`<b>મુલાકાતનો પ્રકાર તપાસો:</b> બોલાણમાં <b>${escapeHtml(result.age.label)}</b> ઉંમર જણાવાઈ છે, જે નવજાત શિશુની મુલાકાતની મર્યાદાથી બહાર છે. ${profileContext} યોગ્ય રેકોર્ડ અને ફોર્મની ખાતરી કર્યા વિના તેને નવજાત મુલાકાત તરીકે સાચવશો નહીં.`:"";
    ageWarning.hidden=!mismatch;
  }
}
function applyTranscriptSuggestions(rawText) {
  const extractor=window.BoloNarrationExtractor;
  if(!extractor){showToast("The narration extractor did not load. Reload the page.");return;}
  const result=extractor.extract(rawText);
  const s=result.suggestions||{};
  if(Number.isFinite(s.temperature_f) && s.temperature_f>=80 && s.temperature_f<=110) setSuggested("temperature",s.temperature_f);
  if(Number.isFinite(s.weight_g) && s.weight_g>=300 && s.weight_g<=10000) setSuggested("weight",s.weight_g);
  setSuggested("child-age-reported",s.child_age_reported);
  setSuggested("child-available",s.child_available);
  setSuggested("breastfed",s.breastfed);
  setSuggested("feed-2h",s.feed_2h);
  setSuggested("feed-night",s.feed_night);
  setSuggested("urine",s.urine);
  setSuggested("weight-gain",s.weight_gain);
  if(Array.isArray(s.counselling)){
    const boxes=Array.from(document.querySelectorAll("#counselling-options input"));
    boxes.forEach(box=>{if(!manuallyEditedCounselling)box.checked=s.counselling.includes(box.value);});
  }
  if(result.householdMention && window.BoloFeatures?.matchHouseholdMention){
    result.householdMatch=window.BoloFeatures.matchHouseholdMention(result.householdMention);
  }
  lastExtractionResult=result;
  unresolvedHouseholdMention=result.householdMention && !result.householdMatch?.matched ? result.householdMention : null;
  showExtractionSummary(result);
  updateDangerUI();
  window.dispatchEvent(new CustomEvent("bolo:extraction",{detail:result}));
}
window.addEventListener("bolo:household-selected",(event)=>{
  if(!unresolvedHouseholdMention || !lastExtractionResult)return;
  unresolvedHouseholdMention=null;
  lastExtractionResult.householdManuallyConfirmed=true;
  lastExtractionResult.householdSelectedName=event.detail?.household?.child_name||"the selected household";
  showExtractionSummary(lastExtractionResult);
  showToast("Household selection recorded. Verify the child and caregiver before saving.");
});

$("transcript").addEventListener("input", () => applyTranscriptSuggestions($("transcript").value));
$("clear-transcript").addEventListener("click", () => {
  $("transcript").value = "";
  $("transcript-section").hidden = true;
  $("field-extraction").hidden = true;
  $("temperature").value = "";
  $("weight").value = "";
  $("child-age-reported").value = "";
  ["child-available", "breastfed", "feed-2h", "feed-night", "urine", "weight-gain"].forEach((id) => { $(id).value = "not_recorded"; });
  manuallyEditedFields.clear();
  manuallyEditedCounselling = false;
  $("extraction-summary").hidden = true;
  $("spoken-age-warning").hidden = true;
  unresolvedHouseholdMention = null;
  lastExtractionResult = null;
  $("danger-status").value = "not_assessed";
  document.querySelectorAll("#danger-options input, #counselling-options input").forEach((input) => { input.checked = false; });
  $("followup-prompt").hidden = true;
  updateDangerUI();
});

function getDangerSelections() {
  return Array.from(document.querySelectorAll("#danger-options input:checked")).map((input) => input.value);
}
function getCounsellingSelections() {
  return Array.from(document.querySelectorAll("#counselling-options input:checked")).map((input) => input.value);
}
function updateDangerUI() {
  let selected = getDangerSelections();
  let status = $("danger-status").value;
  if (selected.length > 0 && status !== "observed") {
    $("danger-status").value = "observed";
    status = "observed";
  }
  if (status === "none" && selected.length > 0) {
    document.querySelectorAll("#danger-options input").forEach((input) => { input.checked = false; });
    selected = [];
  }
  $("danger-count").textContent = `${selected.length} selected`;
  $("referral-alert").hidden = !(status === "observed" || selected.length > 0);
}
document.querySelectorAll("#danger-options input").forEach((input) => input.addEventListener("change", updateDangerUI));
$("danger-status").addEventListener("change", updateDangerUI);

// ------------------------------ Readback ------------------------------------
function answerText(value) {
  if (value === "yes") return "હા";
  if (value === "no") return "ના";
  return "નોંધાયેલ નથી";
}
function currentRecordPayload() {
  const household = window.BoloFeatures?.getActiveHousehold() || null;
  const beneficiary = household ? { id: household.id, childName: household.child_name, motherName: household.mother_name } : DEMO_BENEFICIARY;
  const temperature = $("temperature").value.trim();
  const weight = $("weight").value.trim();
  return {
    beneficiary_id: beneficiary.id,
    child_name: beneficiary.childName,
    mother_name: beneficiary.motherName,
    visit_date: $("visit-date").value || localDateString(),
    visit_label: $("visit-type").value,
    transcript: $("transcript").value.trim(),
    child_age_reported: $("child-age-reported").value.trim(),
    temperature_f: temperature ? Number(temperature) : null,
    weight_g: weight ? Number(weight) : null,
    child_available: $("child-available").value,
    exclusively_breastfed: $("breastfed").value,
    feeding_every_two_hours: $("feed-2h").value,
    feeding_at_night: $("feed-night").value,
    urine_6_to_8_times: $("urine").value,
    weight_gain_reported: $("weight-gain").value,
    danger_status: $("danger-status").value,
    danger_signs: getDangerSelections(),
    counselling: getCounsellingSelections(),
    referral_note: $("danger-status").value === "observed" ? "Flagged for review by the appropriate ANM / CHO / Medical Officer under the approved workflow." : "",
    worker_confirmed: true,
    language: "gu-IN",
    synthetic_demo_data: true,
  };
}
function buildGujaratiReadback(record) {
  const lines = [
    `બાળકનું નામ ${record.child_name}.`,
    `માતાનું નામ ${record.mother_name}.`,
    `મુલાકાતની તારીખ ${record.visit_date}.`,
    ...(record.child_age_reported ? [`બાળકની ઉંમર (કહેલી): ${record.child_age_reported}.`] : []),
    `બાળક ઉપલબ્ધ: ${answerText(record.child_available)}.`,
    record.temperature_f !== null ? `તાપમાન ${record.temperature_f} ડિગ્રી ફેરનહાઇટ.` : "તાપમાન નોંધાયેલ નથી.",
    record.weight_g !== null ? `વજન ${record.weight_g} ગ્રામ.` : "વજન નોંધાયેલ નથી.",
    `માત્ર સ્તનપાન: ${answerText(record.exclusively_breastfed)}.`,
    `રાત્રે દૂધ: ${answerText(record.feeding_at_night)}.`,
    record.danger_signs.length ? `નોંધાયેલા જોખમી લક્ષણો: ${record.danger_signs.join(", ")}.` : "જોખમી લક્ષણો અંગે તમારી પસંદગી ચકાસો.",
    "શું આ વિગતો સાચી છે? સાચી હોય તો જ રેકોર્ડ સેવ કરો.",
  ];
  return lines.join(" ");
}
function speak(text, language) {
  if (!("speechSynthesis" in window)) {
    $("tts-note").textContent = "This browser does not provide speech output. The readback is still visible for review.";
    showToast("Speech output is unavailable in this browser.");
    return;
  }
  const voices = window.speechSynthesis.getVoices();
  const voice = voices.find((item) => item.lang === "gu-IN" || item.lang.toLowerCase().startsWith("gu"));
  if (!voice) {
    $("tts-note").textContent = "No Gujarati voice is installed on this device. Use the visible readback and verify each field.";
    showToast("No Gujarati text-to-speech voice was found on this device.");
    return;
  }
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.voice = voice;
  utterance.lang = voice.lang;
  utterance.rate = 0.88;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(utterance);
  $("tts-note").textContent = `Readback voice: ${voice.lang}. Please listen and confirm the details.`;
}
$("readback-button").addEventListener("click", () => {
  const record = currentRecordPayload();
  speak(buildGujaratiReadback(record), record.language);
});

// ----------------------------- Saving records -------------------------------
function getMissingFieldLabels() {
  const missing = [];
  if ($("child-available").value === "not_recorded") missing.push("બાળક હાજર હતું કે નહીં");
  if (!$("temperature").value.trim()) missing.push("માપેલું તાપમાન");
  if ($("danger-status").value === "not_assessed") missing.push("જોખમી લક્ષણોની તપાસ");
  if ($("breastfed").value === "not_recorded") missing.push("માત્ર સ્તનપાનની માહિતી");
  if ($("feed-2h").value === "not_recorded") missing.push("દર બે કલાકે દૂધ પીવડાવાય છે કે નહીં");
  if ($("feed-night").value === "not_recorded") missing.push("રાત્રે દૂધ પીવડાવાય છે કે નહીં");
  if ($("urine").value === "not_recorded") missing.push("દિવસમાં ૬ થી ૮ વખત પેશાબની માહિતી");
  return missing;
}
function askForMissingDetails() {
  const missing = getMissingFieldLabels();
  followupPromptText = missing.length
    ? `હજુ નીચેની માહિતી નોંધવાની બાકી છે: ${missing.join(", ")}. કૃપા કરીને તમે મુલાકાત દરમિયાન જે તપાસ્યું અથવા પૂછ્યું છે તે જ જણાવો. ખબર ન હોય તો કહો કે નોંધાયેલ નથી.`
    : "મુખ્ય માહિતી ભરાઈ ગઈ છે. કૃપા કરીને કોઈ બાકી સુધારો હોય તો જણાવો અને પછી દરેક વિગતો ચકાસો.";
  $("followup-prompt").textContent = followupPromptText;
  $("followup-prompt").hidden = false;
  speak(followupPromptText, "gu-IN");
  showToast("Missing details prompt is ready. Record your answer in Gujarati.");
}
$("ask-missing-button").addEventListener("click", askForMissingDetails);

function validateBeforeSave(record) {
  if (unresolvedHouseholdMention) return `The narration mentions ${unresolvedHouseholdMention}. Select the correct household from the household picker or add a matching profile before saving.`;
  if (!record.visit_label) return "કૃપા કરીને મુલાકાતનો દિવસ પસંદ કરો.";
  if (!record.transcript || record.transcript.length < 3) return "સાચવતાં પહેલાં મુલાકાતની માહિતી બોલો અથવા લખો.";
  if (record.child_available === "not_recorded") return "Please confirm whether the child was available.";
  if (record.temperature_f === null || Number.isNaN(record.temperature_f)) return "Please enter the measured temperature, or record the reason it could not be measured in the transcript and use the demo's manual review process.";
  if (record.danger_status === "not_assessed") return "Please mark whether danger signs were assessed or not assessed.";
  if (record.danger_status === "observed" && record.danger_signs.length === 0) return "Select the danger sign(s) actually observed, or change the assessment status.";
  if (record.danger_status === "none" && record.danger_signs.length > 0) return "The danger sign status and selected signs do not match.";
  if (record.temperature_f < 80 || record.temperature_f > 110) return "Check the temperature value before saving.";
  if (record.weight_g !== null && (record.weight_g < 300 || record.weight_g > 10000)) return "Check the weight value before saving.";
  return null;
}
function makeInternalId() { return `BOLO-${Math.random().toString(36).slice(2, 8).toUpperCase()}`; }
function saveRecordToLocal(record) {
  const localId = makeInternalId();
  const localRecord = {
    id: localId,
    created_at: new Date().toISOString(),
    sync_status: "pending_sync",
    worker_confirmed: true,
    requires_human_review: record.danger_status === "observed" || record.danger_signs.length > 0,
    record: { ...record, client_record_id: localId },
  };
  const records = readLocalRecords();
  records.unshift(localRecord);
  writeLocalRecords(records.slice(0, 100));
  const outbox = readOutbox();
  outbox.push(localRecord);
  writeOutbox(outbox);
  return localRecord;
}
async function saveRecord() {
  const record = currentRecordPayload();
  const validationError = validateBeforeSave(record);
  if (validationError) { showToast(validationError); return; }
  if (!window.confirm("I have reviewed this draft and confirm that the details match my visit notes. Save the demonstration record?")) return;

  const localRecord = saveRecordToLocal(record);
  lastSavedId = localRecord.id;
  let savedId = localRecord.id;
  if (navigator.onLine) {
    try {
      const response = await fetch("/api/visits", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(localRecord.record),
      });
      if (!response.ok) throw new Error(`API returned ${response.status}`);
      const serverRecord = await response.json();
      savedId = serverRecord.id;
      updateLocalRecordId(localRecord.id, serverRecord);
      removeFromOutbox(localRecord.id);
    } catch (_error) {
      // The local record remains saved in the browser and is queued for retry.
    }
  }
  if (window.BoloFeatures?.markVisitCompleted) window.BoloFeatures.markVisitCompleted(record.beneficiary_id, record.visit_label);
  const message = record.danger_signs.length
    ? "Your confirmed draft has been saved and flagged for qualified-person review."
    : "Your confirmed visit draft has been saved.";
  $("saved-message").textContent = message;
  $("saved-reference").textContent = savedId;
  $("saved-modal").hidden = false;
  refreshRecordCount();
}
$("save-record").addEventListener("click", saveRecord);
function updateLocalRecordId(oldId, serverRecord) {
  const records = readLocalRecords().map((item) => item.id === oldId ? serverRecord : item);
  writeLocalRecords(records);
}
function removeFromOutbox(id) { writeOutbox(readOutbox().filter((item) => item.id !== id)); }
async function syncOutbox() {
  if (!navigator.onLine) return;
  const outbox = readOutbox();
  if (!outbox.length) return;
  const remaining = [];
  for (const item of outbox) {
    try {
      const response = await fetch("/api/visits", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(item.record),
      });
      if (!response.ok) throw new Error("Sync failed");
      const serverRecord = await response.json();
      updateLocalRecordId(item.id, serverRecord);
    } catch (_error) { remaining.push(item); }
  }
  writeOutbox(remaining);
  refreshRecordCount();
}

// ----------------------------- Records view ---------------------------------
async function loadServerRecords() {
  try {
    const response = await fetch("/api/visits?limit=50");
    if (!response.ok) return [];
    return await response.json();
  } catch (_error) { return []; }
}
async function refreshRecords() {
  const serverRecords = await loadServerRecords();
  const localRecords = readLocalRecords();
  const merged = new Map();
  localRecords.forEach((item) => merged.set(item.id, item));
  serverRecords.forEach((item) => merged.set(item.id, item));
  const records = Array.from(merged.values()).sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
  renderRecords(records);
}
function renderRecords(records) {
  $("nav-record-count").textContent = String(records.length);
  $("records-total").textContent = `${records.length} record${records.length === 1 ? "" : "s"}`;
  const container = $("records-list");
  if (!records.length) {
    container.innerHTML = '<div class="empty-state"><span>▤</span><strong>No saved records yet</strong><p>Complete and confirm a home-visit record to see it here.</p></div>';
    return;
  }
  container.innerHTML = records.map((item) => {
    const record = item.record || {};
    const date = record.visit_date || "Date not recorded";
    const review = item.requires_human_review ? '<span class="record-tag review">Human review flagged</span>' : '<span class="record-tag">Confirmed draft</span>';
    return `<div class="record-row"><div class="record-symbol">▤</div><div><strong>${escapeHtml(record.child_name || "Newborn visit")} · ${escapeHtml(item.id)}</strong><p>${escapeHtml(date)} · ${escapeHtml(record.visit_label || "Home visit")} · ${escapeHtml(record.beneficiary_id || "")}</p></div>${review}<button class="mini-action" data-action="print-record" data-id="${escapeHtml(item.id)}">Print report</button></div>`;
  }).join("");
}
function refreshRecordCount() {
  const count = readLocalRecords().length;
  $("nav-record-count").textContent = String(count);
}

// ------------------------------ Modal actions -------------------------------
$("close-saved-modal").addEventListener("click", () => {
  $("saved-modal").hidden = true;
  switchView("capture");
});
$("view-saved-records").addEventListener("click", () => {
  $("saved-modal").hidden = true;
  switchView("records");
});
$("saved-modal").addEventListener("click", (event) => {
  if (event.target === $("saved-modal")) $("saved-modal").hidden = true;
});

// ---------------------------- Initialisation --------------------------------
function initialise() {
  $("today-label").textContent = new Date().toLocaleDateString("gu-IN", { day: "numeric", month: "short", year: "numeric" });
  $("visit-date").value = localDateString();
  updateConnectionStatus();
  refreshRecordCount();
  syncOutbox();
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => navigator.serviceWorker.register("/static/service-worker.js").catch(() => {}));
  }
  if ("speechSynthesis" in window) window.speechSynthesis.getVoices();
  setEngineStatus("Voice engine not loaded");
  $("record-button").disabled = true;
  $("load-model").hidden = false;
  $("load-model").disabled = false;
}
initialise();
