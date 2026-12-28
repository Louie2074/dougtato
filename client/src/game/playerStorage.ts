export const mobileSettingsKey = 'dougtato.mobile';

const syncedKeys = [
  'dougtato.controls', 'dougtato.music', 'dougtato.sfx', 'dougtato.shake',
  'dougtato.numbers', 'dougtato.reducedEffects', 'dougtato.hero',
  'dougtato.bests.v1', 'dougtato.collection.v1', 'dougtato.checkpoint.v1', mobileSettingsKey,
] as const;
type Key = typeof syncedKeys[number];
type Values = Partial<Record<Key, string | null>>;
type RemoteStorage = {
  read(): Promise<Values>;
  write(values: Values): Promise<void>;
};

const legacyOwner = 'dougtato.cloud.legacy-owner';
export function createPlayerCache(storage: Storage, userId: string, remote: RemoteStorage) {
  const cacheKey = 'dougtato.cloud.' + userId;
  let values: Values = {};
  let pending: Values = {};
  let flushing: Promise<void> | undefined;

  try {
    const saved = JSON.parse(storage.getItem(cacheKey) ?? '{}');
    values = saved.values ?? {};
    pending = saved.pending ?? {};
  } catch { /* The cloud copy can still be loaded. */ }

  function persist() {
    try { storage.setItem(cacheKey, JSON.stringify({ values, pending })); }
    catch { /* Cloud writes can still complete when browser storage is full. */ }
  }

  async function load() {
    const cloud = await remote.read();
    const owner = storage.getItem(legacyOwner);
    for (const key of syncedKeys) {
      if (Object.hasOwn(pending, key)) continue;
      if (Object.hasOwn(cloud, key)) values[key] = cloud[key];
      // The original guest data owner can also claim mobile settings added after their first sign-in.
      else if (!owner || (key === mobileSettingsKey && owner === userId && !Object.hasOwn(values, key))) {
        const legacy = storage.getItem(key);
        if (legacy !== null) values[key] = pending[key] = legacy;
      }
    }
    persist();
    if (!owner) {
      try { storage.setItem(legacyOwner, userId); } catch { /* Browser storage is unavailable. */ }
    }
  }

  function flush() {
    return flushing ??= (async () => {
      while (Object.keys(pending).length) {
        const batch = { ...pending };
        await remote.write(batch);
        for (const key of syncedKeys) {
          if (pending[key] === batch[key]) delete pending[key];
        }
        persist();
      }
    })().finally(() => { flushing = undefined; });
  }

  return {
    load,
    flush,
    get(key: string) {
      if (syncedKeys.includes(key as Key)) return values[key as Key] ?? null;
      return storage.getItem(cacheKey + ':' + key);
    },
    set(key: string, value: string | null) {
      if (syncedKeys.includes(key as Key)) {
        const dataKey = key as Key;
        if (values[dataKey] === value) return;
        values[dataKey] = pending[dataKey] = value;
        persist();
      } else if (value !== null) storage.setItem(cacheKey + ':' + key, value);
      else storage.removeItem(cacheKey + ':' + key);
    },
  };
}

let account: ReturnType<typeof createPlayerCache> | undefined;
let syncTimer: ReturnType<typeof setTimeout> | undefined;
let onSyncError: (failed: boolean) => void;
let retryDelay = 1000;

function scheduleSync(delay: number) {
  if (!account || syncTimer !== undefined) return;
  syncTimer = setTimeout(() => {
    syncTimer = undefined;
    void account!.flush().then(() => {
      retryDelay = 1000;
      onSyncError(false);
    }, () => {
      onSyncError(true);
      scheduleSync(retryDelay);
      retryDelay = Math.min(retryDelay * 2, 30000);
    });
  }, delay);
}

export async function usePlayerStorage(userId: string, remote: RemoteStorage, syncStatus: (failed: boolean) => void) {
  const cache = createPlayerCache(localStorage, userId, remote);
  await cache.load();
  account = cache;
  onSyncError = syncStatus;
  const syncNow = () => {
    clearTimeout(syncTimer);
    syncTimer = undefined;
    scheduleSync(0);
  };
  window.addEventListener('online', syncNow);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) syncNow();
  });
  syncNow();
}

export const flushPlayerStorage = () => account?.flush();

export function readStored(key: string) {
  return account ? account.get(key) : localStorage.getItem(key);
}

export function writeStored(key: string, value: string | null) {
  if (account) {
    account.set(key, value);
    scheduleSync(250);
  } else if (value === null) localStorage.removeItem(key);
  else localStorage.setItem(key, value);
}
