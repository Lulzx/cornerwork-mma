/* Lets the site work with no signal. While there is a connection every file still comes from the network, so visitors
   always get the current version; the saved copies (put there by js/app.js) are used only when the network fails. */
const NAME = 'cornerwork', FONTS = /^https:\/\/fonts\.(googleapis|gstatic)\.com\//, cut = new Set(); // cut: pages opened from saved copies
const saved = (r, opt) => caches.open(NAME).then(c => c.match(r, opt)), keep = (key, r) => { if (r.ok && !r.redirected) { const copy = r.clone(); caches.open(NAME).then(c => c.put(key, copy)).catch(() => {}); } return r; };
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('fetch', e => {
  const r = e.request, here = r.url.startsWith(self.registration.scope); if (r.method !== 'GET' || !here && !FONTS.test(r.url)) return;
  if (r.mode === 'navigate') return e.respondWith((async () => {
    const page = new URL(r.url).pathname === new URL(self.registration.scope).pathname, stop = new AbortController();
    if (!page) return fetch(r);
    const late = setTimeout(() => stop.abort(), 4000); // a bar of signal that delivers nothing counts as none; dropping the request also keeps the next visit from queueing behind it
    try { const n = await fetch(r, { signal: stop.signal }); clearTimeout(late); return keep('./', n); } catch { clearTimeout(late); const c = await saved('./'); if (!c) return fetch(r); cut.add(e.resultingClientId); return c; }
  })());
  e.respondWith((async () => {
    if (!here || cut.has(e.clientId)) { const c = await saved(r); if (c) return c; } // one page never mixes old and new files
    try { const n = await fetch(r); return here ? keep(r, n) : n; } catch (err) { const c = await saved(r); if (c) return c; throw err; }
  })());
});
