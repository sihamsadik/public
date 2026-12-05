import backend from "/backend.local.js";
import { createSosFlowController } from "/sos-flow.js";
import { createVoiceSosListener, getSpeechRecognitionSupport } from "/voice-sos.js";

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

const authBadge = document.getElementById("authBadge");
const loginForm = document.getElementById("loginForm");
const emailInput = document.getElementById("emailInput");
const passwordInput = document.getElementById("passwordInput");
const signInBtn = document.getElementById("signInBtn");
const signOutBtn = document.getElementById("signOutBtn");
const authError = document.getElementById("authError");

const womanSection = document.getElementById("womanSection");
const helperSection = document.getElementById("helperSection");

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
let activeTab = initialRoleParam === "sim" ? "sim" : initialRoleParam.startsWith("helper") ? "helper" : "woman";
let currentUser = null;
let unsubOffers = null;
let unsubAcceptedReq = null;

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

  if (activeTab === "sim") {
    simView.classList.remove("hidden");
    appView.classList.add("hidden");
    return;
  }

  simView.classList.add("hidden");
  appView.classList.remove("hidden");

  if (!currentUser) {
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
