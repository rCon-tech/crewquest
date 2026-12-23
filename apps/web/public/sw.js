/*
 * Keeps the home screen and the demo game playable with no signal. It saves only the files listed
 * here and the scripts, styles and fonts they use. Studio pages and real friends' games are never
 * saved.
 */
const CACHE = 'crewquest-offline';
const PAGES = ['/', '/play/demo', '/offline'];
const PACK = '/api/games/demo/pack';
const DATA = [PACK];
/** Where the demo crew's pictures are. Real friends' pictures are served from somewhere else. */
const PICTURES = '/crew/';
/** The saved list of every file the demo needs. Written after the files themselves. */
const LIST = '/saved-files.json';
/** How long to wait on a weak signal before using the saved copy. */
const PATIENCE_MS = 4000;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

let saving = null;

self.addEventListener('message', (event) => {
  if (event.data !== 'save-demo') return;
  // One save at a time, so two open tabs can't tidy away each other's files.
  saving ??= save()
    // Offline, or a file failed. What was saved before is untouched, and may still be complete.
    .catch(() => {})
    .then(isComplete)
    .catch(() => false)
    .finally(() => (saving = null));
  event.waitUntil(saving.then((ready) => event.ports[0].postMessage(ready)));
});

/**
 * Saves the live version. The order matters: new scripts first, then the pages that use them, then
 * the list, and only then are old files removed. Stopping part-way always leaves a playable set.
 */
async function save() {
  const cache = await caches.open(CACHE);
  const fresh = new Map();
  await Promise.all([...PAGES, ...DATA].map(async (url) => fresh.set(url, await download(url))));
  const { cast = [] } = await fresh.get(PACK).clone().json();
  const pictures = cast.flatMap((c) => (c.sprite ? [PICTURES + c.sprite.photo] : []));
  await Promise.all(pictures.map(async (url) => fresh.set(url, await download(url))));

  const assets = new Set();
  const addAsset = async (url) => {
    if (assets.has(url)) return;
    assets.add(url);
    let res = await cache.match(url, { ignoreVary: true });
    if (!res) {
      res = await download(url);
      await cache.put(url, res.clone());
    }
    // Styles name the font files.
    if (/\.css(\?|$)/.test(url)) await addAll(assetsIn(await res.text(), url));
  };
  const addAll = (urls) => Promise.all(urls.map(addAsset));
  for (const page of PAGES) await addAll(assetsIn(await fresh.get(page).clone().text(), page));

  for (const [url, res] of fresh) await cache.put(url, res);
  const files = [...fresh.keys(), ...assets];
  await cache.put(LIST, new Response(JSON.stringify(files)));

  const keep = new Set([...files, LIST].map(absolute));
  for (const old of await cache.keys()) if (!keep.has(old.url)) await cache.delete(old);
}

async function download(url) {
  const res = await fetch(url, { cache: 'no-cache' });
  // A redirect means something else answered, such as a sign-in page.
  if (!res.ok || res.redirected) throw new Error(`Couldn't save ${url}`);
  return res;
}

const absolute = (url) => new URL(url, self.location.origin).href;

/** The built files a page or stylesheet mentions, as paths on this site. */
function assetsIn(text, from) {
  const found = text.match(/\/_next\/static\/[^"'\\\s()<>]+/g) ?? [];
  const relative = /\.css(\?|$)/.test(from)
    ? [...text.matchAll(/url\(["']?(?!data:|https?:|\/|#)([^"')]+)["']?\)/g)].map((m) => m[1])
    : [];
  return [...found, ...relative].map((ref) => {
    const url = new URL(ref, absolute(from));
    return url.pathname + url.search;
  });
}

/** Whether every file on the list is still saved. Phones may clear storage when they run short. */
async function isComplete() {
  const cache = await caches.open(CACHE);
  const list = await cache.match(LIST);
  if (!list) return false;
  const found = await Promise.all(
    (await list.json()).map((url) => cache.match(url, { ignoreVary: true })),
  );
  return found.every(Boolean);
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (request.mode === 'navigate') {
    const page = PAGES.includes(url.pathname);
    event.respondWith(page ? liveOrSaved(request, url.pathname) : liveOrOfflinePage(request));
  } else if (DATA.includes(url.pathname) || url.pathname.startsWith(PICTURES)) {
    event.respondWith(liveOrSaved(request, url.pathname));
  } else if (url.pathname.startsWith('/_next/static/')) {
    // A built file never changes under the same name, so the saved copy is always right.
    event.respondWith(saved(url.pathname + url.search).then((res) => res ?? fetch(request)));
  }
});

async function saved(path) {
  const cache = await caches.open(CACHE);
  return cache.match(path, { ignoreVary: true });
}

async function liveOrSaved(request, path) {
  const live = fetch(request);
  const copy = await saved(path);
  if (!copy) return live;
  const tooSlow = new Promise((resolve) => setTimeout(resolve, PATIENCE_MS, copy));
  return Promise.race([live.catch(() => copy), tooSlow]);
}

async function liveOrOfflinePage(request) {
  try {
    return await fetch(request);
  } catch (error) {
    const page = await saved('/offline');
    if (page) return page;
    throw error;
  }
}
