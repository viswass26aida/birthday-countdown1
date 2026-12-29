/* ==========================================================================
   LOCAL STORAGE & INDEXEDDB PERSISTENCE LAYER
   Large uploaded photos live in IndexedDB so they never overflow localStorage.
   ========================================================================== */

(function (ns) {
  const KEYS = {
    config: "bday_universe_config_v1",
    schedule: "bday_universe_schedule_v1",
    rsvps: "bday_universe_rsvps_v1",
    wishes: "bday_universe_wishes_v1",
    likes: "bday_universe_likes_v1",
    poll: "bday_universe_poll_v1",
    myVote: "bday_universe_my_vote_v1"
  };

  function safeGet(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function safeSet(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (_) {
      return false;
    }
  }

  /* IndexedDB wrapper for uploaded photos */
  const DB_NAME = "BirthdayUniversePhotosDB";
  const STORE_NAME = "photos";
  let dbPromise = null;

  function openDB() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      if (!window.indexedDB) {
        reject(new Error("IndexedDB unavailable"));
        return;
      }
      const req = window.indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: "id" });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return dbPromise;
  }

  async function getAllUploadedPhotos() {
    try {
      const db = await openDB();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, "readonly");
        const req = tx.objectStore(STORE_NAME).getAll();
        req.onsuccess = () => resolve((req.result || []).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)));
        req.onerror = () => reject(req.error);
      });
    } catch (_) {
      return [];
    }
  }

  async function saveUploadedPhoto(photoObj) {
    try {
      const db = await openDB();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, "readwrite");
        tx.objectStore(STORE_NAME).put(photoObj);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => reject(tx.error);
      });
    } catch (_) {
      return false;
    }
  }

  async function deleteUploadedPhoto(id) {
    try {
      const db = await openDB();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, "readwrite");
        tx.objectStore(STORE_NAME).delete(id);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => reject(tx.error);
      });
    } catch (_) {
      return false;
    }
  }

  async function clearUploadedPhotos() {
    try {
      const db = await openDB();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, "readwrite");
        tx.objectStore(STORE_NAME).clear();
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => reject(tx.error);
      });
    } catch (_) {
      return false;
    }
  }

  ns.Storage = {
    KEYS,
    getConfig: () => {
      const saved = safeGet(KEYS.config, null);
      if (!saved) return structuredCloneCompat(ns.DEFAULT_CONFIG);
      return {
        ...structuredCloneCompat(ns.DEFAULT_CONFIG),
        ...saved,
        universe: {
          ...ns.DEFAULT_CONFIG.universe,
          ...(saved.universe || {})
        }
      };
    },
    saveConfig: (cfg) => safeSet(KEYS.config, cfg),

    getSchedule: () => safeGet(KEYS.schedule, structuredCloneCompat(ns.STARTER_SCHEDULE)),
    saveSchedule: (list) => safeSet(KEYS.schedule, list),

    getRsvps: () => safeGet(KEYS.rsvps, []),
    saveRsvps: (list) => safeSet(KEYS.rsvps, list),

    getWishes: () => safeGet(KEYS.wishes, structuredCloneCompat(ns.STARTER_WISHES)),
    saveWishes: (list) => safeSet(KEYS.wishes, list),

    getLikes: () => safeGet(KEYS.likes, { memories: {}, wishes: {} }),
    saveLikes: (likes) => safeSet(KEYS.likes, likes),

    getPoll: () => safeGet(KEYS.poll, structuredCloneCompat(ns.POLL_OPTIONS)),
    savePoll: (poll) => safeSet(KEYS.poll, poll),

    getMyVote: () => safeGet(KEYS.myVote, null),
    saveMyVote: (id) => safeSet(KEYS.myVote, id),

    getAllUploadedPhotos,
    saveUploadedPhoto,
    deleteUploadedPhoto,
    clearUploadedPhotos,

    clearAll: async () => {
      Object.values(KEYS).forEach((k) => {
        try { localStorage.removeItem(k); } catch (_) {}
      });
      await clearUploadedPhotos();
    }
  };

  function structuredCloneCompat(obj) {
    return JSON.parse(JSON.stringify(obj));
  }
})(window.BirthdayApp);
