{
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const main = $('#main'), all = Object.values(MOVES), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const style = Object.fromEntries(STYLES.map(s => [s.id, s])), LEVEL = { 1: 'Beginner', 2: 'Intermediate', 3: 'Advanced' };
const has = id => Object.hasOwn(MOVES, id), placeName = id => id === 'finish' ? 'The finish' : MOVES[id].n;
const low = n => n.startsWith('Thai') ? n : n[0].toLowerCase() + n.slice(1); // a name in the middle of a sentence
const PLAN = PATH.flatMap(p => p.ids);

/* what this visitor has marked as learned, kept in their browser */
const learned = new Set((() => { try { return JSON.parse(localStorage.getItem('cornerwork.learned')) || []; } catch { return []; } })());
const keep = () => { try { localStorage.setItem('cornerwork.learned', JSON.stringify([...learned])); } catch {} };

/* ---------- drawing loop ---------- */
let views = [], queue = [], clock = 0, last = 0, arrived = false;
addEventListener('DOMContentLoaded', () => { arrived = true; }); // the 3D files are the last scripts; the page works as text until they are in
function size(cv) { const r = Math.min(devicePixelRatio || 1, 2), w = Math.round(cv.clientWidth * r), h = Math.round(cv.clientHeight * r); if (w && (cv.width !== w || cv.height !== h)) { cv.width = w; cv.height = h; } }
const still = m => { // the most telling moment of a move
  const i = m.keys.findIndex(k => k.hit);
  if (m.p === 'submission') return m.total;
  if (i >= 0) return m.marks[i].b + Math.min(90, m.keys[i].h - 5);
  if (m.p === 'takedown') return m.marks[Math.max(1, m.keys.length - 2)].b;
  return m.marks[m.p === 'position' ? (m.id === 'stance' ? 0 : 1) : Math.max(1, m.keys.length - 2)].b;
};
Rig.still = still; // tools/pictures.js draws the same moment
const simple = /figures=simple/.test(location.search); // the plain mannequins have no ready-made pictures, so those are drawn on the spot
const pic = (id, map) => simple ? `<canvas data-m="${id}" aria-hidden="true"></canvas>` : `<span class="pict" data-m="${id}"><img ${arrived ? '' : 'data-'}src="img/${id}${map ? '-map' : ''}.webp" width="${map ? 300 : 520}" height="${map ? 200 : 390}" alt="" loading="lazy" decoding="async"></span>`;
const shot = (cv, m, t = still(m)) => { if (!arrived) return; size(cv); Rig.prepare(m); Rig.draw(cv, { clip: m, t, az: m.cam[0], el: m.cam[1] }); };
const seen = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { seen.unobserve(e.target); queue.push(e.target); } }), { rootMargin: '300px' });
// until the 3D files are in, only pictures about to be seen are fetched, so they do not hold the fighters up
const load = i => { if (i.dataset.src) { i.src = i.dataset.src; delete i.dataset.src; } }, close = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { close.unobserve(e.target); load(e.target); } }), { rootMargin: '150px' });
addEventListener('DOMContentLoaded', () => $$('img[data-src]').forEach(load));
function thumbs(root) {
  $$('img[data-src]', root).forEach(i => close.observe(i));
  $$('[data-m]', root).forEach(el => {
    if (el.dataset.wired) return; el.dataset.wired = 1; // some pages ask twice
    const cv = simple ? el : document.createElement('canvas'), host = el.closest('a,button'), m = MOVES[el.dataset.m];
    if (simple) seen.observe(el);
    if (!host || calm) return;
    let v; // pointing at a picture plays the move on top of it
    const on = () => {
      if (v || !Rig.ready()) return;
      v = { cv, clip: m, t: 0, az: m.cam[0], el: m.cam[1], speed: 1, play: true, onframe: () => m.fix && el.classList.add('live') };
      if (!simple) el.append(cv);
      views.push(v);
    };
    const off = () => {
      if (!v) return;
      views = views.filter(x => x !== v); v = null;
      if (simple) shot(cv, m); else { cv.remove(); el.classList.remove('live'); }
    };
    host.addEventListener('pointerenter', e => e.pointerType === 'mouse' && on()); host.addEventListener('pointerleave', off);
    host.addEventListener('focus', () => host.matches(':focus-visible') && on()); host.addEventListener('blur', off);
  });
}
function tick(now) { requestAnimationFrame(tick); frame(now); } // the next frame is booked first, so an error in one never stops the rest
function frame(now) {
  const dt = Math.min(60, now - last || 16); last = now; clock += dt / 1000;
  if (!arrived) { if (views[0]) Rig.prepare(views[0].clip, 8); return; } // use the wait to work out the first animation
  if ((views.length || queue.length) && !Rig.warm(12)) return; // build the fighters a little per frame; the page stays usable and its pictures stand in
  for (const end = now + (views.some(v => !v.clip.fix) ? 1 : 7); queue.length;) { // thumbnails share a few milliseconds of each frame
    const cv = queue[0]; if (cv.isConnected) { const m = MOVES[cv.dataset.m]; if (!Rig.prepare(m, Math.max(1, end - performance.now()))) break; shot(cv, m); cv.dataset.drawn = 1; }
    queue.shift(); if (performance.now() > end) break;
  }
  for (const v of views) {
    if (!v.cv.isConnected) continue; const r = v.cv.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) continue;
    if (!v.clip.fix) { v.dirty = true; if (!Rig.prepare(v.clip, 11)) { v.onframe && v.onframe(v); continue; } } // work out body contact before the first frame
    if (v.play) { const was = v.t; v.t = v.wait ? v.wait(was, dt) : was + dt * v.speed; if (v.sound && v.t !== was) Sound.play(v.clip, was, v.t, v.speed); if (v.t > v.clip.total + 500) { v.t = 0; v.onloop && v.onloop(v); } }
    if (v.to) { const k = 1 - Math.exp(-dt / 90); v.az += (v.to.az - v.az) * k; v.el += (v.to.el - v.el) * k; if (Math.abs(v.to.az - v.az) + Math.abs(v.to.el - v.el) < .2) v.to = null; v.dirty = true; }
    if (!v.play && !v.dirty && calm) continue; v.dirty = false;
    if (v.near) { // closer in, the camera follows what matters: the blow or the hold, otherwise the hands and necks
      const asp = v.cv.clientWidth / v.cv.clientHeight || 1, k = calm ? 1 : 1 - Math.exp(-dt / 110); v.zoom += (v.near - v.zoom) * k; if (Math.abs(v.near - v.zoom) < .003) v.zoom = v.near; else v.dirty = true;
      const { A, B, s } = Rig.state(v.clip, v.t), hit = s.k.hit, at = hit ? (hit[0] === 'a' ? A : B)[hit.slice(2)] : [0, 1, 2].map(x => (A.neck[x] + B.neck[x] + A.lw[x] + A.rw[x]) / 4), c = Rig.frame(v.clip, ...v.clip.cam, asp).c;
      v.poi = v.poi ? v.poi.map((p, x) => p + (at[x] - p) * (calm ? 1 : 1 - Math.exp(-dt / 180))) : at; const w = Math.min(1, (1 - v.zoom) * 1.9); v.focus = c.map((p, x) => p + (v.poi[x] - p) * w);
    }
    size(v.cv); v.clock = calm ? 0 : clock; // the figures fade across the loop point rather than snapping back
    v.alpha = v.play ? Math.min(1, Math.max(0, (v.clip.total + 500 - v.t) / 220), v.t / 160 + .05) : 1;
    const drawn = Rig.draw(v.cv, v); if (drawn === 'later') { v.dirty = true; break; } // no graphics just now: what is on screen stays
    if (!drawn) { v.cv.replaceWith(Object.assign(document.createElement('p'), { textContent: 'This browser cannot draw the 3D figures. The written steps still cover the whole move.', className: 'lead' })); views = views.filter(x => x !== v); break; }
    if (v.cv.classList.contains('wait')) { v.cv.classList.remove('wait'); v.cv.style.background = ''; }
    v.onframe && v.onframe(v);
  }
}
addEventListener('resize', () => { $$('canvas[data-m]').forEach(cv => { if (cv.dataset.drawn && !queue.includes(cv)) queue.push(cv); }); views.forEach(v => v.dirty = true); });

const passed = new Set((() => { try { return JSON.parse(localStorage.getItem('cornerwork.checked')) || []; } catch { return []; } })()); // guides whose questions were all answered right
const mix = a => a.map(x => [Math.random(), x]).sort((x, y) => x[0] - y[0]).map(x => x[1]);
/* What each quiz question is waiting for: [times right in a row, the day it is due]. A miss comes back in the next quiz, then
   1, 3, 7, 21 and 60 days later for as long as it is answered right. A question right the first time waits a week. */
const memo = (() => { try { const m = JSON.parse(localStorage.getItem('cornerwork.recall')); return Object.fromEntries(Object.entries(m || {}).filter(([, v]) => Array.isArray(v) && v.every(Number.isFinite))); } catch { return {}; } })(), GAPS = [0, 1, 3, 7, 21, 60];
const today = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5), due = key => !!memo[key] && memo[key][1] <= today(), slipped = key => due(key) && memo[key][0] < 3;
const recall = (key, ok) => { const was = memo[key], n = !ok ? 0 : !was ? 3 : due(key) ? Math.min(was[0] + 1, 5) : was[0]; if (!ok || !was || due(key)) memo[key] = [n, today() + GAPS[n]]; try { localStorage.setItem('cornerwork.recall', JSON.stringify(memo)); } catch {} };
// ten questions: those missed before, then those due again, then new ones, then whatever comes due soonest. No two share a subject
const draw = items => { const had = new Set(), rank = ({ key }) => slipped(key) ? 0 : due(key) ? 1 : !memo[key] ? 2 : 3 + memo[key][1] / 1e6; return mix(mix(items).sort((a, b) => rank(a) - rank(b)).filter(x => !had.has(x.of) && had.add(x.of)).slice(0, 10)); };
const owed = pre => { const n = Object.keys(memo).filter(k => k.startsWith(pre) && slipped(k)).length; return n ? ` ${n === 1 ? 'One you missed is' : n + ' you missed are'} ready to try again.` : ''; };
const before = key => slipped(key) ? ' You missed this one before.' : '';
// one question with its answers; `done` hears whether the choice was right
function pose(host, [q, right, wrong, , why], more, done) {
  const h = host.id === 'one' ? 'h2' : 'h3'; // one level below the heading it sits under
  host.innerHTML = `<${h} id="q-${host.id}">${q}</${h}><div class="opts" role="group" aria-labelledby="q-${host.id}">${mix([right, ...wrong]).map(o => `<button>${o}</button>`).join('')}</div><div class="why" role="status"></div>`;
  $$('button', host).forEach(b => b.onclick = () => {
    const ok = b.textContent === right; $$('.opts button', host).forEach(x => { x.disabled = true; if (x.textContent === right) x.classList.add('yes'); else if (x === b) x.classList.add('no'); });
    $('.why', host).innerHTML = `<p><strong>${ok ? 'Right.' : 'Not quite.'}</strong> ${why}</p>${more}`; done(ok);
  });
}
const card = (id, why) => { const m = MOVES[id]; return `<a class="card" href="#${id}">${learned.has(id) ? '<span class="done">Learned</span>' : ''}${pic(id)}<div><h3>${m.n}</h3>${why ? `<p>${why}</p>` : `<small>${m.p === 'position' ? 'Position' : style[m.d].n} · ${LEVEL[m.lv]}</small>`}</div></a>`; };

/* ---------- stage: canvas, orbit, transport ---------- */
const ICON = { play: '<svg viewBox="0 0 18 18"><path d="M3 1l13 8-13 8z"/></svg>', pause: '<svg viewBox="0 0 18 18"><path d="M3 1h4v16H3zM11 1h4v16h-4z"/></svg>', prev: '<svg viewBox="0 0 18 18"><path d="M2 1h3v16H2zM16 1v16L6 9z"/></svg>', next: '<svg viewBox="0 0 18 18"><path d="M13 1h3v16h-3zM2 1l10 8-10 8z"/></svg>' };
const stageHTML = label => `<div class="stage"><canvas id="stage" role="img" aria-label="${label}" tabindex="0"></canvas><span class="hint">Drag to look around</span><div class="aid"><button class="tool" id="guided" aria-pressed="false">Step by step</button><span class="near"><button class="tool" id="nearer" aria-label="Closer">+</button><button class="tool" id="further" aria-label="Further away" disabled>−</button></span></div><p class="cap" aria-hidden="true"></p>
  <div class="scrub"><input id="scrub" type="range" min="0" max="1000" value="0" aria-label="Position in the animation"><span id="ticks"></span></div>
  <div class="tools"><button class="tool" id="prev" aria-label="Previous step">${ICON.prev}</button><button class="tool big" id="toggle" aria-label="Pause">${ICON.pause}</button><button class="tool" id="next" aria-label="Next step">${ICON.next}</button>
  ${[['1', 'Full'], ['.5', '½'], ['.2', '⅕']].map(([v, n]) => `<button class="tool" data-speed="${v}" aria-label="${n} speed" aria-pressed="${v === '1'}">${v === '1' ? '1×' : n + '×'}</button>`).join('')}
  <button class="tool" data-angle="0" aria-label="Reset view">Reset</button><button class="tool" data-angle="top">Above</button><button class="tool" data-angle="back">Behind</button>
  <button class="tool" id="sound" aria-pressed="false">Sound</button><button class="tool" id="mirror" aria-pressed="false">Mirror</button><button class="tool" id="solo" aria-pressed="false">Red only</button></div></div>`;
const voice = window.speechSynthesis; let said = null; // said: what is being spoken now
const speak = (t, rate = 1.1) => {
  if (!Sound.on || !voice) return; hush(); const u = said = new SpeechSynthesisUtterance(t), en = voice.getVoices().filter(v => /^en/i.test(v.lang)); u.lang = 'en-US'; u.rate = rate;
  const v = en.find(v => v.default) || en.find(v => v.localService) || en[0]; if (v) u.voice = v; u.onend = u.onerror = () => { if (said === u) said = null; }; voice.speak(u); // a voice stored on the device also works with no signal
};
const hush = () => { said = null; if (voice) voice.cancel(); };
// keeps a phone's screen on while the open page asks for it: during rounds, and while a move is being read out
let lock = null, asking = false, need = null, touched = Date.now();
const light = async () => {
  if (!need || !need()) { if (lock) lock.release().catch(() => {}); lock = null; return; }
  if (lock || asking || document.hidden) return; asking = true;
  try { const l = await navigator.wakeLock.request('screen'); if (!need || !need()) l.release(); else { lock = l; l.onrelease = () => { if (lock === l) lock = null; }; } } catch {} // not every browser can, and a low battery may refuse
  asking = false;
};
document.addEventListener('visibilitychange', light); for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => { touched = Date.now(); }, { passive: true, capture: true });
let guided = false; // stays on from one move to the next
function stage(clip, onstep) {
  const cv = $('#stage'), scrub = $('#scrub'), v = { cv, clip, t: 0, az: clip.cam[0], el: clip.cam[1], zoom: 1, near: 1, speed: 1, play: !calm, dirty: true, sound: true };
  if (!simple && MOVES[clip.id] === clip) { const far = a => Rig.frame(clip, ...clip.cam, a).d; cv.classList.add('wait'); cv.style.background = `var(--mat) url(img/${clip.id}.webp) center/auto ${100 * far(4 / 3) / far(cv.clientWidth / cv.clientHeight || 4 / 3)}% no-repeat`; } // the ready-made picture, at the size the camera will draw it, until the first frame is ready
  let step = -1, read = 0, told = -1; const marks = () => v.clip.keys.map((k, i) => ({ k, i })).filter(x => x.k.t);
  const tell = () => { light(); const k = v.clip.keys[step]; if (k && k.t && told !== step) speak(plain(`${k.t}. ${k.x || ''}`), 1); };
  const setPlay = p => { v.play = p; if (p) v.pick = null; v.dirty = true; if (v.wait) { if (p) tell(); else { hush(); light(); } } const b = $('#toggle'); b.innerHTML = p ? ICON.pause : ICON.play; b.setAttribute('aria-label', p ? 'Pause' : 'Play'); };
  const ticks = () => { $('#ticks').innerHTML = marks().map(({ i }) => { const p = v.clip.marks[i].b / v.clip.total; return `<i style="left:calc(9px + (100% - 18px) * ${p.toFixed(4)})"></i>`; }).join(''); };
  v.go = i => { v.pick = i; const m = v.clip.marks[i]; v.t = Math.max(0, Math.min(m.b + 1, m.c - .5)); setPlay(false); }; // stay inside the step even when it has no hold
  const jump = d => { const ms = marks(), cur = ms.findIndex(x => x.i >= step), n = (Math.max(0, cur) + d + ms.length) % ms.length; v.go(ms[n].i); };
  v.onframe = () => {
    if (document.activeElement !== scrub || v.play) scrub.value = Math.min(1000, v.t / v.clip.total * 1000);
    let i = 0; const ks = v.clip.keys; while (i < ks.length - 1 && v.t >= v.clip.marks[i].c) i++; while (i < ks.length - 1 && !ks[i].t) i++; while (i && !ks[i].t) i--;
    if (v.pick == null && !v.wait) for (let q = i; q-- > 0;) if (ks[q].say && v.t < v.clip.marks[q].c + ks[q].say) { i = q; break; } // time to read about a blow that is already over
    if (i !== step) { step = i; read = 0; if (v.wait && v.play) tell(); const c = $('.cap'); if (c) c.innerHTML = onstep && ks[i].t ? `<b>${ks[i].t}</b> ${ks[i].x || ''}` : ''; onstep && onstep(i, ks[i]); } // on a phone the caption keeps the words beside the picture
  };
  v.load = c => { v.clip = c; v.t = 0; v.az = c.cam[0]; v.el = c.cam[1]; v.to = null; v.poi = null; closer(1); step = -1; ticks(); setPlay(!calm); };
  const closer = z => { v.near = Math.max(.3, Math.min(1, z)); v.dirty = true; $('#nearer').disabled = v.near <= .3; $('#further').disabled = v.near >= 1; };
  $('#nearer').onclick = () => closer(v.near * .7); $('#further').onclick = () => closer(v.near / .7 > .95 ? 1 : v.near / .7);
  cv.onwheel = e => { if (e.ctrlKey) { e.preventDefault(); closer(v.near * Math.exp(e.deltaY * .01)); } }; // a pinch on a trackpad arrives as ctrl and wheel; plain scrolling still scrolls the page
  scrub.oninput = () => { v.pick = null; setPlay(false); v.t = scrub.value / 1000 * v.clip.total; };
  $('#toggle').onclick = () => setPlay(!v.play); $('#prev').onclick = () => jump(-1); $('#next').onclick = () => jump(1);
  $$('[data-speed]').forEach(b => b.onclick = () => { v.speed = +b.dataset.speed; if (v.wait) guide(false); $$('[data-speed]').forEach(x => x.setAttribute('aria-pressed', x === b)); if (!v.play) setPlay(true); });
  // step by step: half speed, and each pose is held until its words have had time to be read, and have been said if the sound is on
  const wait = (was, dt) => {
    const k = v.clip.keys[step], to = was + dt * .5; if (!k || !k.t) return to; if (was < 1) told = -1; read += dt;
    const m = v.clip.marks[step], stop = Math.max(0, Math.min(m.b + 1, m.c - .5)); if (told === step || to < stop) return to;
    const need = 700 + 270 * `${k.t} ${k.x || ''}`.split(/\s+/).length; if (read < need || said && read < need * 3) return Math.max(was, stop); // a voice that never reports back must not hold it for ever
    told = step; return to;
  };
  const guide = on => { guided = on; v.wait = on ? wait : null; read = 0; told = -1; if (on) need = () => v.wait && v.play && Date.now() - touched < 6e5; else hush(); light(); $('#guided').setAttribute('aria-pressed', on); $$('[data-speed]').forEach(x => x.setAttribute('aria-pressed', !on && +x.dataset.speed === v.speed)); };
  $('#guided').hidden = !onstep; // the counter quiz has no words to follow
  if (onstep) { $('#guided').onclick = () => { guide(!guided); if (guided) { v.t = 0; step = -1; } setPlay(true); if (guided) v.onframe(); }; if (guided) guide(true); }
  $$('[data-angle]').forEach(b => b.onclick = () => { const [az, el] = v.clip.cam; if (b.dataset.angle === '0') closer(1); v.to = { 0: { az, el }, top: { az, el: 82 }, back: { az: az + 180, el: Math.max(el, 12) } }[b.dataset.angle]; });
  for (const f of ['mirror', 'solo']) $('#' + f).onclick = e => { v[f] = !v[f]; v.dirty = true; e.currentTarget.setAttribute('aria-pressed', v[f]); };
  const snd = $('#sound'); snd.onclick = () => Sound.toggle(); Sound.listen(() => { snd.setAttribute('aria-pressed', Sound.on && !Sound.blocked); if (v.wait && !Sound.on) hush(); });
  let drag = null, pinch = 0; const fingers = new Map(), span = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]) || 1; };
  cv.onpointerdown = e => { fingers.set(e.pointerId, [e.clientX, e.clientY]); if (fingers.size === 2) { pinch = span() * v.near; drag = null; } else drag = [e.clientX, e.clientY]; v.to = null; cv.setPointerCapture(e.pointerId); const h = $('.hint'); h && h.remove(); };
  cv.onpointermove = e => { if (fingers.has(e.pointerId)) fingers.set(e.pointerId, [e.clientX, e.clientY]); if (fingers.size === 2) return closer(pinch / span()); if (!drag) return; v.az -= (e.clientX - drag[0]) * .5 * (v.mirror ? -1 : 1); v.el = Math.max(-2, Math.min(88, v.el + (e.clientY - drag[1]) * .35)); drag = [e.clientX, e.clientY]; v.dirty = true; };
  cv.onpointerup = cv.onpointercancel = e => { fingers.delete(e.pointerId); drag = null; };
  cv.onkeydown = e => { const a = { ArrowLeft: () => jump(-1), ArrowRight: () => jump(1), ' ': () => setPlay(!v.play), ArrowUp: () => v.el = Math.min(88, v.el + 8), ArrowDown: () => v.el = Math.max(-2, v.el - 8), '+': () => $('#nearer').click(), '=': () => $('#nearer').click(), '-': () => $('#further').click() }[e.key]; if (a) { e.preventDefault(); a(); v.dirty = true; } };
  ticks(); setPlay(v.play); if (clip.marks) v.onframe(); views.push(v); return v; // the first step's words are there before the first frame is
}

/* ---------- pages ---------- */
function home() {
  const reel = ['highkick', 'double', 'cross', 'hipthrow', 'armbar', 'backkick', 'knee', 'triangle'];
  const todo = PLAN.find(id => !learned.has(id));
  main.innerHTML = `<section class="band on-yellow hero"><div class="say"><h1 tabindex="-1">See how every move works, and what beats it</h1>
    <p class="lead">${all.length} positions, strikes, takedowns and submissions from the eight arts behind modern MMA. Turn each one around, slow it down and step through it.</p>
    <div class="go">${todo ? `<a class="btn solid" href="#${todo}">${learned.size ? 'Continue: ' + MOVES[todo].n : 'Start with the stance'}</a>` : ''}<a class="btn" href="#moves">Browse all moves</a></div></div>
    <div class="pic"><canvas id="reel"${simple ? '' : ' class="wait"'} role="img" aria-label="Two animated fighters demonstrating moves"></canvas><div class="now"><button id="hush"></button><a id="now" href="#highkick"></a></div></div></section>
  <section class="band"><div class="head"><h2>Eight arts, one sport</h2><p>Each brings something the others lack, and each has to change once the rules allow everything.</p></div>
    <div class="styles">${STYLES.map(s => `<a href="#style-${s.id}">${pic(s.show)}<div><h3>${s.n}</h3><p>${s.line}</p></div></a>`).join('')}</div></section>
  <section class="band tint"><div class="head"><h2>Where every exchange begins</h2><p>Know the ten positions first. Every technique starts in one and ends in another.</p></div>
    <div class="row" tabindex="0" role="group" aria-label="Positions">${all.filter(m => m.p === 'position').map(m => card(m.id)).join('')}</div>
    <div class="go"><a class="btn solid" href="#positions">Open the position map</a></div></section>
  <section class="band"><div class="head"><h2>A ten-week order to learn it in</h2><p>Defence comes early on purpose. Mark moves as learned and your progress stays in this browser.</p></div>
    <ol class="path">${PATH.map(p => { const n = p.ids.filter(i => learned.has(i)).length; return `<li><div><h3>${p.n}</h3><small>${p.w}</small></div><div class="links">${p.ids.map(i => `<a class="chip ${learned.has(i) ? 'got' : ''}" href="#${i}">${MOVES[i].n}</a>`).join('')}</div><div><div class="bar"><i style="width:${n / p.ids.length * 100}%"></i></div><small>${n} of ${p.ids.length} learned</small></div></li>`; }).join('')}</ol></section>
  <section class="band tint"><div class="head"><h2>Know the sport, not just the moves</h2><p>Short guides to the rules, scoring, tactics, training and staying healthy.</p></div>
    <div class="grid">${['how-fights-work', 'scoring', 'defence', 'ground', 'problems', 'solo', 'health', 'first-months'].map(id => guideCard(guide[id])).join('')}</div>
    <div class="go"><a class="btn solid" href="#guides">See all ${GUIDES.length} guides</a><a class="btn" href="#glossary">Open the glossary</a></div></section>
  <section class="band blue"><div class="two three"><div><h2>Put strikes together</h2><p class="lead">Queue up punches, kicks and a takedown, then watch them flow as one sequence.</p><div class="go"><a class="btn" style="border-color:#fff" href="#combos">Build a combination</a></div></div>
    <div><h2>Train rounds</h2><p class="lead">A bell, a clock and a voice calling combinations while you shadow-box or hit a bag.</p><div class="go"><a class="btn" style="border-color:#fff" href="#rounds">Set up your rounds</a></div></div>
    <div><h2>Name the counter</h2><p class="lead">Watch the attack and pick the answer before your opponent does.${owed('c:')}</p><div class="go"><a class="btn" style="border-color:#fff" href="#quiz">Take the quiz</a></div></div></div></section>`;
  let i = 0; const label = () => { $('#now').textContent = 'Now showing: ' + MOVES[reel[i]].n; $('#now').href = '#' + reel[i]; }; label();
  const m = MOVES[reel[0]], v = { cv: $('#reel'), clip: m, t: calm || !arrived ? still(m) : 0, az: m.cam[0], el: m.cam[1], speed: .8, play: !calm, dirty: true, sound: true, get zoom() { return innerWidth > 640 ? 1.04 : 1; }, get shift() { return innerWidth > 640 ? [.22, 0] : null; } };
  const hush = $('#hush'), say = () => { hush.textContent = Sound.blocked ? 'Tap for sound' : Sound.on ? 'Sound on' : 'Sound off'; hush.setAttribute('aria-label', Sound.on && !Sound.blocked ? 'Turn sound off' : 'Turn sound on'); }; hush.onclick = () => Sound.toggle(); Sound.listen(say);
  v.onloop = () => { i = (i + 1) % reel.length; v.clip = MOVES[reel[i]]; [v.az, v.el] = v.clip.cam; label(); }; views.push(v);
}

const filter = { p: '', d: '', lv: '', q: '' }; let refine = false;
function library(d) {
  if (!refine) Object.assign(filter, { p: '', lv: '', q: '' }); refine = false; // old filters must not empty a page opened from a link
  filter.d = d || ''; const s = style[d];
  main.innerHTML = `<section class="band on-yellow"><h1 tabindex="-1">${s ? s.n : 'All moves'}</h1><p class="lead">${s ? s.line : `${matchMedia('(hover:hover)').matches ? 'Point at a card to play it. Open it' : 'Open a card'} for the full animation, steps, mistakes and counters.`}</p>
    ${s ? `<div class="about"><div><h2>What it brings to MMA</h2><p>${s.wins}</p></div><div><h2>What it has to add</h2><p>${s.needs}</p></div></div>` : ''}
    <div class="filters"><div class="find"><input id="q" type="search" placeholder="Search, for example choke or knee" aria-label="Search moves" value="${filter.q.replace(/"/g, '&quot;')}">
      <select id="d" aria-label="Martial art"><option value="">Every art</option>${STYLES.map(x => `<option value="${x.id}" ${x.id === d ? 'selected' : ''}>${x.n}</option>`).join('')}</select>
      <select id="lv" aria-label="Level"><option value="">Every level</option>${[1, 2, 3].map(l => `<option value="${l}" ${filter.lv == l ? 'selected' : ''}>${LEVEL[l]}</option>`).join('')}</select></div>
      <div class="links" role="group" aria-label="Type of move"><button class="chip" data-p="">Everything</button>${Object.entries(PHASES).map(([k, n]) => `<button class="chip" data-p="${k}">${n}</button>`).join('')}</div></div></section>
  <section class="band"><h2 class="quiet">Results</h2><p class="count" id="count" role="status"></p><div class="grid" id="grid"></div></section>`;
  const show = () => {
    $$('[data-p]').forEach(b => b.setAttribute('aria-pressed', b.dataset.p === filter.p)); const q = filter.q.trim().toLowerCase();
    const hit = all.filter(m => (!filter.p || m.p === filter.p) && (!filter.d || m.d === filter.d) && (!filter.lv || m.lv == filter.lv) && q.split(/\s+/).every(w => [m.n, m.aka, m.sum, style[m.d].n, PHASES[m.p]].join(' ').toLowerCase().includes(w)));
    $('#count').textContent = hit.length ? `${hit.length} ${hit.length === 1 ? 'move' : 'moves'}` : 'Nothing matches. Try fewer filters or another word.';
    $('#grid').innerHTML = hit.map(m => card(m.id)).join(''); thumbs($('#grid'));
  };
  $('#q').oninput = e => { filter.q = e.target.value; show(); }; $('#lv').onchange = e => { filter.lv = e.target.value; show(); };
  $('#d').onchange = e => { refine = true; location.hash = e.target.value ? 'style-' + e.target.value : 'moves'; };
  $$('[data-p]').forEach(b => b.onclick = () => { filter.p = b.dataset.p; show(); }); show();
}

function detail(m) {
  const after = PLAN.includes(m.id) && PLAN[PLAN.indexOf(m.id) + 1];
  const pos = m.p === 'position', steps = m.keys.map((k, i) => ({ k, i })).filter(x => x.k.t);
  main.innerHTML = `<section class="band on-yellow"><div class="meta"><a href="#style-${m.d}">${style[m.d].n}</a><span>${PHASES[m.p]}</span><span>${LEVEL[m.lv]}</span>${pos ? '' : `<span>Starts in <a href="#${m.from}">${placeName(m.from)}</a></span><span>Ends in ${m.to === 'finish' ? 'a finish' : `<a href="#${m.to}">${placeName(m.to)}</a>`}</span>`}</div>
    <h1 tabindex="-1">${m.n}</h1>${m.aka ? `<p>Also called ${m.aka}</p>` : ''}<p class="lead">${m.sum}</p>
    <div class="play">${stageHTML('Animation of ' + m.n + '. Arrow keys step, space plays or pauses.')}<div><ol class="steps">${steps.map(({ k, i }) => `<li><button data-i="${i}"><b>${k.t}</b>${k.x}</button></li>`).join('')}</ol>
    <div class="go"><button class="btn" id="learn"></button>${after ? `<a class="btn" href="#${after}">Next in the plan: ${MOVES[after].n}</a>` : ''}</div></div></div></section>
  <section class="band"><div class="two"><div><h2>What makes it work</h2><ul>${m.good.map(x => `<li>${x}</li>`).join('')}</ul></div><div><h2>Common mistakes</h2><ul>${m.bad.map(x => `<li>${x}</li>`).join('')}</ul></div></div>${m.note ? `<p class="note">${m.note}</p>` : ''}</section>
  <section class="band tint"><div class="head"><h2>Use it and practise it</h2><p>New to partner work? Go slowly and agree how hard first.</p></div><div class="use">${['When to use it', 'On your own', 'With a partner'].map((h, i) => `<div><h3>${h}</h3><p>${PRACTICE[m.id][i]}</p></div>`).join('')}</div>
    ${GUIDES.some(g => g.see.includes(m.id)) ? `<h3 class="more">Read about it</h3><div class="links">${GUIDES.filter(g => g.see.includes(m.id)).map(g => `<a class="chip" href="#guide-${g.id}">${g.n}</a>`).join('')}</div>` : ''}</section>
  <section class="band blue"><div class="head"><h2>${pos ? 'What to watch for' : 'What beats it'}</h2><p>Blue’s best answers. Open one to see it from the other side.</p></div><div class="grid">${m.ctr.map(([id, why]) => card(id, why)).join('')}</div></section>
  <section class="band"><div class="head"><h2>Where to go next</h2><p>${pos ? 'Moves that start here or flow from it.' : 'What tends to open up straight after.'}</p></div><div class="grid">${m.next.filter(id => id !== m.id).map(id => card(id)).join('')}</div></section>`;
  const v = stage(m, i => $$('.steps button').forEach(b => +b.dataset.i === i ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current')));
  $$('.steps button').forEach(b => b.onclick = () => { v.go(+b.dataset.i); if (innerWidth <= 900) $('.stage').scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' }); });
  const btn = $('#learn'), txt = () => { const on = learned.has(m.id); btn.textContent = on ? 'Learned. Undo?' : 'Mark as learned'; btn.classList.toggle('solid', !on); }; txt();
  btn.onclick = () => { learned.has(m.id) ? learned.delete(m.id) : learned.add(m.id); keep(); txt(); };
}

const SPOT = { stance: [50, 8], clinch: [17, 21], overunder: [83, 21], headlock: [17, 41], guard: [50, 37], side: [83, 48], turtle: [17, 61], mount: [50, 63], half: [83, 74], back: [17, 81], finish: [50, 93] };
let spot = 'stance';
function positions() {
  main.innerHTML = `<section class="band on-yellow"><h1 tabindex="-1">Position map</h1><p class="lead">A fight moves between these places. Choose one to see every technique that leaves it and where it lands you.</p>
    <div class="mapwrap"><div class="map" id="map"><svg aria-hidden="true"></svg>${Object.entries(SPOT).map(([id, [x, y]]) => id === 'finish' ? `<div class="node end" style="left:${x}%;top:${y}%"><span style="text-align:center">Finish</span></div>` : `<button class="node" data-id="${id}" style="left:${x}%;top:${y}%">${pic(id, true)}<span class="name">${MOVES[id].n}</span></button>`).join('')}</div>
    <div class="side"><canvas id="pv" role="img" aria-label="Selected position"></canvas><div id="info" aria-live="polite"></div></div></div></section>`;
  const v = { cv: $('#pv'), clip: MOVES[spot], t: 0, az: 0, el: 0, speed: .8, play: !calm, dirty: true }; views.push(v);
  const edges = all.filter(m => m.p !== 'position' && m.from !== m.to), svg = $('#map svg');
  const draw = () => {
    const w = svg.clientWidth, h = svg.clientHeight, P = id => [SPOT[id][0] / 100 * w, SPOT[id][1] / 100 * h], done = new Set();
    svg.innerHTML = [...edges].sort((a, b) => (a.from === spot) - (b.from === spot)).map(m => { const [x, y] = P(m.from), [X, Y] = P(m.to), id = m.from + m.to; if (done.has(id)) return ''; done.add(id); const c = [(x + X) / 2 + (Y - y) * (Math.abs(X - x) < 9 ? (Math.abs(Y - y) > h * .4 ? .48 : .18) : .14), (y + Y) / 2 - (X - x) * .14]; return `<path class="${m.from === spot ? 'hot' : ''}" d="M${x} ${y}Q${c} ${X} ${Y}"/>`; }).join('');
  };
  const pick = id => {
    spot = id; const m = MOVES[id]; v.clip = m; v.t = calm ? still(m) : 0; [v.az, v.el] = m.cam; v.dirty = true;
    $$('.node[data-id]').forEach(b => b.setAttribute('aria-pressed', b.dataset.id === id)); draw();
    const out = all.filter(x => x.p !== 'position' && x.from === id), who = x => x.from === 'stance' || ['clinch', 'overunder'].includes(x.from) ? '' : x.bottom ? 'From underneath' : 'From on top';
    $('#info').innerHTML = `<h2 style="margin-top:18px"><a href="#${id}">${m.n}</a></h2><p style="margin-top:8px">${m.sum}</p>${out.some(x => x.to === id) ? `<h3 style="margin-top:20px">Without leaving</h3><div class="links" style="margin-top:8px">${out.filter(x => x.to === id).map(x => `<a class="chip" href="#${x.id}">${x.n}</a>`).join('')}</div>` : ''}<h3 style="margin-top:20px">Where it can lead</h3><ul class="exits" style="margin-top:8px">${out.some(x => x.to !== id) ? out.filter(x => x.to !== id).map(x => `<li><a href="#${x.id}"><span>${x.n}</span><small>${[who(x), 'to ' + low(placeName(x.to))].filter(Boolean).join(', ')}</small></a></li>`).join('') : m.next.map(n => `<li><a href="#${n}"><span>${MOVES[n].n}</span><small>often follows</small></a></li>`).join('')}</ul>`;
  };
  $$('.node[data-id]').forEach(b => b.onclick = () => { pick(b.dataset.id); if (innerWidth <= 900) $('#pv').scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' }); }); pick(spot); const ro = new ResizeObserver(draw); ro.observe(svg);
}

const PRESETS = [['One-two', 'jab', 'cross'], ['One-two-three', 'jab', 'cross', 'hook'], ['One-two, low kick', 'jab', 'cross', 'lowkick'], ['Cross to the liver', 'jab', 'cross', 'bodyhook'], ['Low then high', 'lowkick', 'cross', 'highkick'], ['Jab, overhand, double', 'jab', 'overhand', 'double'], ['Hook to low kick', 'cross', 'hook', 'lowkick']];
const LINKS = ['jab', 'cross', 'hook', 'uppercut', 'overhand', 'bodyhook', 'lowkick', 'highkick', 'teep', 'sidekick'], ENDS = ['backkick', 'backfist', 'double', 'single'];
let combo = ['jab', 'cross', 'hook', 'lowkick'];
function chain(ids) { return { ...Rig.join(ids.map(id => MOVES[id])), id: 'c-' + ids.join('-'), cam: [22, 9], p: 'strike' }; }
function combos() {
  main.innerHTML = `<section class="band on-yellow"><h1 tabindex="-1">Combinations</h1><p class="lead">One strike hides the next. Add up to six moves; a takedown or spinning attack always goes last.</p><p>Ready to throw them yourself? <a href="#rounds">Train rounds with a caller</a></p>
    <div class="queue" id="queue" role="group" aria-label="Your combination"></div><div class="play" style="margin-top:12px">${stageHTML('Animation of your combination')}
    <div><h2 class="small">Add a move</h2><div class="links" style="margin-top:10px">${[...LINKS, ...ENDS].map(id => `<button class="chip" data-add="${id}">${MOVES[id].num ? MOVES[id].num + ' ' : ''}${MOVES[id].n}</button>`).join('')}</div>
    <h2 class="small" style="margin-top:26px">Or load a classic</h2><div class="links" style="margin-top:10px">${PRESETS.map((p, i) => `<button class="chip" data-pre="${i}">${p[0]}</button>`).join('')}<button class="chip" id="clear">Clear</button></div><p style="margin-top:18px" id="tip" role="status"></p></div></div></section>`;
  const v = stage(combo.length ? chain(combo) : { ...MOVES.stance }, (i, k) => $$('#queue button').forEach((b, n) => n === k.of ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')));
  const tip = t => $('#tip').textContent = t || 'Numbers are the boxing shorthand coaches call out: 1 is a jab, 2 a cross, 3 a lead hook, 6 a rear uppercut.';
  const show = () => { $('#queue').innerHTML = combo.map((id, n) => `<button data-rm="${n}" aria-label="Remove ${MOVES[id].n}">${MOVES[id].n} ×</button>`).join('') || 'Nothing queued yet. Add a move to begin.'; v.load(combo.length ? chain(combo) : { ...MOVES.stance }); $$('[data-rm]').forEach(b => b.onclick = () => { const n = +b.dataset.rm; combo.splice(n, 1); show(); tip(); const q = $$('#queue button'); (q[Math.min(n, q.length - 1)] || $('[data-add]')).focus(); }); };
  $$('[data-add]').forEach(b => b.onclick = () => {
    if (combo.length >= 6) return tip('Six is the limit. Remove one first: select it above the stage.');
    if (ENDS.includes(combo[combo.length - 1])) return tip(`${MOVES[combo[combo.length - 1]].n} has to finish the combination. Remove it to add more.`);
    combo.push(b.dataset.add); show(); tip();
  });
  $$('[data-pre]').forEach(b => b.onclick = () => { combo = PRESETS[+b.dataset.pre].slice(1); show(); tip(); }); $('#clear').onclick = () => { combo = []; show(); tip(); };
  show(); tip();
}

function quiz() {
  // answers that are standing positions are left out: nothing else on offer could look as likely
  const pool = draw(all.filter(m => m.p !== 'position').flatMap(m => m.ctr.filter(c => c[0] !== m.id && !['clinch', 'overunder'].includes(c[0])).map(c => ({ m, c, of: m.id, key: `c:${m.id}>${c[0]}` })))), missed = []; let n = 0, v;
  main.innerHTML = `<section class="band on-yellow"><h1 tabindex="-1">Name the counter</h1><p class="lead" id="ask"></p><p>Prefer questions about rules, tactics and training? <a href="#know">Take the knowledge quiz</a></p><div class="play">${stageHTML('The attack to answer')}<div><p id="score" style="font-weight:800"></p><div class="opts" id="opts"></div><div class="why" id="why" role="status"></div></div></div></section>`;
  const ask = () => {
    const { m, c: [right, why], key } = pool[n], again = before(key), tally = seen => { $('#score').textContent = `Question ${n + 1} of ${pool.length}. ${seen - missed.length} right so far.${again}`; }, bad = new Set([m.id, right, ...m.ctr.map(c => c[0]), ...m.next]);
    // the best wrong answer is a move this very attack beats: likely, but wrong, and its own page says why. The rest start from a different place, so they cannot also be right
    const loses = x => x.ctr.find(c => c[0] === m.id), kin = x => x.p === MOVES[right].p ? 0 : 1;
    const pos = MOVES[right].p === 'position'; // a lone position among moves would give the answer away
    const near = pos ? [] : mix(all.filter(x => x.p !== 'position' && !m.ctr.some(c => c[0] === x.id) && x.id !== m.id && loses(x))).slice(0, 3).map(x => x.id); near.forEach(id => bad.add(id));
    const far = near.concat(mix(all.filter(x => !bad.has(x.id) && (pos ? x.p === 'position' && x.id !== m.from && x.id !== m.to : x.p !== 'position' && x.from !== m.from && x.from !== m.to))).sort((a, b) => kin(a) - kin(b)).map(x => x.id)).slice(0, 3);
    $('#ask').textContent = `Red uses the ${low(m.n)}. Pick blue’s best answer.`; tally(n); $('#why').innerHTML = '';
    v ? v.load(m) : v = stage(m);
    $('#opts').innerHTML = mix([right, ...far]).map(id => `<button data-o="${id}">${MOVES[id].n}</button>`).join('');
    $$('[data-o]').forEach(b => b.onclick = () => {
      const ok = b.dataset.o === right, trap = !ok && loses(MOVES[b.dataset.o]); recall(key, ok); if (!ok) missed.push(pool[n]); $$('[data-o]').forEach(x => { x.disabled = true; if (x.dataset.o === right) x.classList.add('yes'); else if (x === b) x.classList.add('no'); });
      tally(n + 1);
      $('#why').innerHTML = `<p><strong>${ok ? 'Right.' : `It is the ${low(MOVES[right].n)}.`}</strong> ${why}</p>${trap ? `<p><strong>Why not the ${low(MOVES[b.dataset.o].n)}?</strong> ${trap[1]}</p>` : ''}<div class="go"><button class="btn solid" id="more">${n + 1 < pool.length ? 'Next question' : 'See your score'}</button><a class="btn" href="#${right}">Study this counter</a></div>`;
      $('#more').onclick = () => { if (++n < pool.length) return ask(); $('#ask').textContent = `You got ${pool.length - missed.length} of ${pool.length}. ${missed.length ? 'The ones you missed come back first next time.' : 'You see it coming.'}`; $('#opts').innerHTML = ''; $('#score').textContent = ''; $('#why').innerHTML = `${missed.length ? `<ul class="found">${missed.map(({ m, c }) => `<li><a href="#${m.id}"><b>${m.n}</b><span>Answer: ${low(MOVES[c[0]].n)}</span></a></li>`).join('')}</ul>` : ''}<button class="btn solid" id="again">Play again</button>`; $('#again').onclick = route; }; $('#more').focus({ preventScroll: true });
    });
  };
  ask();
}

/* ---------- written guides ---------- */
const guide = Object.fromEntries(GUIDES.map(g => [g.id, g]));
const link = t => t.replace(/\[\[([^|\]]+)\|([^\]]+)\]\]/g, '<a href="#$1">$2</a>'), plain = t => t.replace(/\[\[[^|\]]+\||\]\]|<[^>]+>/g, '');
const esc = t => t.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const part = (x, name) => {
  if (typeof x === 'string') return `<p>${link(x)}</p>`; if (Array.isArray(x.warn)) return `<div class="note"><p>${x.warn[0]}</p><ul>${x.warn[1].map(i => `<li>${i}</li>`).join('')}</ul><p>${x.warn[2]}</p></div>`; if (x.warn) return `<p class="note">${x.warn}</p>`;
  if (x.t) { const [head, ...rows] = x.t; return `<div class="table" tabindex="0" role="region" aria-label="${name}"><table><thead><tr>${head.map(c => c ? `<th scope="col">${c}</th>` : '<td></td>').join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map((c, i) => i ? `<td>${link(c)}</td>` : `<th scope="row">${link(c)}</th>`).join('')}</tr>`).join('')}</tbody></table></div>`; }
  const tag = x.ol ? 'ol' : 'ul'; return `<${tag}>${x[tag].map(l => `<li>${link(l)}</li>`).join('')}</${tag}>`;
};
const flat = x => typeof x === 'string' ? x : x.warn ? [x.warn].flat(2).join(' ') : (x.t ? x.t.flat() : x.ul || x.ol).join(' ');
const pages = GUIDES.map(g => ({ g, s: g.s.map(([h, ...ps]) => [h, plain(ps.map(flat).join(' '))]) })); // plain text for searching
const minutes = g => Math.max(2, Math.round(pages.find(x => x.g === g).s.reduce((n, s) => n + s[1].split(' ').length, 0) / 200));
const guideCard = g => `<a class="card" href="#guide-${g.id}">${passed.has(g.id) ? '<span class="done">All right</span>' : ''}${pic(g.show)}<div><h3>${g.n}</h3><p>${g.line}</p></div></a>`;
const terms = list => `<dl class="terms">${list.map(([t, d, to]) => `<div><dt>${t}</dt><dd>${d}${to ? ` <a href="#${to}">${has(to) ? 'See ' + low(MOVES[to].n) : to === 'combos' ? 'Build one' : 'Read more'}</a>` : ''}</dd></div>`).join('')}</dl>`;
let asked = '';
// ten questions, each from a different guide
function know() {
  const pool = draw(GUIDES.flatMap(g => CHECKS[g.id].map((c, i) => ({ g, c, of: g.id, key: `k:${g.id}/${i}` })))), missed = []; let n = 0;
  main.innerHTML = `<section class="band on-yellow"><h1 tabindex="-1">What do you know?</h1><p class="lead" id="ask">Ten questions from the guides: rules, tactics, training and staying healthy.</p><div class="know"><p id="score"></p><div id="one"></div></div></section>`;
  let again = ''; const tally = seen => { $('#score').textContent = `Question ${n + 1} of ${pool.length}. ${seen - missed.length} right so far.${again}`; };
  const next = () => {
    const { g, c, key } = pool[n], last = n + 1 === pool.length; again = before(key);
    pose($('#one'), c, `<div class="go"><button class="btn solid" id="more">${last ? 'See your score' : 'Next question'}</button><a class="btn" href="#guide-${g.id}/${c[3]}">Read about this</a></div>`, ok => {
      recall(key, ok); if (!ok) missed.push(pool[n]); tally(n + 1); $('#more').focus({ preventScroll: true });
      $('#more').onclick = () => {
        if (!last) { n++; next(); return $('#one h2').focus({ preventScroll: true }); }
        const s = pool.length - missed.length; $('#score').textContent = ''; $('#ask').textContent = `You got ${s} of ${pool.length}. ${missed.length ? 'These parts answer the ones you missed, and those questions come back first next time.' : 'Nothing missed.'}`;
        $('#one').innerHTML = `${missed.length ? `<ul class="found">${missed.map(({ g, c }) => `<li><a href="#guide-${g.id}/${c[3]}"><b>${g.n}</b><span>${g.s[c[3] - 1][0]}</span></a></li>`).join('')}</ul>` : ''}<div class="go"><button class="btn solid" id="again">Ten more questions</button><a class="btn" href="#quiz">Name the counter</a></div>`;
        $('#again').onclick = know; $('#again').focus({ preventScroll: true });
      };
    });
    $('#one h2').tabIndex = -1; tally(n);
  };
  next();
}
function guides(keepAsked) {
  if (!keepAsked) asked = '';
  main.innerHTML = `<section class="band on-yellow"><h1 tabindex="-1">Learn the sport</h1><p class="lead">${GUIDES.length} short guides on everything around the moves: rules, scoring, distance, defence, control, training and staying healthy. Plus ${GLOSSARY.length} words explained.${passed.size ? ` You have answered every question right in ${passed.size} of them.` : ' Each guide ends with three questions.'}${owed('k:')}</p>
    <div class="filters"><div class="find"><input id="gq" type="search" placeholder="Search, for example gloves or fence" aria-label="Search guides and glossary" value="${esc(asked)}"><a class="btn" href="#glossary">Open the glossary</a><a class="btn" href="#know">Test what you know</a></div></div></section><div id="shelf"></div>`;
  const show = () => {
    const w = asked.trim().toLowerCase().split(/\s+/).filter(Boolean), all = t => w.every(x => t.toLowerCase().includes(x));
    if (!w.length) $('#shelf').innerHTML = GROUPS.map(([id, n, line], i) => `<section class="band ${i % 2 ? 'tint' : ''}"><div class="head"><h2>${n}</h2><p>${line}</p></div><div class="grid">${GUIDES.filter(g => g.g === id).map(guideCard).join('')}</div></section>`).join('');
    else {
      const found = pages.map(({ g, s }) => { const hit = s.findIndex(([h, t]) => all(h + ' ' + t)); return hit >= 0 ? { g, i: hit } : all(g.n + ' ' + g.line) ? { g, i: 0 } : null; }).filter(Boolean), words = GLOSSARY.filter(([t, d]) => all(t + ' ' + d));
      $('#shelf').innerHTML = `<section class="band"><p class="count" role="status">${found.length || words.length ? `${found.length} ${found.length === 1 ? 'guide' : 'guides'} and ${words.length} glossary ${words.length === 1 ? 'word' : 'words'}` : 'Nothing matches. Try one shorter word.'}</p>
        ${found.length ? `<ul class="found">${found.map(({ g, i }) => `<li><a href="#guide-${g.id}/${i + 1}"><b>${g.n}</b><span>${g.s[i][0]}</span></a></li>`).join('')}</ul>` : ''}${words.length ? terms(words) : ''}</section>`;
    }
    thumbs($('#shelf'));
  };
  $('#gq').oninput = e => { asked = e.target.value; show(); }; show();
}
function reading(g) {
  const next = GUIDES[(GUIDES.indexOf(g) + 1) % GUIDES.length];
  main.innerHTML = `<section class="band on-yellow"><div class="meta"><a href="#guides">All guides</a><span>${GROUPS.find(x => x[0] === g.g)[1]}</span><span>${minutes(g)} minute read</span></div><h1 tabindex="-1">${g.n}</h1><p class="lead">${g.line}</p></section>
  <section class="band"><div class="guide"><nav aria-label="On this page"><h2>On this page</h2><ol>${g.s.map(([h], i) => `<li><a href="#guide-${g.id}/${i + 1}">${h}</a></li>`).join('')}<li><a href="#guide-${g.id}/${g.s.length + 1}">Check yourself</a></li></ol></nav>
    <article>${g.s.map(([h, ...ps], i) => `<section id="part-${i + 1}"><h2 tabindex="-1">${h}</h2>${ps.map(x => part(x, h)).join('')}</section>`).join('')}
    <section id="part-${g.s.length + 1}" class="check"><h2 tabindex="-1">Check yourself</h2><p>Three questions on what you have just read.</p>${CHECKS[g.id].map((c, i) => `<div class="ask" id="ask-${i}"></div>`).join('')}<p id="mark" role="status"></p></section>
    ${g.src ? `<aside class="src"><h3>Sources</h3><ul>${g.src.map(([n, u]) => `<li><a href="${u}" rel="noopener">${n}</a></li>`).join('')}</ul></aside>` : ''}
    <div class="go"><a class="btn solid" href="#guide-${next.id}">Next guide: ${next.n}</a><a class="btn" href="#guides">All guides</a></div></article></div></section>
  <section class="band tint"><div class="head"><h2>See it move</h2><p>The animations that go with this guide.</p></div><div class="grid">${g.see.map(id => card(id)).join('')}</div></section>`;
  const marks = []; CHECKS[g.id].forEach((c, i, all) => pose($('#ask-' + i), c, `<p><a href="#guide-${g.id}/${c[3]}">Read that part again</a></p>`, ok => {
    recall(`k:${g.id}/${i}`, ok); marks.push(ok); if (marks.length < all.length) return; const s = marks.filter(Boolean).length;
    $('#mark').textContent = `You got ${s} of ${all.length}.${s === all.length ? ' This guide is now marked on the Learn page.' : ' Come back and try again after another read.'}`;
    if (s === all.length) { passed.add(g.id); try { localStorage.setItem('cornerwork.checked', JSON.stringify([...passed])); } catch {} }
  }));
}
function glossary() {
  main.innerHTML = `<section class="band on-yellow"><div class="meta"><a href="#guides">All guides</a></div><h1 tabindex="-1">Glossary</h1><p class="lead">${GLOSSARY.length} words you will hear from coaches, commentators and training partners.</p>
    <div class="filters"><div class="find"><input id="tq" type="search" placeholder="Find a word" aria-label="Find a word"></div></div></section><section class="band"><p class="count" id="count" role="status"></p><div id="terms"></div></section>`;
  const show = () => { const q = $('#tq').value.trim().toLowerCase(), hit = GLOSSARY.filter(([t, d]) => !q || (t + ' ' + d).toLowerCase().includes(q)).sort((a, b) => q ? b[0].toLowerCase().includes(q) - a[0].toLowerCase().includes(q) : 0); $('#count').textContent = hit.length ? `${hit.length} ${hit.length === 1 ? 'word' : 'words'}` : 'No such word here. Try a shorter one.'; $('#terms').innerHTML = terms(hit); };
  $('#tq').oninput = show; show();
}

/* ---------- routing ---------- */
/* A round timer that calls combinations, for shadow-boxing or a bag. Time is counted from the clock, not from ticks, so a slow phone cannot stretch a round. */
const SAY = { slip: 'slip', check: 'check', hook: 'hook', uppercut: 'uppercut', bodyhook: 'body hook', highkick: 'head kick' }, call = id => SAY[id] || low(MOVES[id].n);
const CALLS = {
  box: ['jab', 'jab jab', 'jab cross', 'jab cross hook', 'jab cross bodyhook', 'cross hook cross', 'uppercut hook cross', 'jab overhand', 'slip cross', 'jab slip cross', 'jab cross slip cross', 'jab jab cross'],
  kick: ['teep', 'jab lowkick', 'jab cross lowkick', 'cross hook lowkick', 'jab teep', 'jab cross highkick', 'check cross', 'jab check cross', 'check lowkick'],
  mma: ['sprawl', 'jab cross sprawl', 'jab double', 'jab overhand double', 'cross hook sprawl', 'jab sprawl jab cross']
};
const DRILL = { n: ['Rounds', [[1, '1'], [3, '3'], [5, '5'], [8, '8']]], work: ['Round length', [[60, '1 min'], [120, '2 min'], [180, '3 min'], [300, '5 min']]], rest: ['Rest', [[30, '30 s'], [60, '1 min']]], calls: ['Calls', [['box', 'Punches'], ['kick', 'Add kicks'], ['mma', 'Add takedowns and sprawls'], ['none', 'Timer only']]], pace: ['Time between calls', [[4, 'Easy'], [2.5, 'Steady'], [1.2, 'Fast']]] };
const drill = { n: 3, work: 120, rest: 60, calls: 'box', pace: 4 }; try { const d = JSON.parse(localStorage.getItem('cornerwork.rounds')) || {}; for (const k in DRILL) if (DRILL[k][1].some(o => o[0] === d[k])) drill[k] = d[k]; } catch {}
let leave = null; // what the open page has to stop before another one replaces it
function rounds() {
  main.innerHTML = `<section class="band on-yellow" id="ring"><h1 tabindex="-1">Rounds</h1><div id="setup"><p class="lead">A bell, a clock and a voice calling combinations. Prop the phone up, shadow-box or hit a bag, and answer each call.</p>
    <div class="go"><button class="btn solid" id="begin">Start</button><button class="btn" data-hush></button></div><p id="total" style="margin-top:12px;font-weight:600" role="status"></p>
    <div class="filters">${Object.entries(DRILL).map(([k, [n, o]]) => `<div role="group" aria-labelledby="set-${k}"><h2 class="small" id="set-${k}">${n}</h2><div class="links" style="margin-top:8px">${o.map(([v, t]) => `<button class="chip" data-set="${k}" data-v="${v}" aria-pressed="${drill[k] === v}">${t}</button>`).join('')}</div></div>`).join('')}</div>
    <p style="margin-top:22px">Warm up first, and clear the space around you. New to this? <a href="#guide-solo">Read about training on your own</a>.</p></div>
    <div id="bout" hidden><p class="phase" id="phase" role="status"></p><p class="clock" id="clock" role="timer"></p><p class="call" id="call"></p><div class="go"><button class="btn solid" id="hold">Pause</button><button class="btn" id="end">End session</button><button class="btn" data-hush></button></div></div>
    <div id="after" hidden></div></section>`;
  const setup = $('#setup'), bout = $('#bout'), after = $('#after'), ring = $('#ring'), mmss = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  const say = () => $$('[data-hush]').forEach(b => { b.textContent = Sound.on ? 'Sound on' : 'Sound off'; b.setAttribute('aria-label', Sound.on ? 'Turn sound off' : 'Turn sound on'); }); $$('[data-hush]').forEach(b => b.onclick = () => { Sound.set(!Sound.on); if (!Sound.on && voice) voice.cancel(); }); Sound.listen(say);
  const sum = () => { const s = drill.n * drill.work + (drill.n - 1) * drill.rest; $('#total').textContent = `${drill.n} ${drill.n > 1 ? 'rounds' : 'round'}, ${mmss(s)} in all.`; $$('[data-set="pace"]').forEach(b => b.disabled = drill.calls === 'none'); };
  $$('[data-set]').forEach(b => b.onclick = () => { const k = b.dataset.set; drill[k] = DRILL[k][1].find(o => String(o[0]) === b.dataset.v)[0]; $$(`[data-set="${k}"]`).forEach(x => x.setAttribute('aria-pressed', x === b)); try { localStorage.setItem('cornerwork.rounds', JSON.stringify(drill)); } catch {} sum(); }); sum();
  let timer = 0, plan, at, left, last, next, was, held, made, seen, bag, prev;
  const stop = () => { clearInterval(timer); timer = 0; light(); hush(); };
  const enter = () => { // a new phase begins
    const p = plan[at]; left += p.s; next = p.s - 2; was = Infinity; $('#call').textContent = p.k === 'work' ? drill.calls === 'none' ? '' : 'Hands up' : p.k === 'rest' ? 'Breathe. Hands down.' : 'Hands up at the bell';
    $('#phase').textContent = p.k === 'ready' ? 'Get ready' : p.k === 'rest' ? `Rest. Round ${p.r + 1} is next` : `Round ${p.r} of ${drill.n}`; ring.classList.toggle('blue', p.k === 'rest'); ring.classList.toggle('on-yellow', p.k !== 'rest');
    if (p.k === 'work') Sound.cue('bell'); else if (p.k === 'ready') speak('Get ready'); };
  const shout = () => { // work through a shuffled bag, never the same call twice running
    if (!bag.some(c => c !== prev)) bag = mix([...CALLS.box, ...(drill.calls !== 'box' ? [...CALLS.kick, ...CALLS.kick] : []), ...(drill.calls === 'mma' ? [...CALLS.mma, ...CALLS.mma] : [])]);
    const c = prev = bag.splice(bag.findIndex(c => c !== prev), 1)[0], ids = c.split(' '), t = text(c); $('#call').textContent = t; speak(t); made++; ids.forEach(i => seen.add(i)); next = left - drill.pace - .8 - ids.length * .55; }; // time to hear it and to throw it, then the chosen gap
  const text = c => { const t = c.split(' ').map(call).join(', '); return t[0].toUpperCase() + t.slice(1); };
  const finish = full => {
    const done = plan.slice(0, at).filter(p => p.k === 'work').length; stop(); bout.hidden = true; after.hidden = false; ring.classList.remove('blue'); ring.classList.add('on-yellow');
    after.innerHTML = `<p class="lead" tabindex="-1">${full ? `Session done. ${done} ${done > 1 ? 'rounds' : 'round'}, ${mmss(done * drill.work)} of work` : `Stopped after ${done} full ${done === 1 ? 'round' : 'rounds'}`}${made ? `, ${made} ${made > 1 ? 'combinations' : 'combination'} called` : ''}.</p>${seen.size ? `<h2 class="small" style="margin-top:24px">Look again at what you were called</h2><div class="links" style="margin-top:10px">${[...seen].map(i => `<a class="chip" href="#${i}">${MOVES[i].n}</a>`).join('')}</div>` : ''}<div class="go"><button class="btn solid" id="again">Another session</button></div>`;
    $('#again').onclick = () => { after.hidden = true; setup.hidden = false; $('#begin').focus(); }; $('.lead', after).focus({ preventScroll: true }); };
  const tick = () => {
    const now = Date.now(), dt = Math.max(0, now - last) / 1000; last = now; if (held) return; left -= dt;
    while (left <= 0) { const over = plan[at].k; at++; if (at === plan.length) { Sound.cue('bell', 3); return finish(true); } if (over === 'work') Sound.cue('bell', 2); enter(); } // left carries over, so nothing drifts
    const p = plan[at], s = Math.ceil(left), t = mmss(s); if ($('#clock').textContent !== t) $('#clock').textContent = t;
    if (p.k === 'work' && was > 10 && left <= 10 && was < Infinity) Sound.cue('clap'); if (p.k === 'rest' && was > 10 && left <= 10 && was < Infinity) speak('Ten seconds'); was = left;
    if (p.k === 'work' && drill.calls !== 'none' && left <= next && left > 3) shout(); };
  $('#begin').onclick = () => { plan = [{ k: 'ready', s: 10 }]; for (let r = 1; r <= drill.n; r++) { plan.push({ k: 'work', s: drill.work, r }); if (r < drill.n) plan.push({ k: 'rest', s: drill.rest, r }); }
    at = left = made = 0; held = false; seen = new Set(); bag = []; prev = ''; last = Date.now(); setup.hidden = true; bout.hidden = false; $('#hold').textContent = 'Pause'; timer = setInterval(tick, 100); enter(); tick(); need = () => timer && !held; light(); $('#hold').focus({ preventScroll: true }); scrollTo(0, 0); };
  $('#hold').onclick = () => { tick(); if (!timer) return; held = !held; $('#hold').textContent = held ? 'Carry on' : 'Pause'; if (held) hush(); light(); }; $('#end').onclick = () => finish(false); leave = stop;
}
function route(back) {
  if (leave) leave(); leave = need = null; light();
  let id = ''; try { id = decodeURIComponent(location.hash.slice(1)); } catch {} views = []; queue = [];
  const own = { moves: () => library(''), positions, combos, rounds, quiz, know, guides: () => guides(back), glossary }, page = Object.hasOwn(own, id) && own[id], [gid, at] = id.startsWith('guide-') ? id.slice(6).split('/') : [], text = gid && Object.hasOwn(guide, gid) && guide[gid], art = id.startsWith('style-') && Object.hasOwn(style, id.slice(6));
  if (page) page(); else if (text) reading(text); else if (art) library(id.slice(6)); else if (has(id)) detail(MOVES[id]); else home();
  thumbs(main); const h = $('h1', main); document.title = page || text || has(id) || art ? `${h.textContent} | Cornerwork MMA guide` : 'Cornerwork MMA guide';
  const sec = text || id === 'glossary' ? 'guides' : id === 'know' ? 'quiz' : id === 'rounds' ? 'combos' : page && id !== 'moves' ? id : has(id) || art || page ? 'moves' : ''; $$('.top nav a').forEach(a => a.getAttribute('href') === '#' + sec ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  return text && $('#part-' + (parseInt(at) || 0)); // a link can point at one part of a guide
}
// browsers allow sound only after the visitor has clicked or pressed a key
// Start the sound straight away where the browser allows it; otherwise the first click, tap or key press anywhere starts it
if (Sound.on) Sound.wake();
for (const e of ['pointerdown', 'mousedown', 'pointerup', 'touchend', 'keydown', 'click']) addEventListener(e, () => Sound.on && Sound.wake(), { capture: true, passive: true });
// going back or reloading returns to where the visitor was on the page
history.scrollRestoration = 'manual';
const spots = (() => { try { return JSON.parse(sessionStorage.getItem('cornerwork.scroll')) || {}; } catch { return {}; } })();
const entry = () => { if (!history.state?.key) history.replaceState({ key: Date.now().toString(36) + Math.random().toString(36).slice(2, 6) }, ''); return history.state.key; };
let here = entry();
addEventListener('hashchange', () => { hush(); spots[here] = scrollY; here = entry(); const seenBefore = here in spots, part = route(seenBefore); $(part ? 'h2' : 'h1', part || main).focus({ preventScroll: true }); if (part && !seenBefore) part.scrollIntoView(); else scrollTo(0, spots[here] || 0); });
addEventListener('pagehide', () => { spots[here] = scrollY; try { sessionStorage.setItem('cornerwork.scroll', JSON.stringify(spots)); } catch {} });
$('#skip').onclick = e => { e.preventDefault(); main.focus(); };
const first = route(true); if (first && !(here in spots)) first.scrollIntoView(); else scrollTo(0, spots[here] || 0); requestAnimationFrame(tick);
/* Save the site on the device once everything on screen is done, so it opens in a gym with no signal. sw.js serves the copies.
   Visitors who ask their browser to save data only keep what they have already downloaded. */
async function store() {
  if (!('serviceWorker' in navigator) || !window.caches) return;
  try {
    await navigator.serviceWorker.register('sw.js'); const c = await caches.open('cornerwork'), light = navigator.connection && navigator.connection.saveData;
    const used = performance.getEntriesByType('resource').map(e => e.name).filter(u => u.startsWith(location.origin) || /^https:\/\/fonts\./.test(u)), all = Object.values(MOVES).flatMap(m => [`img/${m.id}.webp`, ...(m.p === 'position' ? [`img/${m.id}-map.webp`] : [])]);
    const want = [...new Set(['./', 'site.webmanifest', ...used, ...(light ? [] : ['img/hero.webp', 'img/icon-192.png', 'licenses/MHR.txt', ...all])].map(u => new URL(u, location.href.split(/[?#]/)[0]).href))]; let lost = 0;
    for (const u of want) if (!await c.match(u)) try { const r = await fetch(u); if (r.ok) await c.put(u, r); else lost++; } catch { lost++; }
    if (!lost) for (const r of await c.keys()) { const u = new URL(r.url); if (u.search && u.origin === location.origin && !want.includes(r.url)) await c.delete(r); } // files of earlier versions
    if (!lost && !light) $('#saved').textContent = ' This guide is saved on your device and opens without a connection.';
  } catch {} // private windows and full disks: the site simply stays online-only
}
addEventListener('load', () => setTimeout(store, 2500));
}
