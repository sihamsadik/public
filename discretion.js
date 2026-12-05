export const STORAGE_KEYS = {
  PIN: "alehulish_app_lock_pin",
  LOCKED: "alehulish_app_locked",
  NEUTRAL_NOTIF: "alehulish_neutral_notifications",
  NOTES: "alehulish_private_notes",
  SERVER_URL: "alehulish_server_url"
};

export const PRIVATE_RECORDING_DISCLAIMER =
  "Stored privately on this device only. Never uploaded or shared automatically. Court acceptance is not promised.";

export function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    keys: () => Array.from(map.keys())
  };
}

export function createDiscretionController(storage = null) {
  const store =
    storage ||
    (typeof globalThis.localStorage !== "undefined" ? globalThis.localStorage : createMemoryStorage());

  const recordings = [];

  function setPin(pin) {
    const clean = String(pin || "").trim();
    if (!/^\d{4,12}$/.test(clean)) {
      throw new Error("App Lock PIN must be 4 to 12 digits.");
    }
    store.setItem(STORAGE_KEYS.PIN, clean);
    store.setItem(STORAGE_KEYS.LOCKED, "false");
    return true;
  }

  function hasPin() {
    return Boolean(store.getItem(STORAGE_KEYS.PIN));
  }

  function isLocked() {
    return hasPin() && store.getItem(STORAGE_KEYS.LOCKED) === "true";
  }

  function lock() {
    if (!hasPin()) {
      throw new Error("Set a 4-12 digit PIN before locking the app.");
    }
    store.setItem(STORAGE_KEYS.LOCKED, "true");
    return true;
  }

  function unlock(pin) {
    const saved = store.getItem(STORAGE_KEYS.PIN);
    if (!saved) return true;
    if (String(pin || "").trim() !== saved) {
      return false;
    }
    store.setItem(STORAGE_KEYS.LOCKED, "false");
    return true;
  }

  function removePin() {
    store.removeItem(STORAGE_KEYS.PIN);
    store.removeItem(STORAGE_KEYS.LOCKED);
  }

  function setNeutralNotifications(enabled) {
    store.setItem(STORAGE_KEYS.NEUTRAL_NOTIF, enabled ? "true" : "false");
    return Boolean(enabled);
  }

  function getNeutralNotifications() {
    // Default ON for safety discretion
    const raw = store.getItem(STORAGE_KEYS.NEUTRAL_NOTIF);
    return raw === null ? true : raw === "true";
  }

  function formatNotificationPreview(kind = "checkin") {
    if (getNeutralNotifications()) {
      return {
        title: "Daily Reminder",
        body: kind === "lesson" ? "Scheduled reading update is ready." : "Check your evening calendar note."
      };
    }
    return {
      title: "Alehulish Safety",
      body: kind === "lesson" ? "New safety lesson ready." : "Check your safety status."
    };
  }

  function addPrivateRecording({ label, blobUrl = null, durationSec = 0, mode = "audio" }) {
    const entry = {
      id: `rec-${Date.now()}-${recordings.length + 1}`,
      label: label || `Private Note #${recordings.length + 1}`,
      createdAt: new Date().toISOString(),
      durationSec,
      mode,
      blobUrl,
      sharedAutomatically: false
    };
    recordings.unshift(entry);
    return entry;
  }

  function deleteRecording(id) {
    const idx = recordings.findIndex((r) => r.id === id);
    if (idx === -1) return false;
    const [removed] = recordings.splice(idx, 1);
    if (removed.blobUrl && typeof URL !== "undefined" && typeof URL.revokeObjectURL === "function") {
      try {
        URL.revokeObjectURL(removed.blobUrl);
      } catch {
        // Ignore revoke failures
      }
    }
    return true;
  }

  function listRecordings() {
    return recordings.map((r) => ({ ...r }));
  }

  function clearHistory() {
    const clearedKeys = [];
    for (const key of Object.values(STORAGE_KEYS)) {
      if (store.getItem(key) !== null) {
        store.removeItem(key);
        clearedKeys.push(key);
      }
    }
    const clearedRecordings = recordings.length;
    while (recordings.length > 0) {
      deleteRecording(recordings[0].id);
    }
    return {
      clearedKeys,
      clearedRecordings,
      clearedAt: new Date().toISOString()
    };
  }

  return {
    setPin,
    hasPin,
    isLocked,
    lock,
    unlock,
    removePin,
    setNeutralNotifications,
    getNeutralNotifications,
    formatNotificationPreview,
    addPrivateRecording,
    deleteRecording,
    listRecordings,
    clearHistory
  };
}
