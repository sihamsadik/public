import { matchesVoiceTrigger } from "./sos-flow.js";

export function getSpeechRecognitionSupport() {
  const RecognitionCtor =
    typeof window !== "undefined"
      ? window.SpeechRecognition || window.webkitSpeechRecognition
      : null;

  const isSecure = typeof window !== "undefined" ? Boolean(window.isSecureContext) : false;

  if (!RecognitionCtor) {
    return {
      supported: false,
      isSecure,
      reason: "Web Speech API is not supported in this browser. Use the simulated phrase button."
    };
  }

  if (!isSecure) {
    return {
      supported: true,
      isSecure: false,
      reason: "Microphone access requires localhost or HTTPS. Use localhost or the simulated phrase button."
    };
  }

  return { supported: true, isSecure: true, reason: null, RecognitionCtor };
}

export function createVoiceSosListener({
  phrase = "help me",
  onPhraseDetected,
  onTranscript,
  onStatusChange
}) {
  let enabled = false;
  let recognition = null;
  let restartTimer = null;
  let lastTriggerAt = 0;

  function setStatus(status, detail = "") {
    if (onStatusChange) {
      onStatusChange({ enabled, status, detail });
    }
  }

  function clearRestartTimer() {
    if (restartTimer) {
      clearTimeout(restartTimer);
      restartTimer = null;
    }
  }

  function triggerIfMatched(transcript) {
    if (!matchesVoiceTrigger(transcript, phrase)) return false;
    const now = Date.now();
    // Prevent duplicate triggers from interim + final transcripts of the same utterance
    if (now - lastTriggerAt < 5_000) return false;
    lastTriggerAt = now;
    if (onPhraseDetected) {
      onPhraseDetected(transcript);
    }
    return true;
  }

  function startSession() {
    const support = getSpeechRecognitionSupport();
    if (!support.supported) {
      enabled = false;
      setStatus("unsupported", support.reason);
      return false;
    }
    if (!support.isSecure) {
      enabled = false;
      setStatus("insecure_origin", support.reason);
      return false;
    }

    try {
      recognition = new support.RecognitionCtor();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = "en-US";

      recognition.onstart = () => {
        setStatus("listening", `Listening for "${phrase}"...`);
      };

      recognition.onresult = (event) => {
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const transcript = event.results[i][0]?.transcript || "";
          if (onTranscript && transcript.trim()) {
            onTranscript(transcript.trim(), event.results[i].isFinal);
          }
          if (triggerIfMatched(transcript)) {
            break;
          }
        }
      };

      recognition.onerror = (event) => {
        const code = event?.error || "unknown";
        if (code === "not-allowed" || code === "service-not-allowed") {
          enabled = false;
          clearRestartTimer();
          setStatus("blocked", "Microphone permission denied. Enable mic access or use Simulated Voice.");
          return;
        }
        if (code === "no-speech" || code === "aborted") {
          return;
        }
        setStatus("error", `Speech recognition error: ${code}`);
      };

      recognition.onend = () => {
        if (!enabled) {
          setStatus("off", "Voice SOS is off.");
          return;
        }
        clearRestartTimer();
        restartTimer = setTimeout(() => {
          if (enabled) startSession();
        }, 250);
      };

      recognition.start();
      return true;
    } catch (err) {
      enabled = false;
      setStatus("error", err?.message || "Could not start SpeechRecognition.");
      return false;
    }
  }

  function start() {
    if (enabled) return true;
    enabled = true;
    return startSession();
  }

  function stop() {
    enabled = false;
    clearRestartTimer();
    if (recognition) {
      try {
        recognition.onend = null;
        recognition.stop();
      } catch {
        // Ignore stop errors if already stopped
      }
      recognition = null;
    }
    setStatus("off", "Voice SOS is off.");
  }

  function simulatePhrase(spokenText = phrase) {
    if (onTranscript) {
      onTranscript(spokenText, true);
    }
    if (onPhraseDetected) {
      lastTriggerAt = Date.now();
      onPhraseDetected(spokenText);
    }
  }

  return {
    start,
    stop,
    simulatePhrase,
    isEnabled: () => enabled
  };
}
