/* Sound effects, synthesised on the fly. Every blow is built in layers (contact, skin, flesh, body) and played in a small gym. */
const Sound = (() => {
  let ctx, dry, wet, hiss, soft, on = true, woke = -1e9, tell = () => {}; try { on = localStorage.getItem('cornerwork.sound') !== 'off'; } catch {}
  const vary = (v, by = .07) => v * (1 + (Math.random() * 2 - 1) * by);
  function use(c) { // point the synth at an audio context (a live one, or an offline one for testing)
    ctx = c; const rate = c.sampleRate, lim = c.createDynamicsCompressor(); lim.threshold.value = -10; lim.knee.value = 8; lim.ratio.value = 8; lim.attack.value = .002; lim.release.value = .12; lim.connect(c.destination);
    const curve = new Float32Array(1025); for (let i = 0; i < 1025; i++) curve[i] = Math.tanh((i / 512 - 1) * 1.8) / Math.tanh(1.8); const warm = c.createWaveShaper(); warm.curve = curve; warm.connect(lim); // gentle saturation gives the thuds weight on small speakers
    dry = c.createGain(); dry.gain.value = .8; dry.connect(warm);
    hiss = c.createBuffer(1, rate * 2, rate); { const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    soft = c.createBuffer(1, rate * 2, rate); { const d = soft.getChannelData(0); let b = 0; for (let i = 0; i < d.length; i++) { b = (b + .03 * (Math.random() * 2 - 1)) / 1.03; d[i] = b * 7; } } // darker noise, for flesh and mats
    const room = c.createBuffer(2, rate * .7, rate); for (let ch = 0; ch < 2; ch++) { const d = room.getChannelData(ch); let lp = 0; for (const [ms, g] of [[11, .5], [17, -.38], [26, .32], [37, -.24], [52, .18]]) d[Math.floor((ms + ch * 2.3) / 1000 * rate)] += g; for (let i = Math.floor(rate * .012); i < d.length; i++) { const t = i / rate; lp += (.55 * Math.exp(-t * 3) + .08) * ((Math.random() * 2 - 1) - lp); d[i] += lp * .3 * Math.exp(-t / .13); } }
    const verb = c.createConvolver(); verb.buffer = room; wet = c.createGain(); wet.gain.value = .3; wet.connect(verb); verb.connect(warm);
  }
  const out = (g, pan, send = 1) => { let n = g; if (pan && ctx.createStereoPanner) { n = ctx.createStereoPanner(); n.pan.value = pan; g.connect(n); } n.connect(dry); if (send) { const s = ctx.createGain(); s.gain.value = send; n.connect(s); s.connect(wet); } };
  const env = (t, a, peak, len, pan, send) => { const g = ctx.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.setTargetAtTime(.0001, t + a, len / 3.6); out(g, pan, send); return g; };
  function noise(t, { f, to = f, q = 1, type = 'bandpass', a = .002, len = .1, v = .4, dark, pan = 0, send }) {
    const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), end = t + a + len * 1.7; s.buffer = dark ? soft : hiss; s.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(to, t + a + len);
    s.connect(b); b.connect(env(t, a, v, len, pan, send)); s.start(t, Math.random() * 1.8); s.stop(end);
  }
  function tone(t, { f, to, a = .002, len = .15, v = .6, type = 'sine', drop = .35, pan = 0, send = .5 }) { // pitch falls fast at first, the way a struck body does
    const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + a + len * drop); o.connect(env(t, a, v, len, pan, send)); o.start(t); o.stop(t + a + len * 1.7); }
  // one blow. snap: the first contact; skin: the slap; flesh: the dull middle; body: the low thump you feel
  function blow(t, { snap = .4, skin = .5, pitch = 1, flesh = .6, body = .8, low = 52, len = 1, pan = 0 }) {
    const p = vary(pitch, .09), at = Math.max(0, t);
    if (snap) noise(at, { f: 5200 * p, q: .5, type: 'highpass', a: .0006, len: .012, v: snap, pan });
    if (skin) { noise(at + .001, { f: vary(1750) * p, to: 1100 * p, q: 1.1, len: .045 * len, v: skin, pan }); noise(at + .002, { f: vary(3100) * p, to: 2300 * p, q: 1.6, len: .03 * len, v: skin * .55, pan }); noise(at + .004, { f: vary(820) * p, q: 1.4, len: .06 * len, v: skin * .6, pan }); }
    if (flesh) noise(at + .002, { f: vary(420) * p, to: 170, q: .7, type: 'lowpass', len: .11 * len, v: flesh * 1.5, dark: true, pan });
    if (body) { tone(at + .001, { f: vary(low * 3.1), to: low, len: .17 * len, v: body, pan: pan * .5 }); tone(at + .002, { f: low * 5.4, to: low * 2.1, len: .07 * len, v: body * .35, pan: pan * .5, type: 'triangle' }); }
  }
  const breath = (t, v = .1, len = .13, f = 1) => { noise(t, { f: 2700 * f, to: 3900 * f, q: .9, a: .014, len, v, send: .5 }); noise(t, { f: 1250 * f, to: 900 * f, q: 2.2, a: .02, len: len * 1.1, v: v * .7, send: .5 }); }; // the sharp exhale fighters make as they throw
  const huff = (t, v = .16) => { noise(t, { f: 760, to: 480, q: 2.4, a: .02, len: .2, v, send: .6 }); noise(t, { f: 1500, to: 1000, q: 2.6, a: .025, len: .16, v: v * .55, send: .6 }); }; // wind knocked out
  function swing(t, d, p, v) { // air rushing past, rising to the moment of contact, with the shorts flapping under the slower ones
    const L = Math.max(.1, d); noise(t + L * .1, { f: 240 * p, to: 1250 * p, q: 1.3, a: L * .82, len: L * .22, v: v * .9, send: .4 }); noise(t + L * .3, { f: 700 * p, to: 2600 * p, q: 1.8, a: L * .62, len: L * .18, v: v * .4, send: .4 });
    if (p < .95) for (let i = 0; i < 4; i++) noise(t + L * (.25 + i * .19), { f: vary(1500, .2), q: .8, a: .012, len: .04, v: v * .3, send: .3 }); }
  // weight landing on a padded mat: a short cushioned knock with a few low, quickly damped resonances and no ringing pitch
  function thud(t, v, pan = 0) {
    noise(t, { f: 420, to: 160, q: .5, type: 'lowpass', a: .004, len: .09, v: 1.1 * v, dark: true, pan, send: .35 });
    for (const [f, g, l] of [[78, 1.5, .13], [122, 1.1, .1], [188, .6, .07]]) noise(t + .002, { f: vary(f, .06), q: 3.2, a: .005, len: l, v: g * v, dark: true, pan, send: .25 });
    tone(t, { f: vary(92), to: 66, a: .004, len: .085, v: .4 * v, pan, send: .2 }); noise(t + .001, { f: vary(560), to: 380, q: .8, a: .002, len: .04, v: .2 * v, pan, send: .3 });
  }
  function slide(t, L, v) { // skin and cloth dragging over canvas: one smooth swell, not a crackle
    noise(t, { f: 700, to: 980, q: .55, a: L * .45, len: L * .5, v, send: .3 }); noise(t + L * .15, { f: 1900, to: 1400, q: .7, a: L * .4, len: L * .4, v: v * .3, send: .3 }); noise(t, { f: 210, to: 170, q: .7, a: L * .4, len: L * .5, v: v * 1.6, dark: true, send: .2 }); }
  const side = () => (Math.random() - .5) * .5;
  const FX = {
    jab: t => { breath(t - .05, .07, .08, 1.15); blow(t, { snap: .4, skin: .62, pitch: 1.25, flesh: .4, body: .42, low: 78, len: .75, pan: .15 }); },
    punch: t => { breath(t - .06, .1); blow(t, { snap: .5, skin: .72, flesh: .8, body: .85, low: 60, pan: .15 }); },
    heavy: t => { breath(t - .07, .13, .16, .9); blow(t, { snap: .55, skin: .75, pitch: .85, flesh: 1, body: 1.1, low: 47, len: 1.35, pan: .15 }); },
    bodyshot: t => { breath(t - .06, .1); blow(t, { snap: .16, skin: .3, pitch: .62, flesh: 1.25, body: 1.1, low: 50, len: 1.25, pan: .12 }); huff(t + .07); },
    slap: t => { breath(t - .08, .13, .15, .95); blow(t, { snap: .85, skin: 1.15, pitch: 1.05, flesh: .75, body: .8, low: 58, len: 1.2, pan: .15 }); noise(t + .009, { f: 2100, to: 1300, q: .7, len: .07, v: .5 }); },
    push: t => { breath(t - .06, .11, .15, .9); blow(t, { snap: .08, skin: .22, pitch: .55, flesh: 1.3, body: 1.15, low: 44, len: 1.5, pan: .12 }); huff(t + .08, .13); },
    crack: t => { breath(t - .05, .1); blow(t, { snap: .9, skin: .5, pitch: 1.5, flesh: .55, body: .75, low: 66, len: .8, pan: .12 }); tone(t, { f: 940, to: 610, len: .028, v: .32, type: 'triangle' }); tone(t + .003, { f: 1490, to: 1180, len: .018, v: .18 }); },
    clack: t => { blow(t, { snap: .7, skin: .55, pitch: 1.2, flesh: .6, body: .8, low: 72, len: .8 }); tone(t, { f: 690, to: 470, len: .04, v: .42, type: 'triangle' }); tone(t + .004, { f: 1130, to: 820, len: .026, v: .22, type: 'triangle' }); }, // shin on shin
    rustle: (t, d) => slide(t, Math.min(.8, Math.max(.25, d)), .075), // bodies shifting on the mat
    // a part of the body meeting the mat, as hard as it comes down: v is 0 to 1
    foot: (t, d, pan = side(), v = .4) => { thud(t, .035 + .2 * v, pan); noise(t + .004, { f: vary(850 + 500 * v), to: 600, q: .7, a: .004, len: .05, v: .03 + .16 * v * v, pan, send: .3 }); }, // the sole slaps when it falls fast
    knee: (t, d, pan = side(), v = .4) => { thud(t, .02 + .22 * v, pan); tone(t, { f: vary(210), to: 120, len: .05, v: .02 + .1 * v, pan, send: .2 }); },
    hand: (t, d, pan = side(), v = .4) => { thud(t, .06 + .14 * v, pan); noise(t + .002, { f: vary(1250), to: 800, q: .8, a: .002, len: .04, v: .05 + .2 * v, pan, send: .35 }); },
    hip: (t, d, pan = 0, v = .5) => { thud(t, .12 + .5 * v, pan); slide(t + .03, .25, .03 + .03 * v); },
    back: (t, d, pan = 0, v = .8) => { thud(t, .15 + .85 * v, pan); noise(t + .004, { f: 780, to: 520, q: .7, a: .003, len: .07, v: .1 + .24 * v, pan }); slide(t + .05, .35, .05); if (v > .6) huff(t + .08, .1); }, // the wide slap of a back, and the wind going out
    scuff: (t, d, pan = side(), v = .5) => { noise(t, { f: 980, to: 760, q: .7, a: d * .35, len: d * .5, v: .018 + .03 * v, pan, send: .25 }); noise(t, { f: 260, to: 190, q: .7, a: d * .35, len: d * .5, v: .05 + .06 * v, dark: true, pan, send: .2 }); }, // a foot sliding along the canvas
    squeeze: t => { slide(t, .55, .06); noise(t + .12, { f: 1150, to: 800, q: 1.6, a: .14, len: .3, v: .07, send: .4 }); }, // a tightening grip and a held breath
    tap: t => { thud(t, .3, .2); noise(t, { f: vary(1300), to: 900, q: .8, len: .035, v: .28, pan: .2 }); }, // one slap of an open hand
    fence: t => { for (let i = 0; i < 16; i++) { const d = i * .028 + Math.random() * .02, f = vary(2900, .4); tone(t + d, { f, to: f * .97, len: .11, v: .05 * Math.exp(-i * .12), type: 'triangle', pan: side(), send: 1 }); } noise(t, { f: 4300, q: 1.2, len: .28, v: .07 }); tone(t, { f: 150, to: 70, len: .16, v: .45 }); }
  };
  // [landing sound, swing pitch, swing volume]
  const VOICE = { jab: ['jab', 1.5, .16], cross: ['punch', 1.1, .24], hook: ['punch', .95, .24], uppercut: ['heavy', .9, .22], overhand: ['heavy', .75, .3], bodyhook: ['bodyshot', .85, .2], slip: ['punch', 1.1, .24],
    lowkick: ['slap', .7, .32], highkick: ['slap', .85, .4], teep: ['push', .6, .22], knee: ['bodyshot', .55, .2], elbow: ['crack', 1.4, .2], check: ['clack', .7, .3], sidekick: ['push', .65, .3], backkick: ['heavy', .6, .4], backfist: ['punch', .8, .38],
    gnp: ['heavy', .9, .22], standup: ['push', .7, .18], sprawl: ['back', .5, .2] };
  /* Landings are read from the movement itself: a part that was coming down and stops near the mat has landed.
     Each entry is [height below which that counts, how much of the blow it carries]. */
  const PARTS = { lball: ['foot', .1], rball: ['foot', .1], lk: ['knee', .15], rk: ['knee', .15], lw: ['hand', .13], rw: ['hand', .13], hip: ['hip', .26], neck: ['back', .3] };
  function landings(clip) {
    Rig.prepare(clip); const { n, names, F, A, B } = clip.film, list = [], ms = 1000 / 60;
    for (const X of [A, B]) for (const k in PARTS) {
      const [fx, near] = PARTS[k], q = names.indexOf(k) * 3, at = (i, c) => X[Math.max(0, Math.min(n - 1, i)) * F + q + c], v = i => (at(i, 1) - at(i - 1, 1)) * 60, pan = i => Math.max(-.4, Math.min(.4, at(i, 0) * .35));
      for (let i = 2; i < n - 1; i++) if (v(i) < -.3 && v(i + 1) >= -.3 && at(i + 1, 1) < near) { // the fall has just ended
        let fast = 0, top = 0; for (let b = Math.max(1, i - 18); b <= i; b++) { if (b > i - 9) fast = Math.max(fast, -v(b)); top = Math.max(top, at(b, 1) - at(i + 1, 1)); }
        if (top > .035) list.push([i * ms, fx, .1, pan(i), Math.min(1, fast / 3.4)]);
      }
      if (fx === 'foot') for (let i = 1, from = 0; i < n; i++) { // or it slid there without leaving the mat
        const go = at(i, 1) < .1 && Math.hypot(at(i, 0) - at(i - 1, 0), at(i, 2) - at(i - 1, 2)) * 60 > .22; if (go && !from) from = i;
        if (from && (!go || i === n - 1)) { const far = Math.hypot(at(i, 0) - at(from - 1, 0), at(i, 2) - at(from - 1, 2)), d = (i - from) / 60; if (far > .05 && d > .07) list.push([from * ms, 'scuff', Math.min(.6, d), pan(i), Math.min(1, far / .35)]); from = 0; }
      }
    }
    if (clip.tap) { const b = clip.marks[clip.marks.length - 1].b + Rig.TAP.at[0] - 60, e = clip.marks[clip.marks.length - 1].b + Rig.TAP.free; for (let i = list.length; i--;) if (list[i][1] === 'hand' && list[i][0] > b && list[i][0] < e) list.splice(i, 1); } // taps have their own sound
    list.sort((a, b) => a[0] - b[0]); const out = []; // two knees, or a bounce, within a twentieth of a second are heard as one
    for (const e of list) { const same = out.find(o => o[1] === e[1] && e[0] - o[0] < (e[1] === 'scuff' ? 160 : 55)); if (same) same[4] = Math.min(1, Math.max(same[4], e[4]) + .08); else out.push(e); }
    return out;
  }
  function events(clip) { // [time in clip, effect, seconds, pitch, volume]
    if (clip.sfx) return clip.sfx; const list = [];
    clip.keys.forEach((k, i) => {
      if (!i) return; const m = clip.marks[i], id = k.src || clip.id, voice = VOICE[id], sub = clip.p === 'submission', d = (m.b - m.a) / 1000;
      if (k.hit && !sub) { const v = voice || ['punch', 1, .24]; if (id === 'check' && k.hit[0] === 'b') { list.push([m.a, 'swing', d, 1.1, .24], [m.b, 'punch', d]); } else list.push([m.a, 'swing', d, v[1], v[2]], [m.b, v[0], d]); }
      else if (sub && k.hit) list.push([m.a, 'squeeze', d], ...(clip.tap ? Rig.TAP.at : []).map(t => [m.b + t, 'tap', d]));
      else if (k.e === 'fall') list.push([m.a, 'swing', d, .5, .16]);
      else if (k.e === 'snap') list.push([m.a, 'swing', d, .7, .2]);
      else if (clip.fence !== undefined) list.push([m.a, 'fence', d]);
      else if (k.d >= 200 && !clip.keys[i - 1].hit && !['stance', 'clinch'].includes(clip.from)) list.push([m.a, 'rustle', d]);
    });
    return clip.sfx = list.concat(landings(clip)).filter(e => e[0] >= 0).sort((a, b) => a[0] - b[0]);
  }
  const fire = ([, fx, d, p, v], when, rate = 1) => { const t = Math.max(when, .1); return fx === 'swing' ? swing(t, d / rate, p * Math.max(.55, Math.sqrt(rate)), v) : FX[fx](t, d / rate, p, v); }; // a breath starts just before its blow, and nothing can be set before the sound clock's zero
  const CUES = { // the round timer: a struck ring bell, and the wooden clapper that warns of the last ten seconds
    bell: t => { noise(t, { f: 3800, q: .8, a: .0008, len: .02, v: .3 }); for (const [r, g, l] of [[.5, .12, 1.5], [1, .3, 1.7], [1.004, .16, 1.6], [2.01, .22, 1.1], [2.74, .16, .8], [4.1, .1, .5], [5.4, .06, .3]]) tone(t, { f: 660 * r, to: 659 * r, a: .001, len: l, v: g, send: .3 }); },
    clap: t => { noise(t, { f: 2300, q: 1.5, a: .0006, len: .03, v: .8 }); tone(t, { f: 1180, to: 1020, a: .0006, len: .045, v: .5, type: 'triangle' }); tone(t, { f: 640, to: 560, a: .0006, len: .05, v: .35 }); }
  };
  const live = () => !!ctx && ctx.state === 'running';
  return {
    FX, events, fire, use, get on() { return on; }, get blocked() { return on && !live(); }, // blocked: wanted, but the browser is waiting for the visitor's first click or key
    listen(f) { tell = f; f(); },
    set(v) { on = v; try { localStorage.setItem('cornerwork.sound', v ? 'on' : 'off'); } catch {} if (v) this.wake(); tell(); },
    toggle() { if (on && (!live() || performance.now() - woke < 700)) { this.wake(); woke = -1e9; tell(); } else this.set(!on); }, // the click that unlocks the sound must not also switch it off
    wake() { try { if (!ctx) { use(new (window.AudioContext || window.webkitAudioContext)()); ctx.onstatechange = () => { if (live()) woke = performance.now(); tell(); }; } if (!live()) { ctx.resume().catch(() => {}); } } catch {} },
    CUES, cue(k, times = k === 'clap' ? 3 : 1) { if (on && live()) for (let i = 0; i < times; i++) CUES[k](ctx.currentTime + .01 + i * (k === 'clap' ? .16 : .42)); },
    play(clip, from, to, rate) { if (!on || !live()) return; for (const e of events(clip)) if (e[0] >= from && e[0] < to) fire(e, ctx.currentTime + .005, rate); }
  };
})();
