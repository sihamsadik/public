import backend from "/backend.local.js";
import { createSosFlowController } from "/sos-flow.js";
import { createVoiceSosListener, getSpeechRecognitionSupport } from "/voice-sos.js";
import {
  ABUSE_TYPES,
  DEVICE_MONITORING_WARNING,
  DV_GUARANTEE_NOTICE,
  ETHIOPIAN_LEGAL_INFO,
  SAFETY_LESSONS,
  SAFETY_LESSONS_GUARDRAILS,
  SERVICE_DIRECTORY,
  isDirectoryEntryExpired
} from "/support-data.js";
import {
  PRIVATE_RECORDING_DISCLAIMER,
  createDiscretionController
} from "/discretion.js";

const PRESETS = {
  woman: { email: "woman@alehulish.test", lat: 9.0312, lng: 38.7415 },
  helper1: { email: "helper1@alehulish.test", lat: 9.03, lng: 38.74 },
  helper2: { email: "helper2@alehulish.test", lat: 9.1, lng: 38.8 }
};

const params = new URLSearchParams(window.location.search);
const initialRoleParam = params.get("role") || "woman";
const isEmbed = params.get("embed") === "1";
const autoLoginPreset = params.get("autologin");

if (isEmbed) {
  document.body.classList.add("embed-mode");
}

// DOM Elements
const roleNav = document.getElementById("roleNav");
const simView = document.getElementById("simView");
const appView = document.getElementById("appView");
const disguiseView = document.getElementById("disguiseView");
const topbar = document.getElementById("topbar");
const quickExitBtn = document.getElementById("quickExitBtn");
const returnFromExitBtn = document.getElementById("returnFromExitBtn");

const authCard = document.getElementById("authCard");
const authBadge = document.getElementById("authBadge");
const loginForm = document.getElementById("loginForm");
const emailInput = document.getElementById("emailInput");
const passwordInput = document.getElementById("passwordInput");
const signInBtn = document.getElementById("signInBtn");
const signOutBtn = document.getElementById("signOutBtn");
const authError = document.getElementById("authError");

const womanSection = document.getElementById("womanSection");
const helperSection = document.getElementById("helperSection");
const supportSection = document.getElementById("supportSection");
const lessonsSection = document.getElementById("lessonsSection");

// DV Support, Discretion & Lessons DOM
const lockAppNavBtn = document.getElementById("lockAppNavBtn");
const appLockView = document.getElementById("appLockView");
const unlockForm = document.getElementById("unlockForm");
const unlockPinInput = document.getElementById("unlockPinInput");
const unlockError = document.getElementById("unlockError");
const lockScreenQuickExitBtn = document.getElementById("lockScreenQuickExitBtn");

const dvGuaranteeBanner = document.getElementById("dvGuaranteeBanner");
const deviceWarningBanner = document.getElementById("deviceWarningBanner");
const abuseTypesList = document.getElementById("abuseTypesList");
const legalReviewBadge = document.getElementById("legalReviewBadge");
const legalInfoBox = document.getElementById("legalInfoBox");
const serviceDirectoryList = document.getElementById("serviceDirectoryList");

const recordingDisclaimer = document.getElementById("recordingDisclaimer");
const startRecBtn = document.getElementById("startRecBtn");
const stopRecBtn = document.getElementById("stopRecBtn");
const addPrivateNoteRecBtn = document.getElementById("addPrivateNoteRecBtn");
const recordingStatusText = document.getElementById("recordingStatusText");
const recordingsList = document.getElementById("recordingsList");

const pinInput = document.getElementById("pinInput");
const savePinBtn = document.getElementById("savePinBtn");
const lockNowBtn = document.getElementById("lockNowBtn");
const removePinBtn = document.getElementById("removePinBtn");
const pinStatusText = document.getElementById("pinStatusText");
const toggleNeutralNotifBtn = document.getElementById("toggleNeutralNotifBtn");
const neutralNotifPreview = document.getElementById("neutralNotifPreview");
const clearHistoryBtn = document.getElementById("clearHistoryBtn");
const clearHistoryStatus = document.getElementById("clearHistoryStatus");

const lessonsTitle = document.getElementById("lessonsTitle");
const lessonsDisclaimer = document.getElementById("lessonsDisclaimer");
const lessonsList = document.getElementById("lessonsList");

// Woman DOM
const womanLatInput = document.getElementById("womanLat");
const womanLngInput = document.getElementById("womanLng");
const useGpsWomanBtn = document.getElementById("useGpsWomanBtn");
const womanGpsStatus = document.getElementById("womanGpsStatus");
const sosTriggerBtn = document.getElementById("sosTriggerBtn");
const toggleVoiceBtn = document.getElementById("toggleVoiceBtn");
const simulateVoiceBtn = document.getElementById("simulateVoiceBtn");
const voiceStatusText = document.getElementById("voiceStatusText");
const voiceTranscriptLine = document.getElementById("voiceTranscriptLine");
const sosPhaseBadge = document.getElementById("sosPhaseBadge");
const voiceCountdownVal = document.getElementById("voiceCountdownVal");
const offerCountdownVal = document.getElementById("offerCountdownVal");
const fallbackCountdownVal = document.getElementById("fallbackCountdownVal");
const sosMessageBanner = document.getElementById("sosMessageBanner");
const cancelSosBtn = document.getElementById("cancelSosBtn");
const resetSosBtn = document.getElementById("resetSosBtn");

// Helper DOM
const helperStatusSelect = document.getElementById("helperStatusSelect");
const helperLatInput = document.getElementById("helperLat");
const helperLngInput = document.getElementById("helperLng");
const saveAvailabilityBtn = document.getElementById("saveAvailabilityBtn");
const helperSaveStatus = document.getElementById("helperSaveStatus");
const helperWatchBadge = document.getElementById("helperWatchBadge");
const offersContainer = document.getElementById("offersContainer");
const acceptedRequestCard = document.getElementById("acceptedRequestCard");
const acceptedStatusBadge = document.getElementById("acceptedStatusBadge");
const acceptedLocationDetails = document.getElementById("acceptedLocationDetails");

// State
let activeTab =
  initialRoleParam === "sim"
    ? "sim"
    : initialRoleParam === "support"
      ? "support"
      : initialRoleParam === "lessons"
        ? "lessons"
        : initialRoleParam.startsWith("helper")
          ? "helper"
          : "woman";
let currentUser = null;
let unsubOffers = null;
let unsubAcceptedReq = null;
const discretion = createDiscretionController();
let mediaRecorder = null;
let recordingChunks = [];
let recordingStartedAt = 0;

function formatSec(ms) {
  if (!ms || ms <= 0) return "—";
  return `${(ms / 1000).toFixed(1)}s`;
}

function setBanner(el, text, variant = "") {
  el.className = `banner${variant ? ` ${variant}` : ""}`;
  el.textContent = text;
}

// ============================================================================
// Role / View Switching
// ============================================================================

function updateRoleTabs() {
  for (const btn of roleNav.querySelectorAll("[data-role-tab]")) {
    const tab = btn.getAttribute("data-role-tab");
    btn.setAttribute("aria-pressed", String(tab === activeTab));
  }

  lockAppNavBtn.classList.toggle("hidden", !discretion.hasPin());

  if (discretion.isLocked()) {
    simView.classList.add("hidden");
    appView.classList.add("hidden");
    appLockView.classList.remove("hidden");
    return;
  }

  appLockView.classList.add("hidden");

  if (activeTab === "sim") {
    simView.classList.remove("hidden");
    appView.classList.add("hidden");
    return;
  }

  simView.classList.add("hidden");
  appView.classList.remove("hidden");

  const isFreeOfflineModule = activeTab === "support" || activeTab === "lessons";
  authCard.classList.toggle("hidden", isFreeOfflineModule);
  supportSection.classList.toggle("hidden", activeTab !== "support");
  lessonsSection.classList.toggle("hidden", activeTab !== "lessons");

  if (isFreeOfflineModule || !currentUser) {
    womanSection.classList.add("hidden");
    helperSection.classList.add("hidden");
    return;
  }

  if (currentUser.role === "woman") {
    womanSection.classList.remove("hidden");
    helperSection.classList.add("hidden");
  } else {
    womanSection.classList.add("hidden");
    helperSection.classList.remove("hidden");
  }
}

for (const btn of roleNav.querySelectorAll("[data-role-tab]")) {
  btn.addEventListener("click", () => {
    activeTab = btn.getAttribute("data-role-tab");
    if (activeTab === "woman" && !currentUser) {
      emailInput.value = PRESETS.woman.email;
    } else if (activeTab === "helper" && !currentUser) {
      emailInput.value = PRESETS.helper1.email;
    }
    updateRoleTabs();
  });
}

// Quick Exit (discretion screen)
function activateQuickExit() {
  topbar.classList.add("hidden");
  simView.classList.add("hidden");
  appView.classList.add("hidden");
  appLockView.classList.add("hidden");
  disguiseView.classList.remove("hidden");
}

function restoreFromQuickExit() {
  disguiseView.classList.add("hidden");
  topbar.classList.remove("hidden");
  updateRoleTabs();
}

quickExitBtn.addEventListener("click", activateQuickExit);
returnFromExitBtn.addEventListener("click", restoreFromQuickExit);
window.addEventListener("keydown", (event) => {
  if (event.shiftKey && event.key === "Escape") {
    activateQuickExit();
  }
});

// ============================================================================
// Woman SOS Flow + Voice SOS
// ============================================================================

const sosController = createSosFlowController({
  backend,
  getLocationCoords: async () => ({
    lat: Number(womanLatInput.value),
    lng: Number(womanLngInput.value)
  }),
  onStateChange: renderWomanSosState
});

function renderWomanSosState(state) {
  sosPhaseBadge.textContent = state.phase;
  voiceCountdownVal.textContent = formatSec(state.voiceRemainingMs);
  offerCountdownVal.textContent = formatSec(state.offerRemainingMs);
  fallbackCountdownVal.textContent = formatSec(state.fallbackRemainingMs);

  const canCancel =
    state.phase === "voice_countdown" ||
    state.phase === "active" ||
    state.phase === "accepted";
  cancelSosBtn.classList.toggle("hidden", !canCancel);

  const canReset =
    state.phase === "cancelled" ||
    state.phase === "none" ||
    state.phase === "error";
  resetSosBtn.classList.toggle("hidden", !canReset);

  sosTriggerBtn.disabled =
    state.phase === "active" || state.phase === "accepted" || state.phase === "voice_countdown";

  if (state.phase === "idle") {
    setBanner(sosMessageBanner, 'Ready. Press SEND SOS or turn on Voice SOS and say "help me".');
  } else if (state.phase === "voice_countdown") {
    setBanner(
      sosMessageBanner,
      `Voice phrase "help me" detected! Sending SOS in ${formatSec(state.voiceRemainingMs)} — press Cancel SOS to stop.`,
      "alert-warning"
    );
  } else if (state.phase === "active") {
    if (state.shouldPromptCall) {
      setBanner(
        sosMessageBanner,
        `${state.promptReason} Still watching for helper (${state.offeredHelperId || "none"}).`,
        "alert-danger"
      );
    } else {
      const distText = state.distanceKm !== null ? ` (${state.distanceKm} km away)` : "";
      setBanner(
        sosMessageBanner,
        `Offering SOS to ${state.offeredHelperId || "next helper"}${distText}. Waiting up to 10s before advancing.`,
        "alert-warning"
      );
    }
  } else if (state.phase === "accepted") {
    setBanner(
      sosMessageBanner,
      `Help is on the way! Accepted by ${state.acceptedHelperId}. Exact location is now shared until you cancel.`,
      "alert-success"
    );
  } else if (state.phase === "none") {
    setBanner(
      sosMessageBanner,
      state.promptReason || "No helpers available. Please tap Call 991 immediately.",
      "alert-danger"
    );
  } else if (state.phase === "cancelled") {
    setBanner(sosMessageBanner, "SOS cancelled. Exact location sharing is stopped.");
  } else if (state.phase === "error") {
    setBanner(sosMessageBanner, state.lastError || "SOS error occurred.", "alert-danger");
  }
}

const voiceListener = createVoiceSosListener({
  phrase: "help me",
  onPhraseDetected: () => {
    if (!currentUser || currentUser.role !== "woman") return;
    sosController.triggerVoiceCountdown();
  },
  onTranscript: (text, isFinal) => {
    voiceTranscriptLine.textContent = `${isFinal ? "Heard" : "Hearing"}: "${text}"`;
  },
  onStatusChange: ({ enabled, status, detail }) => {
    toggleVoiceBtn.setAttribute("aria-pressed", String(enabled));
    toggleVoiceBtn.textContent = enabled ? "Turn Off Mic" : "Turn On Mic";
    voiceStatusText.textContent = detail || `Voice status: ${status}`;
  }
});

// Show helpful note immediately if mic isn't available on this origin
const speechSupport = getSpeechRecognitionSupport();
if (!speechSupport.supported || !speechSupport.isSecure) {
  voiceStatusText.textContent = speechSupport.reason;
}

toggleVoiceBtn.addEventListener("click", () => {
  if (voiceListener.isEnabled()) {
    voiceListener.stop();
  } else {
    voiceListener.start();
  }
});

simulateVoiceBtn.addEventListener("click", () => {
  voiceListener.simulatePhrase("help me");
});

sosTriggerBtn.addEventListener("click", () => {
  sosController.triggerSosNow().catch(() => {});
});

cancelSosBtn.addEventListener("click", () => {
  sosController.cancel().catch(() => {});
});

resetSosBtn.addEventListener("click", () => {
  sosController.reset();
});

useGpsWomanBtn.addEventListener("click", () => {
  if (!navigator.geolocation) {
    womanGpsStatus.textContent = "Geolocation not supported in this browser.";
    return;
  }
  womanGpsStatus.textContent = "Getting device GPS...";
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      womanLatInput.value = pos.coords.latitude.toFixed(4);
      womanLngInput.value = pos.coords.longitude.toFixed(4);
      womanGpsStatus.textContent = `GPS locked (±${Math.round(pos.coords.accuracy)}m)`;
    },
    (err) => {
      womanGpsStatus.textContent = `GPS unavailable (${err.message}); keeping demo coords.`;
    },
    { enableHighAccuracy: true, timeout: 5000 }
  );
});

// ============================================================================
// Helper Flow (Availability -> watchOffers -> Accept/Decline -> getLocation)
// ============================================================================

function stopHelperWatchers() {
  if (unsubOffers) {
    unsubOffers();
    unsubOffers = null;
  }
  if (unsubAcceptedReq) {
    unsubAcceptedReq();
    unsubAcceptedReq = null;
  }
  helperWatchBadge.textContent = "Not watching";
}

function renderOffers(offers) {
  offersContainer.replaceChildren();
  if (!offers || offers.length === 0) {
    const empty = document.createElement("p");
    empty.className = "muted";
    empty.textContent = "No active SOS offers right now. Stay 'available' to receive nearby alerts.";
    offersContainer.appendChild(empty);
    return;
  }

  for (const offer of offers) {
    const card = document.createElement("div");
    card.className = "offer-item";

    const title = document.createElement("strong");
    title.textContent = `Incoming SOS Request (${offer.distanceKm ?? "?"} km away)`;
    card.appendChild(title);

    const approx = document.createElement("p");
    approx.className = "muted";
    const lat = offer.approxLocation?.lat ?? "?";
    const lng = offer.approxLocation?.lng ?? "?";
    approx.textContent = `Approximate area: (${lat}, ${lng}) — Exact location LOCKED until you accept.`;
    card.appendChild(approx);

    const actions = document.createElement("div");
    actions.className = "row";

    const acceptBtn = document.createElement("button");
    acceptBtn.type = "button";
    acceptBtn.className = "btn btn-success";
    acceptBtn.textContent = "Accept SOS";
    acceptBtn.addEventListener("click", () => handleHelperAccept(offer.id));

    const declineBtn = document.createElement("button");
    declineBtn.type = "button";
    declineBtn.className = "btn btn-danger";
    declineBtn.textContent = "Decline";
    declineBtn.addEventListener("click", () => handleHelperDecline(offer.id));

    actions.append(acceptBtn, declineBtn);
    card.appendChild(actions);
    offersContainer.appendChild(card);
  }
}

async function handleHelperAccept(requestId) {
  try {
    await backend.acceptRequest(requestId);
    const exactLoc = await backend.getLocation(requestId);

    acceptedRequestCard.classList.remove("hidden");
    acceptedStatusBadge.textContent = "accepted";
    acceptedLocationDetails.className = "banner alert-success";
    acceptedLocationDetails.replaceChildren();

    const text = document.createElement("div");
    text.textContent = `Exact location unlocked: (${exactLoc?.lat}, ${exactLoc?.lng})`;
    acceptedLocationDetails.appendChild(text);

    if (exactLoc?.lat != null && exactLoc?.lng != null) {
      const mapLink = document.createElement("a");
      mapLink.href = `https://maps.google.com/?q=${exactLoc.lat},${exactLoc.lng}`;
      mapLink.target = "_blank";
      mapLink.rel = "noopener noreferrer";
      mapLink.className = "btn btn-primary";
      mapLink.style.marginTop = "8px";
      mapLink.textContent = "Open in Maps";
      acceptedLocationDetails.appendChild(mapLink);
    }

    if (unsubAcceptedReq) {
      unsubAcceptedReq();
    }
    unsubAcceptedReq = backend.watchRequest(requestId, (doc) => {
      if (!doc || doc.status === "cancelled") {
        acceptedStatusBadge.textContent = "cancelled";
        acceptedLocationDetails.className = "banner alert-danger";
        acceptedLocationDetails.textContent =
          "SOS cancelled by the woman. Exact location has been cleared and access is revoked.";
      }
    });
  } catch (err) {
    helperSaveStatus.textContent = `Accept failed: ${err.message}`;
  }
}

async function handleHelperDecline(requestId) {
  try {
    await backend.declineRequest(requestId);
  } catch (err) {
    helperSaveStatus.textContent = `Decline failed: ${err.message}`;
  }
}

function startHelperWatchers() {
  stopHelperWatchers();
  helperWatchBadge.textContent = "Live (SSE)";
  unsubOffers = backend.watchOffers(
    (offers) => {
      renderOffers(offers);
    },
    (err) => {
      helperWatchBadge.textContent = `Error: ${err.message}`;
    }
  );
}

saveAvailabilityBtn.addEventListener("click", async () => {
  try {
    const status = helperStatusSelect.value;
    const res = await backend.setAvailability(status, {
      lat: Number(helperLatInput.value),
      lng: Number(helperLngInput.value)
    });
    helperSaveStatus.textContent = `Saved: ${res.status} at (${res.location.lat}, ${res.location.lng})`;
  } catch (err) {
    helperSaveStatus.textContent = err.message;
  }
});

// ============================================================================
// Authentication & Initialization
// ============================================================================

async function handleSignIn(email, password) {
  authError.textContent = "";
  const user = await backend.signIn(email, password);
  currentUser = user;
  authBadge.textContent = `${user.role}: ${user.uid}`;
  signOutBtn.classList.remove("hidden");
  signInBtn.classList.add("hidden");

  if (user.role === "woman") {
    activeTab = "woman";
    sosController.reset();
  } else {
    activeTab = "helper";
    acceptedRequestCard.classList.add("hidden");
    const preset = email.includes("helper2") ? PRESETS.helper2 : PRESETS.helper1;
    helperLatInput.value = String(preset.lat);
    helperLngInput.value = String(preset.lng);
    await backend.setAvailability(helperStatusSelect.value, {
      lat: preset.lat,
      lng: preset.lng
    });
    startHelperWatchers();
  }

  updateRoleTabs();
}

async function handleSignOut() {
  voiceListener.stop();
  sosController.destroy();
  stopHelperWatchers();
  await backend.signOutUser();
  currentUser = null;
  authBadge.textContent = "Signed out";
  signOutBtn.classList.add("hidden");
  signInBtn.classList.remove("hidden");
  acceptedRequestCard.classList.add("hidden");
  offersContainer.replaceChildren();
  updateRoleTabs();
}

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  try {
    await handleSignIn(emailInput.value.trim(), passwordInput.value);
  } catch (err) {
    authError.textContent = err.message;
  }
});

signOutBtn.addEventListener("click", () => {
  handleSignOut().catch(() => {});
});

for (const presetBtn of document.querySelectorAll("[data-preset]")) {
  presetBtn.addEventListener("click", async () => {
    const key = presetBtn.getAttribute("data-preset");
    const preset = PRESETS[key];
    if (!preset) return;
    if (currentUser) {
      await handleSignOut();
    }
    emailInput.value = preset.email;
    passwordInput.value = "Test1234!";
    try {
      await handleSignIn(preset.email, "Test1234!");
    } catch (err) {
      authError.textContent = err.message;
    }
  });
}

// Initialize role & optional autologin (used by Split Simulation iframes)
updateRoleTabs();
if (initialRoleParam === "helper1" || initialRoleParam === "helper") {
  emailInput.value = PRESETS.helper1.email;
  helperLatInput.value = String(PRESETS.helper1.lat);
  helperLngInput.value = String(PRESETS.helper1.lng);
} else if (initialRoleParam === "helper2") {
  emailInput.value = PRESETS.helper2.email;
  helperLatInput.value = String(PRESETS.helper2.lat);
  helperLngInput.value = String(PRESETS.helper2.lng);
}

if (autoLoginPreset && PRESETS[autoLoginPreset]) {
  emailInput.value = PRESETS[autoLoginPreset].email;
  handleSignIn(PRESETS[autoLoginPreset].email, "Test1234!").catch((err) => {
    authError.textContent = err.message;
  });
}

// ============================================================================
// Domestic Violence Support, Discretion & Safety Lessons (Zero Network Calls)
// ============================================================================

function renderDvSupportContent() {
  dvGuaranteeBanner.replaceChildren();
  const gTitle = document.createElement("strong");
  gTitle.textContent = DV_GUARANTEE_NOTICE.title;
  const gText = document.createElement("p");
  gText.style.margin = "4px 0 0";
  gText.textContent = DV_GUARANTEE_NOTICE.summary;
  dvGuaranteeBanner.append(gTitle, gText);

  deviceWarningBanner.textContent = DEVICE_MONITORING_WARNING;

  abuseTypesList.replaceChildren();
  for (const abuse of ABUSE_TYPES) {
    const item = document.createElement("article");
    item.className = "info-item";
    const h = document.createElement("h3");
    h.textContent = abuse.title;
    const p = document.createElement("p");
    p.textContent = abuse.description;
    item.append(h, p);
    abuseTypesList.appendChild(item);
  }

  legalReviewBadge.textContent = ETHIOPIAN_LEGAL_INFO.reviewStatus;
  legalInfoBox.replaceChildren();
  const lTitle = document.createElement("strong");
  lTitle.textContent = ETHIOPIAN_LEGAL_INFO.headline;
  const lMarital = document.createElement("p");
  lMarital.style.margin = "6px 0";
  lMarital.textContent = ETHIOPIAN_LEGAL_INFO.maritalRapeNotice;
  const lReferral = document.createElement("p");
  lReferral.style.margin = "0";
  lReferral.textContent = ETHIOPIAN_LEGAL_INFO.referralGuidance;
  legalInfoBox.append(lTitle, lMarital, lReferral);

  serviceDirectoryList.replaceChildren();
  for (const entry of SERVICE_DIRECTORY) {
    const expired = isDirectoryEntryExpired(entry);
    const item = document.createElement("article");
    item.className = "info-item";

    const headerRow = document.createElement("div");
    headerRow.className = "row";
    headerRow.style.justifyContent = "space-between";

    const h = document.createElement("h3");
    h.textContent = entry.name;

    const badge = document.createElement("span");
    badge.className = "status-tag";
    badge.textContent = expired ? "Expired — Re-verify" : entry.category;
    headerRow.append(h, badge);

    const contactLine = document.createElement("p");
    contactLine.textContent = `Contact: ${entry.contact} • Hours: ${entry.hours}`;

    const notesLine = document.createElement("p");
    notesLine.className = "muted";
    notesLine.textContent = entry.notes;

    const meta = document.createElement("div");
    meta.className = "meta-row";
    const verifiedSpan = document.createElement("span");
    verifiedSpan.textContent = `Last verified: ${entry.lastVerified}`;
    const expirySpan = document.createElement("span");
    expirySpan.textContent = `Expires: ${entry.expiresAt}`;
    meta.append(verifiedSpan, expirySpan);

    item.append(headerRow, contactLine, notesLine, meta);

    if (entry.tel) {
      const callAnchor = document.createElement("a");
      callAnchor.href = entry.tel;
      callAnchor.className = "btn btn-secondary";
      callAnchor.style.marginTop = "8px";
      callAnchor.textContent = `Call ${entry.tel.replace("tel:", "")}`;
      item.appendChild(callAnchor);
    }

    serviceDirectoryList.appendChild(item);
  }

  recordingDisclaimer.textContent = PRIVATE_RECORDING_DISCLAIMER;
}

function renderSafetyLessons() {
  lessonsTitle.textContent = SAFETY_LESSONS_GUARDRAILS.title;
  lessonsDisclaimer.textContent = SAFETY_LESSONS_GUARDRAILS.disclaimer;

  lessonsList.replaceChildren();
  for (const lesson of SAFETY_LESSONS) {
    const card = document.createElement("article");
    card.className = "card";

    const headerRow = document.createElement("div");
    headerRow.className = "row";
    headerRow.style.justifyContent = "space-between";
    const h = document.createElement("h2");
    h.style.margin = "0";
    h.textContent = lesson.title;
    const focus = document.createElement("span");
    focus.className = "status-tag";
    focus.textContent = lesson.focus;
    headerRow.append(h, focus);

    const ul = document.createElement("ul");
    ul.style.margin = "10px 0 0";
    ul.style.paddingLeft = "20px";
    for (const point of lesson.points) {
      const li = document.createElement("li");
      li.style.marginBottom = "6px";
      li.textContent = point;
      ul.appendChild(li);
    }

    card.append(headerRow, ul);
    lessonsList.appendChild(card);
  }
}

function renderDiscretionState() {
  const hasPin = discretion.hasPin();
  lockNowBtn.classList.toggle("hidden", !hasPin);
  removePinBtn.classList.toggle("hidden", !hasPin);
  lockAppNavBtn.classList.toggle("hidden", !hasPin);
  pinStatusText.textContent = hasPin
    ? "Device App Lock PIN is set."
    : "No App Lock PIN set.";

  const neutralOn = discretion.getNeutralNotifications();
  toggleNeutralNotifBtn.setAttribute("aria-pressed", String(neutralOn));
  toggleNeutralNotifBtn.textContent = neutralOn ? "Neutral Mode: ON" : "Neutral Mode: OFF";
  const preview = discretion.formatNotificationPreview("checkin");
  neutralNotifPreview.textContent = `Preview: "${preview.title}" — "${preview.body}"`;

  recordingsList.replaceChildren();
  const items = discretion.listRecordings();
  if (items.length === 0) {
    const empty = document.createElement("p");
    empty.className = "muted";
    empty.textContent = "No private local recordings saved in this session.";
    recordingsList.appendChild(empty);
    return;
  }

  for (const rec of items) {
    const row = document.createElement("div");
    row.className = "info-item";

    const title = document.createElement("strong");
    title.textContent = `${rec.label} (${rec.mode === "audio" ? `${rec.durationSec}s audio` : "local note"})`;
    const sub = document.createElement("p");
    sub.className = "muted";
    sub.textContent = `Saved locally at ${rec.createdAt} • Never shared automatically`;
    row.append(title, sub);

    const actions = document.createElement("div");
    actions.className = "row";
    actions.style.marginTop = "8px";

    if (rec.blobUrl) {
      const audio = document.createElement("audio");
      audio.controls = true;
      audio.src = rec.blobUrl;
      audio.style.maxWidth = "100%";
      row.appendChild(audio);

      const dl = document.createElement("a");
      dl.href = rec.blobUrl;
      dl.download = `${rec.id}.webm`;
      dl.className = "btn btn-secondary";
      dl.textContent = "Save Copy";
      actions.appendChild(dl);
    }

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "btn btn-danger";
    delBtn.textContent = "Delete";
    delBtn.addEventListener("click", () => {
      discretion.deleteRecording(rec.id);
      renderDiscretionState();
    });
    actions.appendChild(delBtn);

    row.appendChild(actions);
    recordingsList.appendChild(row);
  }
}

startRecBtn.addEventListener("click", async () => {
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
    recordingStatusText.textContent =
      "Microphone MediaRecorder unavailable in this context (requires localhost/HTTPS). You can save a private local timestamped note instead.";
    return;
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    recordingChunks = [];
    mediaRecorder = new MediaRecorder(stream);
    recordingStartedAt = Date.now();

    mediaRecorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) recordingChunks.push(e.data);
    };

    mediaRecorder.onstop = () => {
      for (const track of stream.getTracks()) track.stop();
      const blob = new Blob(recordingChunks, { type: "audio/webm" });
      const blobUrl = URL.createObjectURL(blob);
      const durationSec = Math.max(1, Math.round((Date.now() - recordingStartedAt) / 1000));
      discretion.addPrivateRecording({
        label: "Private Manual Audio Recording",
        blobUrl,
        durationSec,
        mode: "audio"
      });
      recordingStatusText.textContent =
        "Manual recording saved locally on this device only. Never shared automatically.";
      startRecBtn.classList.remove("hidden");
      stopRecBtn.classList.add("hidden");
      renderDiscretionState();
    };

    mediaRecorder.start();
    startRecBtn.classList.add("hidden");
    stopRecBtn.classList.remove("hidden");
    recordingStatusText.textContent = "Recording locally... Tap Stop Recording when done.";
  } catch (err) {
    recordingStatusText.textContent = `Could not start recording (${err.message}).`;
  }
});

stopRecBtn.addEventListener("click", () => {
  if (mediaRecorder && mediaRecorder.state !== "inactive") {
    mediaRecorder.stop();
  }
});

addPrivateNoteRecBtn.addEventListener("click", () => {
  discretion.addPrivateRecording({
    label: "Private Local Incident Timestamp",
    mode: "note"
  });
  recordingStatusText.textContent =
    "Private local timestamp saved in memory only. Never uploaded or auto-shared.";
  renderDiscretionState();
});

savePinBtn.addEventListener("click", () => {
  try {
    discretion.setPin(pinInput.value);
    pinInput.value = "";
    renderDiscretionState();
    updateRoleTabs();
  } catch (err) {
    pinStatusText.textContent = err.message;
  }
});

function lockAppNow() {
  try {
    discretion.lock();
    unlockError.textContent = "";
    unlockPinInput.value = "";
    updateRoleTabs();
  } catch (err) {
    pinStatusText.textContent = err.message;
  }
}

lockNowBtn.addEventListener("click", lockAppNow);
lockAppNavBtn.addEventListener("click", lockAppNow);
lockScreenQuickExitBtn.addEventListener("click", activateQuickExit);

removePinBtn.addEventListener("click", () => {
  discretion.removePin();
  renderDiscretionState();
  updateRoleTabs();
});

unlockForm.addEventListener("submit", (event) => {
  event.preventDefault();
  if (discretion.unlock(unlockPinInput.value)) {
    unlockError.textContent = "";
    unlockPinInput.value = "";
    updateRoleTabs();
  } else {
    unlockError.textContent = "Incorrect PIN.";
  }
});

toggleNeutralNotifBtn.addEventListener("click", () => {
  const next = !discretion.getNeutralNotifications();
  discretion.setNeutralNotifications(next);
  renderDiscretionState();
});

clearHistoryBtn.addEventListener("click", () => {
  const result = discretion.clearHistory();
  voiceTranscriptLine.textContent = "";
  recordingStatusText.textContent = "Local recordings & history cleared.";
  clearHistoryStatus.textContent = `Cleared ${result.clearedKeys.length} stored keys and ${result.clearedRecordings} private recordings at ${result.clearedAt}.`;
  renderDiscretionState();
  updateRoleTabs();
});

renderDvSupportContent();
renderSafetyLessons();
renderDiscretionState();
updateRoleTabs();
