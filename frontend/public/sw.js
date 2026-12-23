// Offline support. Page: network first, so new deploys show up right away.
// /assets/ files have hashed names and never change. Models: cached copy now, refresh in background.
const CACHE = 'hide-and-seek-v1';
const NETWORK_TIMEOUT_MS = 4000;

// Everything a match needs. Models added to the game later are cached on first use.
const FILES = [
  '/manifest.webmanifest',
  '/icons/icon-192.png',
  '/voices/male.mp3',
  '/voices/female.mp3',
  '/voices/seeker-male.mp3',
  '/voices/seeker-female.mp3',
  '/models/character.glb',
  '/models/animations.glb',
  '/models/people/boy.glb',
  '/models/people/girl.glb',
  '/models/people/tattoo.glb',
  '/models/people/jeans.glb',
  '/models/people/hoodie.glb',
  '/models/people/shirt.glb',
  '/models/people/formal.glb',
  '/models/people/sweater.glb',
  '/models/old_indian_village_house.glb',
  '/models/house_driveway.glb',
  '/models/old_village_house.glb',
  '/models/loly_ploy_village_house_free.glb',
  '/models/anime_nature_tree_01.glb',
  '/models/jabami_anime_tree_v1.glb',
  '/models/jabami_anime_tree_v2.glb',
  '/models/tree_low_poly_lowpoly.glb',
  '/models/animals/dog.glb',
  '/models/animals/cat.glb',
  '/models/animals/cat-sitting.glb',
  '/models/animals/chicken.glb',
  '/models/animals/quail.glb',
  '/models/animals/rat.glb',
];

/** Stores the page only once its scripts and styles are stored too, then drops old builds. */
async function savePage(response) {
  const cache = await caches.open(CACHE);
  const html = await response.clone().text();
  const assets = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map((m) => m[1]);
  for (const url of assets) {
    if (!(await cache.match(url))) await cache.add(url);
  }
  await cache.put('/', response);
  for (const request of await cache.keys()) {
    const { pathname } = new URL(request.url);
    if (pathname.startsWith('/assets/') && !assets.includes(pathname)) await cache.delete(request);
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const page = await fetch('/', { cache: 'no-cache' });
      if (!page.ok) throw new Error(`Page request failed: ${page.status}`);
      await savePage(page);
      const cache = await caches.open(CACHE);
      await Promise.allSettled(FILES.map((url) => cache.add(url)));
      await self.skipWaiting();
    })()
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(names.filter((name) => name !== CACHE).map((name) => caches.delete(name)));
      await self.clients.claim();
    })()
  );
});

async function openPage(event) {
  const network = fetch(event.request).then((response) => {
    if (response.ok) event.waitUntil(savePage(response.clone()).catch(() => {}));
    return response;
  });
  const cached = await caches.match('/');
  if (!cached) return network;
  const timeout = new Promise((resolve) => setTimeout(resolve, NETWORK_TIMEOUT_MS, cached));
  return Promise.race([network.catch(() => cached), timeout]);
}

async function cachedThenRefresh(event, refresh) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(event.request);
  if (cached && !refresh) return cached;
  const network = fetch(event.request).then(async (response) => {
    if (response.ok) await cache.put(event.request, response.clone());
    return response;
  });
  if (!cached) return network;
  event.waitUntil(network.catch(() => {}));
  return cached;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);

  if (request.mode === 'navigate' && url.origin === location.origin) {
    event.respondWith(openPage(event));
  } else if (url.origin === location.origin && url.pathname.startsWith('/assets/')) {
    event.respondWith(cachedThenRefresh(event, false));
  } else if (url.origin === location.origin && /^\/(models|icons|voices)\//.test(url.pathname)) {
    event.respondWith(cachedThenRefresh(event, true));
  } else if (/^fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) {
    event.respondWith(cachedThenRefresh(event, false));
  }
});
