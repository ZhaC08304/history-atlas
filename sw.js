// Keeps the last map you opened so it still opens with no connection.
// Online, the published copy always comes first. The saved copy is only for when that fails or is slow.
const CACHE = 'history-atlas';
const SAVE = ['./', 'florence/', 'florence/manifest.webmanifest', 'florence/icon-192.png', 'florence/icon-512.png', 'offline.js'];
const SLOW = 4000; // ms to wait for the network before showing the saved copy

const keyFor = url => { const u = new URL(url); return u.origin + u.pathname.replace(/\/index\.html$/, '/'); };

self.addEventListener('install', e => e.waitUntil((async () => {
  const cache = await caches.open(CACHE);
  await cache.addAll(SAVE.map(p => new Request(p, {cache: 'no-cache'})));
  await self.skipWaiting();
})()));

self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || !r.url.startsWith(self.registration.scope)) return;
  const saved = caches.open(CACHE).then(c => c.match(keyFor(r.url)));
  const fresh = download(r);
  e.respondWith(answer(r, saved, fresh));
  e.waitUntil(tellIfNewer(e, saved, fresh));
});

// 'no-cache' asks the server whether the file changed, instead of trusting the browser's ten-minute-old copy.
async function download(r) {
  const res = await fetch(r, {cache: 'no-cache'});
  if (res.status >= 500) throw new Error('server error ' + res.status);
  if (res.ok) {
    await res.clone().blob(); // a download cut off halfway fails here and never replaces the saved copy
    const cache = await caches.open(CACHE);
    await cache.put(keyFor(r.url), res.clone()).catch(() => {});
  }
  return res;
}

async function answer(r, saved, fresh) {
  const old = await saved;
  if (!old) return fresh.catch(err => {
    // offline at .../florence, without the slash the server would have added
    if (r.mode === 'navigate' && !/\/$|\.\w+$/.test(new URL(r.url).pathname)) return Response.redirect(keyFor(r.url) + '/');
    throw err;
  });
  const copy = old.clone();
  const slow = new Promise(ok => setTimeout(ok, SLOW));
  return Promise.race([fresh, slow]).then(res => { if (res) return res; r.usedSaved = true; return copy; }, () => copy);
}

// Slow connection: the saved map is already on screen, so say when a newer one has finished downloading.
async function tellIfNewer(e, saved, fresh) {
  const [old, res] = await Promise.all([saved, fresh.then(x => x.clone()).catch(() => null)]);
  if (!old || !res || !res.ok || !e.request.usedSaved || e.request.mode !== 'navigate') return;
  if (await old.text() === await res.text()) return;
  const page = await self.clients.get(e.resultingClientId);
  if (page) page.postMessage('newer-map');
}
