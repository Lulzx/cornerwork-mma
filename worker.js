/* The site lives at the root of mma.lulzx.com. Files found at the address asked for are sent without running this; it sends
   the earlier address, lulzx.com/mma, to the new one. Browsers carry the part after # across by themselves. */
export default {
  async fetch(request, env) {
    const url = new URL(request.url), old = url.pathname.match(/^\/mma(?:\/(.*))?$/);
    if (!old) return env.ASSETS.fetch(request);
    const to = new URL('https://mma.lulzx.com/'); to.pathname = '/' + (old[1] || ''); to.search = url.search;
    return Response.redirect(to.href, 302);
  }
};
