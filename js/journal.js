/* The training record. It lives in this browser only: levels with their dates, a coach's corrections, sessions, and the questions
   taken to training. Links to and from a coach carry the data in the part of the address after #, which is never sent to a server.
   Everything read back, from storage, a file or a link, goes through clean(), and pages escape all text when they show it. */
const Journal = (() => {
  const KEY = 'cornerwork.book', LEVELS = [
    ['Never met it', 'You have not seen this one yet.'], ['Can recognise it', 'You can name it when somebody else does it.'], ['Can explain it', 'You can say why it works and what beats it.'],
    ['Can show it slowly', 'You can do every step with a partner who helps you.'], ['Can do it in drills', 'It works at normal speed when both of you know it is coming.'], ['Works against resistance', 'It works when your partner is trying to stop it, in a limited round.'],
    ['Works in sparring', 'You land it most weeks, on people of your own level.'], ['Can adapt it', 'You change it for the person, the position and how tired you are.']];
  const KINDS = ['Class', 'Drilling', 'Sparring', 'Grappling', 'On my own', 'Match'];
  const day = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5), date = (d, o = { day: 'numeric', month: 'short', year: 'numeric' }) => new Date(d * 864e5).toLocaleDateString('en-GB', { ...o, timeZone: 'UTC' });
  const obj = x => x && typeof x === 'object' && !Array.isArray(x) ? x : {}, arr = x => Array.isArray(x) ? x : [], text = (x, n) => typeof x === 'string' ? x.slice(0, n) : '', whole = (x, a, b) => Number.isInteger(x) && x >= a && x <= b, dated = d => whole(d, 10000, day() + 1), known = id => typeof id === 'string' && Object.hasOwn(MOVES, id);
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  function clean(x) {
    const b = { v: 1, lv: {}, coach: {}, log: [], plan: [] }; x = obj(x);
    for (const [id, h] of Object.entries(obj(x.lv))) if (known(id)) { const l = arr(h).filter(e => Array.isArray(e) && dated(e[0]) && whole(e[1], 0, 7)).map(e => [e[0], e[1]]).sort((p, q) => p[0] - q[0]); if (l.length) b.lv[id] = l; }
    for (const [id, h] of Object.entries(obj(x.coach))) if (known(id)) { const l = arr(h).filter(e => Array.isArray(e) && dated(e[0]) && (e[1] === null || whole(e[1], 0, 7))).map(e => [e[0], e[1], text(e[2], 400), text(e[3], 40)]).filter(e => e[1] !== null || e[2]).sort((p, q) => p[0] - q[0]); if (l.length) b.coach[id] = l; }
    for (const e of arr(x.log)) if (dated(obj(e).d)) b.log.push({ id: text(e.id, 20) || uid(), d: e.d, k: KINDS.includes(e.k) ? e.k : KINDS[0], f: whole(e.f, 1, 10) ? e.f : 5, x: text(e.x, 2000), ids: [...new Set(arr(e.ids).filter(known))].slice(0, 12) });
    for (const e of arr(x.plan)) { const q = text(obj(e).q, 400), a = text(obj(e).a, 120); if (q && dated(e.d)) b.plan.push({ id: text(e.id, 20) || uid(), a: /^[\w/.-]*$/.test(a) ? a : '', n: text(e.n, 80), q, d: e.d, done: dated(e.done) ? e.done : 0, x: text(e.x, 1000) }); }
    b.log.sort((p, q) => q.d - p.d); return b;
  }
  let book, saved = true; const read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
  { const was = read(KEY); book = clean(was); if (!was) for (const id of arr(read('cornerwork.learned'))) if (known(id)) book.lv[id] = [[day(), 3]]; } // the site used to have one mark, "learned"
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(book)); saved = true; } catch { saved = false; } return saved; };
  addEventListener('storage', e => { if (e.key === KEY) book = clean(read(KEY)); }); // two tabs do not overwrite each other
  const last = (o, id) => o[id] && o[id][o[id].length - 1], put = (o, id, e) => { const l = o[id] ||= []; if (l.length && l[l.length - 1][0] === e[0]) l.pop(); l.push(e); };
  const mine = id => { const e = last(book.lv, id); return e ? e[1] : 0; }, coach = id => last(book.coach, id) || null;
  const marked = id => { const l = book.coach[id]; if (!l) return null; for (let i = l.length; i--;) if (l[i][1] !== null) return l[i]; return null; };
  const level = id => { const c = marked(id), m = last(book.lv, id); return c && (!m || c[0] >= m[0]) ? c[1] : m ? m[1] : 0; }; // the coach's word counts until you change your own later
  const setLevel = (id, n) => { put(book.lv, id, [day(), n]); return save(); }, setCoach = (id, n, note, who, d = day()) => { put(book.coach, id, [d, n, text(note, 400), text(who, 40)]); return save(); };
  const ask = (q, n, a) => { if (!asked(q)) book.plan.unshift({ id: uid(), a, n, q: q.slice(0, 400), d: day(), done: 0, x: '' }); return save(); }, asked = q => book.plan.some(p => p.q === q && !p.done);
  const answer = (id, x) => { const p = book.plan.find(p => p.id === id); if (p) { p.done = day(); p.x = text(x, 1000); } return save(); }, drop = (list, id) => { book[list] = book[list].filter(e => e.id !== id); return save(); };
  const note = e => { book.log.unshift({ id: uid(), ...e }); book = clean(book); return save(); };
  const join = x => { const o = clean(x), merge = (a, b, k) => { const s = new Set(a.map(k)); return [...a, ...b.filter(e => !s.has(k(e)))]; }; for (const f of ['lv', 'coach']) for (const id in o[f]) book[f][id] = merge(book[f][id] || [], o[f][id], e => JSON.stringify(e)); book.log = merge(book.log, o.log, e => e.id); const mineP = new Map(book.plan.map(p => [p.id, p])); for (const p of o.plan) { const q = mineP.get(p.id); if (!q) book.plan.push(p); else if (p.done && !q.done) Object.assign(q, p); } book = clean(book); save(); return o; };
  // links: JSON as base64url
  const pack = o => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const unpack = s => { try { if (!/^[\w-]{4,20000}$/.test(s)) return null; const o = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)))); return obj(o); } catch { return null; } };
  const toCoach = name => pack({ n: name.slice(0, 40), l: Object.fromEntries(Object.keys(MOVES).map(id => [id, level(id)]).filter(e => e[1])) });
  const fromFighter = s => { const o = unpack(s); if (!o || !o.l) return null; const l = {}; for (const [id, n] of Object.entries(obj(o.l))) if (known(id) && whole(n, 0, 7)) l[id] = n; return { n: text(o.n, 40), l }; };
  const toFighter = (who, marks) => pack({ w: who.slice(0, 40), d: day(), c: marks }), fromCoach = s => { const o = unpack(s); if (!o || !Array.isArray(o.c)) return null; const d = dated(o.d) ? Math.min(o.d, day()) : day(); return { w: text(o.w, 40), d, c: o.c.filter(e => Array.isArray(e) && known(e[0]) && (e[1] === null || whole(e[1], 0, 7))).map(e => [e[0], e[1], text(e[2], 400)]).filter(e => e[1] !== null || e[2]) }; };
  return { LEVELS, KINDS, day, date, level, mine, coach, setLevel, setCoach, ask, asked, answer, drop, note, join, clean, toCoach, fromFighter, toFighter, fromCoach, get book() { return book; }, get ok() { return saved; }, met: () => Object.keys(MOVES).filter(id => level(id) > 0) };
})();
