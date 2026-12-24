/* Serves the site under lulzx.com/mma/ as well as at the root of its workers.dev address. Files found at the address asked
   for are sent without running this; it only handles addresses that start with /mma, by looking the file up without that part. */
const BASE = '/mma';
export default {
  async fetch(request, env) {
    const url = new URL(request.url), under = url.pathname.startsWith(BASE + '/');
    if (url.pathname === BASE) { url.pathname = BASE + '/'; return Response.redirect(url.href, 301); } // the page's relative links need the slash
    if (under) url.pathname = url.pathname.slice(BASE.length);
    const r = await env.ASSETS.fetch(new Request(url, request)), to = r.headers.get('Location');
    if (!under || !to || !to.startsWith('/')) return r;
    const moved = new Response(r.body, r); moved.headers.set('Location', BASE + to); return moved; // e.g. index.html to ./
  }
};
