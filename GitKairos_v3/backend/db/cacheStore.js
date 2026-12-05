/**
 * Data Layer: commit-metadata cache.
 * Stores only commit metadata (SHA, time, message, counts, file extensions). Never source code.
 *
 * - Public data is kept in memory and mirrored to cache.json (atomic write, mode 0600, debounced).
 * - Private-repo data (persist: false) lives in memory only and is never written to disk.
 * - Entries are capped and expire. Stale entries stay readable so refreshes can be incremental.
 * - Swap this module for a MongoDB-backed one with the same four methods to match the synopsis.
 */
const fs = require('fs');
const path = require('path');

const CACHE_FILE = path.join(__dirname, 'cache.json');
const MAX_ENTRIES = 200;
const DEFAULT_TTL_MS = 10 * 60 * 1000;
const MAX_STALE_MS = 24 * 60 * 60 * 1000;

class MetadataCacheStore {
  constructor() {
    this.store = new Map();
    this.saveTimer = null;
    this._load();
  }

  _load() {
    try {
      if (!fs.existsSync(CACHE_FILE)) return;
      const raw = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8'));
      Object.entries(raw).forEach(([key, entry]) => {
        if (entry && typeof entry.timestamp === 'number') this.store.set(key, { ...entry, persist: true });
      });
    } catch {
      this.store.clear();
    }
  }

  _scheduleSave() {
    if (this.saveTimer) return;
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null;
      try {
        const persistable = {};
        for (const [key, entry] of this.store) if (entry.persist) persistable[key] = { data: entry.data, timestamp: entry.timestamp };
        const tmp = `${CACHE_FILE}.tmp`;
        fs.writeFileSync(tmp, JSON.stringify(persistable), { mode: 0o600 });
        fs.renameSync(tmp, CACHE_FILE);
      } catch {
        // read-only file system: memory cache still works
      }
    }, 1500);
    this.saveTimer.unref();
  }

  /** Returns { data, fresh } or null. A stale entry is returned with fresh = false. */
  get(key, ttlMs = DEFAULT_TTL_MS) {
    const entry = this.store.get(key);
    if (!entry) return null;
    const age = Date.now() - entry.timestamp;
    if (age > MAX_STALE_MS) {
      this.store.delete(key);
      return null;
    }
    return { data: entry.data, fresh: age <= ttlMs };
  }

  set(key, data, { persist = true } = {}) {
    this.store.set(key, { data, timestamp: Date.now(), persist });
    while (this.store.size > MAX_ENTRIES) this.store.delete(this.store.keys().next().value);
    if (persist) this._scheduleSave();
  }

  delete(key) {
    this.store.delete(key);
    this._scheduleSave();
  }

  /** Counts only. Cache keys can contain user and repository names, so they are never listed. */
  stats() {
    return { entries: this.store.size, storageMode: 'local-json-cache' };
  }
}

module.exports = new MetadataCacheStore();
