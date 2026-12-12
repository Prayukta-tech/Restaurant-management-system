const lockQueues = new Map();

/**
 * In-process async mutex keyed by resource identifier.
 * Provides zero-infrastructure concurrency serialization when Redis is unavailable locally.
 */
export async function withLock(key, fn) {
  const prev = lockQueues.get(key) || Promise.resolve();
  let release;
  const current = new Promise((resolve) => {
    release = resolve;
  });
  const chained = prev.then(() => current, () => current);
  lockQueues.set(key, chained);

  await prev;
  try {
    return await fn();
  } finally {
    release();
    if (lockQueues.get(key) === chained) {
      lockQueues.delete(key);
    }
  }
}
