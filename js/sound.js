/* Sound effects, synthesised on the fly. Each move gets its own swing and landing sound. */
const Sound = (() => {
  let ctx, out, hiss, on = true; try { on = localStorage.getItem('cornerwork.sound') !== 'off'; } catch {}
  function use(c) { // point the synth at an audio context (a live one, or an offline one for testing)
    ctx = c; const lim = c.createDynamicsCompressor(); lim.threshold.value = -14; lim.ratio.value = 6; out = c.createGain(); out.gain.value = .7; out.connect(lim); lim.connect(c.destination);
    hiss = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const env = (t, a, peak, len) => { const g = ctx.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + len); g.connect(out); return g; };
  function noise(t, { f, to = f, q = 1, type = 'bandpass', a = .003, len = .1, v = .4 }) {
    const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(); s.buffer = hiss; s.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(to, t + a + len);
    s.connect(b); b.connect(env(t, a, v, len)); s.start(t, Math.random() * .8); s.stop(t + a + len + .03);
  }
  function tone(t, { f, to, a = .003, len = .15, v = .6, type = 'sine' }) { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + a + len); o.connect(env(t, a, v, len)); o.start(t); o.stop(t + a + len + .03); }
  const swing = (t, d, p, v) => { const L = Math.max(.09, d); noise(t, { f: 260 * p, to: 1500 * p, q: 1.6, a: L * .8, len: L * .35, v }); };
  const FX = {
    jab: t => { noise(t, { f: 2600, q: .8, len: .045, v: .55 }); tone(t, { f: 210, to: 90, len: .07, v: .4 }); },
    punch: t => { noise(t, { f: 1700, q: .7, len: .07, v: .7 }); tone(t, { f: 170, to: 55, len: .13, v: .8 }); },
    heavy: t => { noise(t, { f: 1200, q: .6, len: .1, v: .8 }); tone(t, { f: 140, to: 38, len: .22, v: 1 }); },
    bodyshot: t => { noise(t, { f: 520, q: .8, len: .09, v: .7 }); tone(t, { f: 115, to: 42, len: .2, v: 1 }); noise(t + .09, { f: 900, to: 500, q: 2, a: .05, len: .16, v: .1 }); },
    slap: t => { noise(t, { f: 3000, to: 1500, q: .5, len: .09, v: .9 }); noise(t + .012, { f: 1100, q: .9, len: .1, v: .5 }); tone(t, { f: 150, to: 60, len: .12, v: .5 }); },
    push: t => { noise(t, { f: 380, q: .7, a: .012, len: .13, v: .7 }); tone(t, { f: 95, to: 40, a: .008, len: .24, v: 1 }); },
    crack: t => { noise(t, { f: 4200, q: 1.2, len: .03, v: .8 }); tone(t, { f: 520, to: 190, len: .05, v: .45, type: 'triangle' }); tone(t, { f: 150, to: 60, len: .1, v: .5 }); },
    clack: t => { tone(t, { f: 760, to: 420, len: .06, v: .5, type: 'triangle' }); noise(t, { f: 2400, q: 2, len: .04, v: .6 }); tone(t, { f: 180, to: 80, len: .1, v: .5 }); },
    slam: t => { tone(t, { f: 90, to: 28, len: .42, v: 1.1 }); noise(t, { f: 320, to: 120, q: .5, type: 'lowpass', len: .3, v: .9 }); noise(t + .06, { f: 1800, q: .6, len: .07, v: .35 }); },
    rustle: (t, d) => { const L = Math.min(.5, Math.max(.12, d)); noise(t, { f: 1900, to: 2900, q: .7, a: L * .4, len: L * .5, v: .09 }); noise(t + L * .35, { f: 2600, to: 1700, q: .8, a: L * .2, len: L * .4, v: .06 }); },
    step: t => { noise(t, { f: 420, q: .8, len: .05, v: .22 }); tone(t, { f: 110, to: 60, len: .06, v: .22 }); },
    squeeze: t => { for (let i = 0; i < 5; i++) noise(t + i * .07, { f: 500 + i * 60, q: 7, a: .02, len: .05, v: .16 }); },
    tap: t => { for (let i = 0; i < 3; i++) { noise(t + i * .17, { f: 1300, q: .8, len: .045, v: .5 }); tone(t + i * .17, { f: 170, to: 90, len: .06, v: .4 }); } },
    fence: t => { for (let i = 0; i < 9; i++) tone(t + i * .035 + Math.random() * .015, { f: 2100 + Math.random() * 2600, to: 1800, len: .07, v: .05, type: 'triangle' }); noise(t, { f: 5200, q: 1.5, len: .25, v: .06 }); }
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
  return {
    FX, events, fire, use, get on() { return on; },
    set(v) { on = v; try { localStorage.setItem('cornerwork.sound', v ? 'on' : 'off'); } catch {} if (v) this.wake(); },
    wake() { try { if (!ctx) use(new (window.AudioContext || window.webkitAudioContext)()); if (ctx.state === 'suspended') ctx.resume(); } catch {} },
    play(clip, from, to, rate) { if (!on || !ctx || ctx.state !== 'running') return; for (const e of events(clip)) if (e[0] >= from && e[0] < to) fire(e, ctx.currentTime + .005, rate); }
  };
})();
