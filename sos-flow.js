export const DEFAULT_VOICE_COUNTDOWN_MS = 5_000;
export const DEFAULT_OFFER_TIMEOUT_MS = 10_000;
export const DEFAULT_FALLBACK_TIMEOUT_MS = 60_000;

/**
 * Returns true if a speech transcript contains the trigger phrase ("help me").
 */
export function matchesVoiceTrigger(transcript, phrase = "help me") {
  if (typeof transcript !== "string") return false;
  const normalized = transcript.toLowerCase().replace(/[^\w\s]/g, " ").replace(/\s+/g, " ").trim();
  const target = phrase.toLowerCase().trim();
  return normalized.includes(target);
}

/**
 * Creates a framework-agnostic controller managing the Woman SOS lifecycle:
 * - Voice trigger -> 5s cancel countdown -> createRequest(location)
 * - 10s per-helper countdown -> offerNext on timeout or decline
 * - 60s overall fallback -> prompt to call directly
 * - Cancel anytime -> clears timers and calls cancelRequest(id)
 */
export function createSosFlowController({
  backend,
  getLocationCoords,
  onStateChange,
  voiceCountdownMs = DEFAULT_VOICE_COUNTDOWN_MS,
  offerTimeoutMs = DEFAULT_OFFER_TIMEOUT_MS,
  fallbackTimeoutMs = DEFAULT_FALLBACK_TIMEOUT_MS
}) {
  if (!backend) {
    throw new Error("createSosFlowController requires a backend implementation.");
  }

  let voiceTimer = null;
  let offerTimer = null;
  let fallbackTimer = null;
  let tickTimer = null;
  let unsubscribeRequest = null;
  let advancingOffer = false;

  const state = {
    phase: "idle", // idle | voice_countdown | active | accepted | none | cancelled | error
    requestId: null,
    request: null,
    offeredHelperId: null,
    acceptedHelperId: null,
    distanceKm: null,
    triedHelperIds: [],
    voiceRemainingMs: 0,
    offerRemainingMs: 0,
    fallbackRemainingMs: 0,
    voiceDeadlineAt: null,
    offerDeadlineAt: null,
    fallbackDeadlineAt: null,
    shouldPromptCall: false,
    promptReason: null,
    lastError: null
  };

  function emit() {
    if (onStateChange) {
      onStateChange({ ...state, triedHelperIds: [...state.triedHelperIds] });
    }
  }

  function clearVoiceTimer() {
    if (voiceTimer) {
      clearTimeout(voiceTimer);
      voiceTimer = null;
    }
    state.voiceDeadlineAt = null;
    state.voiceRemainingMs = 0;
  }

  function clearOfferTimer() {
    if (offerTimer) {
      clearTimeout(offerTimer);
      offerTimer = null;
    }
    state.offerDeadlineAt = null;
    state.offerRemainingMs = 0;
  }

  function clearFallbackTimer() {
    if (fallbackTimer) {
      clearTimeout(fallbackTimer);
      fallbackTimer = null;
    }
    state.fallbackDeadlineAt = null;
    state.fallbackRemainingMs = 0;
  }

  function stopTickTimer() {
    if (tickTimer) {
      clearInterval(tickTimer);
      tickTimer = null;
    }
  }

  function ensureTickTimer() {
    if (tickTimer) return;
    tickTimer = setInterval(() => {
      const now = Date.now();
      let changed = false;

      if (state.voiceDeadlineAt !== null) {
        const next = Math.max(0, state.voiceDeadlineAt - now);
        if (next !== state.voiceRemainingMs) {
          state.voiceRemainingMs = next;
          changed = true;
        }
      }
      if (state.offerDeadlineAt !== null) {
        const next = Math.max(0, state.offerDeadlineAt - now);
        if (next !== state.offerRemainingMs) {
          state.offerRemainingMs = next;
          changed = true;
        }
      }
      if (state.fallbackDeadlineAt !== null) {
        const next = Math.max(0, state.fallbackDeadlineAt - now);
        if (next !== state.fallbackRemainingMs) {
          state.fallbackRemainingMs = next;
          changed = true;
        }
      }

      if (
        state.voiceDeadlineAt === null &&
        state.offerDeadlineAt === null &&
        state.fallbackDeadlineAt === null
      ) {
        stopTickTimer();
      }

      if (changed) {
        emit();
      }
    }, 100);
  }

  function cleanupSubscriptionsAndTimers() {
    clearVoiceTimer();
    clearOfferTimer();
    clearFallbackTimer();
    stopTickTimer();
    if (unsubscribeRequest) {
      unsubscribeRequest();
      unsubscribeRequest = null;
    }
  }

  function startOfferCountdown(helperId) {
    clearOfferTimer();
    if (!helperId) return;
    state.offerDeadlineAt = Date.now() + offerTimeoutMs;
    state.offerRemainingMs = offerTimeoutMs;
    ensureTickTimer();

    offerTimer = setTimeout(() => {
      advanceToNextHelper("timeout");
    }, offerTimeoutMs);
  }

  function startFallbackCountdown() {
    clearFallbackTimer();
    state.fallbackDeadlineAt = Date.now() + fallbackTimeoutMs;
    state.fallbackRemainingMs = fallbackTimeoutMs;
    ensureTickTimer();

    fallbackTimer = setTimeout(() => {
      if (state.phase === "active") {
        state.shouldPromptCall = true;
        state.promptReason = "60-second limit reached without acceptance. Call emergency services directly.";
        clearFallbackTimer();
        emit();
      }
    }, fallbackTimeoutMs);
  }

  async function advanceToNextHelper(reason = "timeout") {
    if (advancingOffer || !state.requestId) return;
    if (state.phase !== "active") return;

    advancingOffer = true;
    clearOfferTimer();

    try {
      const tried = new Set(state.triedHelperIds);
      if (state.offeredHelperId) {
        tried.add(state.offeredHelperId);
      }

      const next = await backend.offerNext(state.requestId, Array.from(tried));
      if (state.phase !== "active") return;

      state.triedHelperIds = Array.isArray(next.triedHelperIds) ? next.triedHelperIds : Array.from(tried);
      state.offeredHelperId = next.offeredHelperId ?? null;
      state.distanceKm = next.distanceKm ?? null;

      if (next.status === "accepted") {
        handleAccepted(next.acceptedHelperId ?? state.acceptedHelperId);
      } else if (next.status === "none") {
        state.phase = "none";
        state.shouldPromptCall = true;
        state.promptReason =
          reason === "declined"
            ? "No available helpers left after decline. Call directly now."
            : "No available helpers left. Call directly now.";
        clearOfferTimer();
        clearFallbackTimer();
        emit();
      } else if (next.status === "offered") {
        startOfferCountdown(next.offeredHelperId);
        emit();
      }
    } catch (err) {
      state.lastError = err?.message || "Failed to advance to next helper.";
      emit();
    } finally {
      advancingOffer = false;
    }
  }

  function handleAccepted(helperId) {
    clearOfferTimer();
    clearFallbackTimer();
    state.phase = "accepted";
    state.acceptedHelperId = helperId || state.offeredHelperId;
    state.shouldPromptCall = false;
    state.promptReason = null;
    emit();
  }

  function handleRequestSnapshot(doc) {
    if (!doc) return;
    state.request = doc;
    state.triedHelperIds = Array.isArray(doc.triedHelperIds) ? doc.triedHelperIds : state.triedHelperIds;
    state.distanceKm = doc.distanceKm ?? null;

    if (doc.status === "accepted") {
      handleAccepted(doc.acceptedHelperId);
      return;
    }

    if (doc.status === "cancelled") {
      cleanupSubscriptionsAndTimers();
      state.phase = "cancelled";
      state.offeredHelperId = null;
      state.acceptedHelperId = null;
      emit();
      return;
    }

    if (doc.status === "none") {
      clearOfferTimer();
      clearFallbackTimer();
      state.phase = "none";
      state.offeredHelperId = null;
      state.shouldPromptCall = true;
      state.promptReason = "No helpers available right now. Call directly.";
      emit();
      return;
    }

    if (doc.status === "declined" && state.phase === "active") {
      state.offeredHelperId = null;
      emit();
      advanceToNextHelper("declined");
      return;
    }

    if (doc.status === "offered" && state.phase === "active") {
      const helperChanged = doc.offeredHelperId !== state.offeredHelperId;
      state.offeredHelperId = doc.offeredHelperId;
      if (helperChanged || !offerTimer) {
        startOfferCountdown(doc.offeredHelperId);
      }
      emit();
    }
  }

  /**
   * Starts SOS immediately (resolving location and calling createRequest).
   */
  async function triggerSosNow() {
    if (state.phase === "active" || state.phase === "accepted") {
      return state.requestId;
    }

    clearVoiceTimer();
    state.lastError = null;
    state.shouldPromptCall = false;
    state.promptReason = null;

    try {
      const location = await getLocationCoords();
      const created = await backend.createRequest(location);

      state.requestId = created.id;
      state.offeredHelperId = created.offeredHelperId ?? null;
      state.acceptedHelperId = null;
      state.distanceKm = created.distanceKm ?? null;
      state.triedHelperIds = Array.isArray(created.triedHelperIds) ? created.triedHelperIds : [];

      if (created.status === "none") {
        state.phase = "none";
        state.shouldPromptCall = true;
        state.promptReason = "No helpers are currently available. Call directly now.";
        emit();
        return created.id;
      }

      state.phase = "active";
      startFallbackCountdown();
      startOfferCountdown(created.offeredHelperId);

      if (unsubscribeRequest) {
        unsubscribeRequest();
      }
      unsubscribeRequest = backend.watchRequest(
        created.id,
        handleRequestSnapshot,
        (err) => {
          state.lastError = err?.message || "Real-time request subscription error.";
          emit();
        }
      );

      emit();
      return created.id;
    } catch (err) {
      cleanupSubscriptionsAndTimers();
      state.phase = "error";
      state.lastError = err?.message || "Failed to send SOS request.";
      emit();
      throw err;
    }
  }

  /**
   * Starts the 5-second voice cancel countdown before firing triggerSosNow().
   */
  function triggerVoiceCountdown() {
    if (state.phase !== "idle" && state.phase !== "cancelled" && state.phase !== "none" && state.phase !== "error") {
      return false;
    }

    cleanupSubscriptionsAndTimers();
    state.requestId = null;
    state.request = null;
    state.offeredHelperId = null;
    state.acceptedHelperId = null;
    state.distanceKm = null;
    state.triedHelperIds = [];
    state.shouldPromptCall = false;
    state.promptReason = null;
    state.lastError = null;
    state.phase = "voice_countdown";
    state.voiceDeadlineAt = Date.now() + voiceCountdownMs;
    state.voiceRemainingMs = voiceCountdownMs;
    ensureTickTimer();

    voiceTimer = setTimeout(() => {
      clearVoiceTimer();
      triggerSosNow().catch(() => {});
    }, voiceCountdownMs);

    emit();
    return true;
  }

  /**
   * Cancels either the 5-second voice countdown or an active/accepted SOS request.
   */
  async function cancel() {
    const activeRequestId = state.requestId;
    const wasCountdown = state.phase === "voice_countdown";

    cleanupSubscriptionsAndTimers();

    if (wasCountdown || !activeRequestId) {
      state.phase = "cancelled";
      state.offeredHelperId = null;
      state.acceptedHelperId = null;
      state.shouldPromptCall = false;
      state.promptReason = null;
      emit();
      return { id: null, status: "cancelled" };
    }

    try {
      const res = await backend.cancelRequest(activeRequestId);
      state.phase = "cancelled";
      state.offeredHelperId = null;
      state.acceptedHelperId = null;
      state.shouldPromptCall = false;
      state.promptReason = null;
      emit();
      return res;
    } catch (err) {
      state.lastError = err?.message || "Failed to cancel SOS request.";
      emit();
      throw err;
    }
  }

  function reset() {
    cleanupSubscriptionsAndTimers();
    Object.assign(state, {
      phase: "idle",
      requestId: null,
      request: null,
      offeredHelperId: null,
      acceptedHelperId: null,
      distanceKm: null,
      triedHelperIds: [],
      voiceRemainingMs: 0,
      offerRemainingMs: 0,
      fallbackRemainingMs: 0,
      voiceDeadlineAt: null,
      offerDeadlineAt: null,
      fallbackDeadlineAt: null,
      shouldPromptCall: false,
      promptReason: null,
      lastError: null
    });
    emit();
  }

  return {
    getState: () => ({ ...state, triedHelperIds: [...state.triedHelperIds] }),
    triggerVoiceCountdown,
    triggerSosNow,
    cancel,
    reset,
    destroy: cleanupSubscriptionsAndTimers
  };
}
