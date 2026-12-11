import { lazy } from 'react';

const wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

/**
 * React.lazy with a retry, so one dropped chunk request does not take a view
 * down. The retry has to live here: React caches the first promise a lazy
 * component produces, so a rejection is permanent for that component and a
 * caller-side retry would only rethrow the cached error.
 */
export function lazyWithRetry(factory, { retries = 1, delayMs = 400 } = {}) {
  return lazy(async () => {
    let lastError;
    for (let attempt = 0; attempt <= retries; attempt += 1) {
      try {
        return await factory();
      } catch (err) {
        lastError = err;
        if (attempt < retries) await wait(delayMs);
      }
    }
    throw lastError;
  });
}

export default lazyWithRetry;
