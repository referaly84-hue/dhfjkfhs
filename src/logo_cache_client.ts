// Persistent device logo cache: CacheStorage (shared with /sw.js) + IndexedDB fallback + in-memory blob URLs

const CACHE_NAME = 'rpl-logos-v1';
const IDB_NAME = 'rpl_logo_cache_db';
const IDB_STORE = 'logos';

const memBlobUrls = new Map<string, string>();
const inflight = new Map<string, Promise<string | null>>();
const failedUrls = new Set<string>();

let idbPromise: Promise<IDBDatabase | null> | null = null;
let hydrated = false;

function normalizeLogoPath(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.startsWith('blob:') || trimmed.startsWith('data:')) return null;
  let path = trimmed;
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      if (parsed.origin !== window.location.origin) return null;
      path = parsed.pathname + parsed.search;
    } catch {
      return null;
    }
  }
  if (path.startsWith('/public/assets/')) {
    path = path.slice('/public'.length);
  }
  if (/secrets[^/]*\.json/i.test(path)) return null;
  if (path.startsWith('/assets/aistudio/') || path.startsWith('/logos/')) {
    return path;
  }
  return null;
}

function openLogoDb(): Promise<IDBDatabase | null> {
  if (idbPromise) return idbPromise;
  if (typeof indexedDB === 'undefined') {
    idbPromise = Promise.resolve(null);
    return idbPromise;
  }
  idbPromise = new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return idbPromise;
}

async function idbGet(key: string): Promise<Blob | null> {
  const db = await openLogoDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(key);
      req.onsuccess = () => resolve(req.result instanceof Blob ? req.result : null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbPut(key: string, blob: Blob): Promise<void> {
  const db = await openLogoDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(blob, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

function setMemBlob(path: string, blob: Blob): string {
  const existing = memBlobUrls.get(path);
  if (existing) return existing;
  const url = URL.createObjectURL(blob);
  memBlobUrls.set(path, url);
  return url;
}

async function readBlobFromDevice(path: string): Promise<Blob | null> {
  if (typeof caches !== 'undefined') {
    try {
      const cache = await caches.open(CACHE_NAME);
      const match = await cache.match(path);
      if (match && match.ok) {
        const blob = await match.blob();
        if (blob && blob.size > 0) return blob;
      }
    } catch {}
  }
  return idbGet(path);
}

async function saveToDevice(path: string, response: Response, blob: Blob): Promise<void> {
  if (typeof caches !== 'undefined') {
    try {
      const cache = await caches.open(CACHE_NAME);
      await cache.put(path, response);
      return;
    } catch {}
  }
  await idbPut(path, blob);
}

function ensureCached(rawUrl: string): Promise<string | null> {
  const path = normalizeLogoPath(rawUrl);
  if (!path) return Promise.resolve(null);
  const cached = memBlobUrls.get(path);
  if (cached) return Promise.resolve(cached);
  if (failedUrls.has(path)) return Promise.resolve(null);
  const active = inflight.get(path);
  if (active) return active;

  const task = (async () => {
    try {
      const deviceBlob = await readBlobFromDevice(path);
      if (deviceBlob) {
        return setMemBlob(path, deviceBlob);
      }
      const res = await fetch(path, { credentials: 'same-origin', cache: 'force-cache' });
      if (!res.ok) {
        failedUrls.add(path);
        return null;
      }
      const resClone = res.clone();
      const blob = await res.blob();
      if (!blob || blob.size === 0) return null;
      await saveToDevice(path, resClone, blob);
      return setMemBlob(path, blob);
    } catch {
      return null;
    } finally {
      inflight.delete(path);
    }
  })();

  inflight.set(path, task);
  return task;
}

function resolve(rawUrl: string): string {
  const path = normalizeLogoPath(rawUrl);
  if (!path) return rawUrl || '';
  const cached = memBlobUrls.get(path);
  if (cached) return cached;
  void ensureCached(path);
  return path;
}

function applyToImage(img: HTMLImageElement): void {
  const attrSrc = img.getAttribute('src') || '';
  if (!attrSrc || attrSrc.startsWith('blob:') || attrSrc.startsWith('data:')) return;
  const path = normalizeLogoPath(attrSrc);
  if (!path) return;
  const memUrl = memBlobUrls.get(path);
  if (memUrl) {
    if (img.src !== memUrl) {
      img.dataset.logoOrig = path;
      img.src = memUrl;
    }
    return;
  }
  void ensureCached(path).then((blobUrl) => {
    if (!blobUrl || !img.isConnected) return;
    const currentNorm = normalizeLogoPath(img.getAttribute('src') || '');
    if (currentNorm === path) {
      img.dataset.logoOrig = path;
      img.src = blobUrl;
    }
  });
}

function scanSubtree(root: ParentNode): void {
  if (root instanceof HTMLImageElement) {
    applyToImage(root);
    return;
  }
  const imgs = root.querySelectorAll?.('img');
  if (!imgs) return;
  for (let i = 0; i < imgs.length; i++) {
    applyToImage(imgs[i] as HTMLImageElement);
  }
}

async function hydrateFromDeviceCache(): Promise<void> {
  if (hydrated) return;
  hydrated = true;
  try {
    if (typeof caches !== 'undefined') {
      const cache = await caches.open(CACHE_NAME);
      const reqs = await cache.keys();
      for (const req of reqs) {
        const path = normalizeLogoPath(req.url);
        if (!path || memBlobUrls.has(path)) continue;
        try {
          const match = await cache.match(req);
          if (match && match.ok) {
            const blob = await match.blob();
            if (blob && blob.size > 0) setMemBlob(path, blob);
          }
        } catch {}
      }
    } else {
      const db = await openLogoDb();
      if (db) {
        await new Promise<void>((resolveDb) => {
          try {
            const tx = db.transaction(IDB_STORE, 'readonly');
            const cursorReq = tx.objectStore(IDB_STORE).openCursor();
            cursorReq.onsuccess = () => {
              const cursor = cursorReq.result;
              if (!cursor) {
                resolveDb();
                return;
              }
              const key = String(cursor.key || '');
              const val = cursor.value;
              if (key && val instanceof Blob && val.size > 0) {
                setMemBlob(key, val);
              }
              cursor.continue();
            };
            cursorReq.onerror = () => resolveDb();
          } catch {
            resolveDb();
          }
        });
      }
    }
    if (document.body) scanSubtree(document.body);
  } catch {}
}

async function warm(urls: string[]): Promise<void> {
  const unique = Array.from(
    new Set(urls.map((u) => normalizeLogoPath(u)).filter((u): u is string => !!u))
  ).filter((u) => !memBlobUrls.has(u) && !failedUrls.has(u));
  if (!unique.length) return;
  const concurrency = 3;
  let idx = 0;
  const worker = async () => {
    while (idx < unique.length) {
      const u = unique[idx++];
      await ensureCached(u);
    }
  };
  await Promise.all(Array.from({ length: Math.min(concurrency, unique.length) }, worker));
}

function initLogoCache(): void {
  (window as any).__RPL_LOGO_CACHE__ = {
    resolve,
    warm,
    has: (url: string) => {
      const p = normalizeLogoPath(url);
      return p ? memBlobUrls.has(p) : false;
    },
  };

  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {});
  }

  void hydrateFromDeviceCache();

  const startObserver = () => {
    if (!document.body) return;
    scanSubtree(document.body);
    const obs = new MutationObserver((mutations) => {
      for (let i = 0; i < mutations.length; i++) {
        const m = mutations[i];
        if (m.type === 'attributes' && m.target instanceof HTMLImageElement) {
          applyToImage(m.target);
        } else if (m.type === 'childList') {
          for (let j = 0; j < m.addedNodes.length; j++) {
            const node = m.addedNodes[j];
            if (node instanceof Element) scanSubtree(node);
          }
        }
      }
    });
    obs.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['src'],
    });
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', startObserver, { once: true });
  } else {
    startObserver();
  }
}

initLogoCache();
