/** JSON-backed local storage helpers and an expiring, request-deduplicating cache. */
const pendingCacheRequests = new Map();

function validateKey(key) {
  if (typeof key !== "string" || !key.trim()) {
    throw new TypeError("Storage key must be a non-empty string.");
  }
}

function getLocalStorage() {
  try {
    if (typeof window === "undefined" || !window.localStorage) {
      throw new Error("Local storage is unavailable.");
    }

    return window.localStorage;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`Local storage is unavailable: ${message}`);
  }
}

/** Read and parse a stored JSON value; return null when the key is absent. */
export function get(key) {
  validateKey(key);

  let serialized;
  try {
    serialized = getLocalStorage().getItem(key);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`Could not read local storage key "${key}": ${message}`);
  }

  if (serialized === null) {
    return null;
  }

  try {
    return JSON.parse(serialized);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    try {
      getLocalStorage().removeItem(key);
    } catch (removeError) {
      const removeMessage =
        removeError instanceof Error ? removeError.message : String(removeError);
      throw new Error(
        `Local storage key "${key}" contains malformed JSON and could not be removed: ${removeMessage}`,
      );
    }

    throw new Error(
      `Local storage key "${key}" contained malformed JSON and was removed: ${message}`,
    );
  }
}

/** Serialize and persist a value, throwing a descriptive error on failure. */
export function set(key, value) {
  validateKey(key);

  let serialized;
  try {
    serialized = JSON.stringify(value);
    if (typeof serialized !== "string") {
      throw new TypeError("Value cannot be represented as JSON.");
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`Could not serialize local storage key "${key}": ${message}`);
  }

  try {
    getLocalStorage().setItem(key, serialized);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(
      `Could not write local storage key "${key}" (storage may be full or unavailable): ${message}`,
    );
  }
}

/** Remove a value from local storage. */
export function remove(key) {
  validateKey(key);

  try {
    getLocalStorage().removeItem(key);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`Could not remove local storage key "${key}": ${message}`);
  }
}

function getCacheKey(key) {
  validateKey(key);
  return `cook-the-world:cache:${key}`;
}

function validateTtl(ttlMs) {
  if (!Number.isFinite(ttlMs) || ttlMs <= 0) {
    throw new TypeError("Cache expiry must be a positive number of milliseconds.");
  }
}

/** Return a cached value, remove expired entries, and report malformed entries. */
export function getCached(key) {
  const storageKey = getCacheKey(key);
  const entry = get(storageKey);

  if (entry === null) {
    return null;
  }

  if (
    !entry ||
    typeof entry !== "object" ||
    !Number.isFinite(entry.expiresAt) ||
    !Object.prototype.hasOwnProperty.call(entry, "value")
  ) {
    try {
      remove(storageKey);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      throw new Error(
        `Cache entry "${key}" is malformed and could not be removed: ${message}`,
      );
    }

    throw new Error(`Cache entry "${key}" was malformed and has been removed.`);
  }

  if (entry.expiresAt <= Date.now()) {
    remove(storageKey);
    return null;
  }

  return entry.value;
}

/** Store a value with a positive time-to-live in milliseconds. */
export function setCached(key, value, ttlMs) {
  validateTtl(ttlMs);
  set(getCacheKey(key), { value, expiresAt: Date.now() + ttlMs });
}

/** Remove a cached value. */
export function removeCached(key) {
  remove(getCacheKey(key));
}

/** Reuse cached data or share one in-flight fetch while refreshing the cache. */
export async function getOrFetchCached(key, ttlMs, fetcher) {
  getCacheKey(key);
  validateTtl(ttlMs);
  if (typeof fetcher !== "function") {
    throw new TypeError("Cache fetcher must be a function.");
  }

  try {
    const cached = getCached(key);
    if (cached !== null) {
      return cached;
    }
  } catch (error) {
    // Cache storage is optional, so report its failure and continue to the source.
    console.warn(`Cache read failed for "${key}"; fetching fresh data.`, error);
  }

  const pendingRequest = pendingCacheRequests.get(key);
  if (pendingRequest) {
    return pendingRequest;
  }

  const request = (async () => {
    const value = await fetcher();
    if (value !== null && value !== undefined) {
      try {
        setCached(key, value, ttlMs);
      } catch (error) {
        // A cache write failure must not discard a successful API response.
        console.warn(
          `Cache write failed for "${key}"; returning fresh data.`,
          error,
        );
      }
    }

    return value;
  })();
  pendingCacheRequests.set(key, request);

  try {
    return await request;
  } finally {
    if (pendingCacheRequests.get(key) === request) {
      pendingCacheRequests.delete(key);
    }
  }
}
