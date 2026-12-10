// Pure framework-free in-memory LRU + in-flight deduplication + pluggable L2 adapter
class LRUCache {
  constructor(maxEntries = 500) {
    this.maxEntries = maxEntries;
    this.map = new Map();
  }

  get(key) {
    const entry = this.map.get(key);
    if (!entry) return null;
    if (entry.expiresAt && Date.now() > entry.expiresAt) {
      this.map.delete(key);
      return null;
    }
    this.map.delete(key);
    this.map.set(key, entry);
    return entry.value;
  }

  set(key, value, ttlMs) {
    if (this.map.has(key)) {
      this.map.delete(key);
    } else if (this.map.size >= this.maxEntries) {
      const oldestKey = this.map.keys().next().value;
      if (oldestKey !== undefined) this.map.delete(oldestKey);
    }
    this.map.set(key, {
      value,
      expiresAt: ttlMs ? Date.now() + ttlMs : 0
    });
  }

  has(key) {
    return this.get(key) !== null;
  }
}

const memoryCaches = {
  movie: new LRUCache(600),
  analysis: new LRUCache(400),
  search: new LRUCache(300),
  og: new LRUCache(100)
};

const inFlight = new Map();
let l2Adapter = null;

function setL2Adapter(adapter) {
  l2Adapter = adapter;
}

async function getCached(namespace, key) {
  const mem = memoryCaches[namespace];
  if (mem) {
    const hit = mem.get(key);
    if (hit !== null) return hit;
  }
  if (l2Adapter && typeof l2Adapter.get === 'function') {
    const l2Hit = await l2Adapter.get(namespace, key);
    if (l2Hit !== null && mem) {
      mem.set(key, l2Hit, 60 * 60 * 1000);
    }
    return l2Hit;
  }
  return null;
}

async function setCached(namespace, key, value, ttlMs) {
  const mem = memoryCaches[namespace];
  if (mem) {
    mem.set(key, value, ttlMs);
  }
  if (l2Adapter && typeof l2Adapter.set === 'function') {
    await l2Adapter.set(namespace, key, value, ttlMs);
  }
}

function dedupe(key, fn) {
  if (inFlight.has(key)) {
    return inFlight.get(key);
  }
  const promise = Promise.resolve()
    .then(fn)
    .finally(() => {
      inFlight.delete(key);
    });
  inFlight.set(key, promise);
  return promise;
}

const TTL = {
  MOVIE_MS: 7 * 24 * 60 * 60 * 1000,    // 7 days
  ANALYSIS_MS: 24 * 60 * 60 * 1000,     // 24 hours
  SEARCH_MS: 6 * 60 * 60 * 1000,        // 6 hours
  OG_MS: 24 * 60 * 60 * 1000            // 24 hours
};

module.exports = {
  LRUCache,
  memoryCaches,
  setL2Adapter,
  getCached,
  setCached,
  dedupe,
  TTL
};
