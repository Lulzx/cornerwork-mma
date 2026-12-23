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
    slam: t => { // hips, then back, then arms and heels
      tone(t, { f: 118, to: 36, len: .5, v: 1.25, drop: .25, send: .8 }); noise(t, { f: 700, to: 150, q: .5, type: 'lowpass', len: .26, v: 1.7, dark: true }); noise(t + .002, { f: 1500, to: 800, q: .7, len: .06, v: .55 }); noise(t + .012, { f: 260, to: 90, q: 1.2, len: .4, v: .7, dark: true });
      for (const [d, v, p] of [[.065, .55, -.3], [.12, .38, .35], [.19, .24, -.2]]) blow(t + vary(d, .15), { snap: .1 * v, skin: .75 * v, pitch: .8, flesh: v, body: v * .7, low: 64, len: .8, pan: p }); huff(t + .1, .15); },
    rustle: (t, d) => { const L = Math.min(.6, Math.max(.14, d)), n = Math.round(L * 14); for (let i = 0; i < n; i++) noise(t + L * (i + Math.random() * .8) / n, { f: vary(2300, .35), to: vary(1700, .3), q: .8, a: .018, len: .05, v: .07 * Math.sin(Math.PI * (i + .5) / n) + .015, pan: side(), send: .4 }); noise(t, { f: 380, to: 260, q: .8, a: L * .4, len: L * .4, v: .16, dark: true, send: .3 }); },
    step: t => { const p = side(); noise(t, { f: vary(330), to: 150, q: .8, type: 'lowpass', len: .07, v: .55, dark: true, pan: p }); tone(t, { f: vary(125), to: 62, len: .07, v: .22, pan: p }); noise(t + .004, { f: vary(2400, .2), q: 1, len: .02, v: .07, pan: p }); if (Math.random() < .25) noise(t + .02, { f: vary(1300, .2), to: 1900, q: 9, a: .015, len: .05, v: .07, pan: p }); }, // bare foot on canvas, with the odd squeak
    squeeze: t => { for (let i = 0; i < 7; i++) noise(t + i * .07, { f: vary(420 + i * 45, .1), to: 380 + i * 60, q: 6, a: .025, len: .06, v: .42 + i * .05, pan: side() }); noise(t, { f: 900, to: 620, q: 2.5, a: .2, len: .35, v: .3, send: .5 }); },
    tap: t => { for (let i = 0; i < 3; i++) blow(t + i * vary(.165, .05), { snap: .2, skin: .55, pitch: .95, flesh: .5, body: .35, low: 82, len: .7, pan: .25 }); },
    fence: t => { for (let i = 0; i < 16; i++) { const d = i * .028 + Math.random() * .02, f = vary(2900, .4); tone(t + d, { f, to: f * .97, len: .11, v: .05 * Math.exp(-i * .12), type: 'triangle', pan: side(), send: 1 }); } noise(t, { f: 4300, q: 1.2, len: .28, v: .07 }); tone(t, { f: 150, to: 70, len: .16, v: .45 }); }
  };
  // [landing sound, swing pitch, swing volume]
  const VOICE = { jab: ['jab', 1.5, .16], cross: ['punch', 1.1, .24], hook: ['punch', .95, .24], uppercut: ['heavy', .9, .22], overhand: ['heavy', .75, .3], bodyhook: ['bodyshot', .85, .2], slip: ['punch', 1.1, .24],
    lowkick: ['slap', .7, .32], highkick: ['slap', .85, .4], teep: ['push', .6, .22], knee: ['bodyshot', .55, .2], elbow: ['crack', 1.4, .2], check: ['clack', .7, .3], sidekick: ['push', .65, .3], backkick: ['heavy', .6, .4], backfist: ['punch', .8, .38],
    gnp: ['heavy', .9, .22], standup: ['push', .7, .18], sprawl: ['slam', .5, .2] };
  function events(clip) { // [time in clip, effect, seconds, pitch, volume]
    if (clip.sfx) return clip.sfx; const list = [];
    clip.keys.forEach((k, i) => {
      if (!i) return; const m = clip.marks[i], id = k.src || clip.id, voice = VOICE[id], sub = clip.p === 'submission', d = (m.b - m.a) / 1000;
      if (k.hit && !sub) { const v = voice || ['punch', 1, .24]; if (id === 'check' && k.hit[0] === 'b') { list.push([m.a, 'swing', d, 1.1, .24], [m.b, 'punch', d]); } else list.push([m.a, 'swing', d, v[1], v[2]], [m.b, v[0], d]); }
      else if (sub && k.hit) list.push([m.a, 'squeeze', d], [m.b + 380, 'tap', d]);
      else if (k.e === 'fall') list.push([m.a, 'swing', d, .5, .16], [m.b - 15, 'slam', d]);
      else if (k.e === 'snap') list.push([m.a, 'swing', d, .7, .2], [m.b, 'step', d], [m.b, 'rustle', .25]);
      else if (clip.fence !== undefined) list.push([m.a, 'fence', d], [m.b, 'step', d]);
      else if (k.d >= 200) list.push(clip.keys[i - 1].hit || ['stance', 'clinch'].includes(clip.from) ? [m.b, 'step', d] : [m.a, 'rustle', d]);
    });
    return clip.sfx = list.filter(e => e[0] >= 0);
  }
  const fire = ([, fx, d, p, v], t, rate = 1) => fx === 'swing' ? swing(t, d / rate, p * Math.max(.55, Math.sqrt(rate)), v) : FX[fx](t, d / rate);
  const live = () => !!ctx && ctx.state === 'running';
  return {
    FX, events, fire, use, get on() { return on; }, get blocked() { return on && !live(); }, // blocked: wanted, but the browser is waiting for the visitor's first click or key
    listen(f) { tell = f; f(); },
    set(v) { on = v; try { localStorage.setItem('cornerwork.sound', v ? 'on' : 'off'); } catch {} if (v) this.wake(); tell(); },
    toggle() { if (on && (!live() || performance.now() - woke < 700)) { this.wake(); woke = -1e9; tell(); } else this.set(!on); }, // the click that unlocks the sound must not also switch it off
    wake() { try { if (!ctx) { use(new (window.AudioContext || window.webkitAudioContext)()); ctx.onstatechange = () => { if (live()) woke = performance.now(); tell(); }; } if (!live()) { ctx.resume().catch(() => {}); } } catch {} },
    play(clip, from, to, rate) { if (!on || !live()) return; for (const e of events(clip)) if (e[0] >= from && e[0] < to) fire(e, ctx.currentTime + .005, rate); }
  };
})();
