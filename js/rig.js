/* Two jointed fighters, posed by keyframes and solved with two-bone IK.
   World: metres, y up, camera on +z. Red starts on the left facing +x.
   A pose lists points (hip, neck, hands, feet) and directions (which way hips and chest face).
   A point may instead name a joint on the opponent ('o.head') or oneself ('s.le'), optionally with an offset. */
const Rig = (() => {
  const V = {
    add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
    sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
    mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
    mad: (a, b, s) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s],
    dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
    cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
    len: a => Math.hypot(a[0], a[1], a[2]),
    norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
    lerp: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t],
    ortho: (a, n) => V.norm(V.mad(a, n, -V.dot(a, n)))
  };
  const L = { spine: 0.49, ua: 0.29, fa: 0.27, th: 0.44, sh: 0.43 };
  // Each man's own proportions, from the published tale of the tape: red 178 cm tall with a 178 cm reach, blue 175 cm with
  // 188 cm, both with a 40 inch leg reach. Reach = 2 x (half the shoulders .18 + arm + fist .185).
  const BUILD = { a: { spine: .49, ua: .272, fa: .253, th: .44, sh: .43 }, b: { spine: .475, ua: .296, fa: .279, th: .436, sh: .424 } };
  const POINTS = ['hip', 'neck', 'lh', 'rh', 'lf', 'rf'];
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

  /* ---------- what a human joint can do ---------- */
  const RAD = Math.PI / 180;
  // bring v within `max` degrees of `ref`, turning it the short way; both are unit vectors
  const within = (v, ref, max) => { const c = V.dot(v, ref), lim = Math.cos(max * RAD); if (c >= lim) return v; let side = V.mad(v, ref, -c); if (V.len(side) < 1e-4) side = V.ortho([.31, .9, .3], ref); return V.add(V.mul(ref, lim), V.mul(V.norm(side), Math.sin(max * RAD))); };
  // turn from one direction to another at an even rate; opposite directions go round the vertical
  const turnTo = (a, b, t) => { a = V.norm(a); b = V.norm(b); const c = clamp(V.dot(a, b), -1, 1); if (c > .995) return V.norm(V.lerp(a, b, t)); let side = V.mad(b, a, -c); if (V.len(side) < .08) side = Math.abs(a[1]) < .8 ? V.cross([0, 1, 0], a) : V.ortho([1, 0, 0], a); const w = Math.acos(c) * t; return V.add(V.mul(a, Math.cos(w)), V.mul(V.norm(side), Math.sin(w))); };
  const FOLD = { arm: .15, leg: .215 }; // closest a hand gets to its shoulder and an ankle to its hip: muscle is in the way
  // the way the elbow and the knee naturally point for a limb running along d
  const elbowRest = (J, s, d) => V.ortho(V.add(V.add(V.mul(J.up, -.8), V.mul(J.cr, .55 * s)), V.mul(J.cf, -.3 + 1.5 * Math.max(0, V.dot(d, J.up)))), d); // down and out, and forward once the hand is raised
  const kneeRest = (J, s, d) => V.ortho(V.add(V.add(J.pf, V.mul(J.up, Math.max(0, V.dot(d, J.pf)) * 1.6 + .05)), V.mul(J.pr, .18 * s)), d);
  const limitElbow = (J, s, p, d) => V.ortho(within(p, elbowRest(J, s, d), 88), d);
  const limitKnee = (J, s, p, d) => V.ortho(within(p, kneeRest(J, s, d), 62), d);
  // a hand cannot be straight behind its own shoulder, or behind the back and across it
  function limitReach(J, s, root, tgt, held) { // held: how far the hand is committed to a grip, which the whole shoulder turns to reach
    const v = V.sub(tgt, root), l = V.len(v); if (l < 1e-3) return tgt; const d = V.mul(v, 1 / l), most = .55 + .3 * held, back = -V.dot(d, J.cf); if (back < .1) return tgt;
    let side = V.mad(d, J.cf, back); const out = V.dot(side, J.cr) * s, least = -.75 - .2 * held + .75 * (1 - held) * clamp((back - .1) / .4, 0, 1); if (out < least) side = V.mad(side, J.cr, s * (least - out));
    if (back > most) side = V.mad(side, V.add(V.mul(J.up, -.7), V.mul(J.cr, .5 * s)), clamp((back - most) / (1 - most), 0, 1));
    const b = Math.min(back, most); return V.mad(root, V.add(V.mul(V.norm(side), Math.sqrt(1 - b * b)), V.mul(J.cf, -b)), l);
  }
  const grips = (k, f) => typeof k[f] === 'string' || typeof k[f][0] === 'string' ? 1 : 0;
  /* Joint angles as a clinician measures them, in degrees. Ranges follow the CDC's reference values for men aged 20-44 (hip
     flexion 130 and extension 17, knee 138, elbow 145, ankle 13 up and 55 down) with room for a loaded, trained joint. */
  const turned = (a, b, ax) => Math.atan2(V.dot(V.cross(a, b), ax), V.dot(a, b)) / RAD, past = (x, lo, hi) => Math.max(0, x - hi, lo - x) / 40;
  function hipAngles(J, s, th, sh) { // bend forward, then out to the side, then turn: out is positive
    const f = Math.atan2(V.dot(th, J.pf), -V.dot(th, J.up)), front = V.add(V.mul(J.pf, Math.cos(f)), V.mul(J.up, Math.sin(f)));
    return [f < -1.9 ? f / RAD + 360 : f / RAD, Math.asin(clamp(V.dot(th, J.pr) * s, -1, 1)) / RAD, turned(front, V.ortho(V.mul(sh, -1), th), th) * s];
  }
  function armAngles(J, s, ua, fa) { // behind the body, out to the side, and turn: out is positive
    const dn = V.mul(J.up, -1), c = V.cross(dn, ua), d = V.dot(dn, ua), z = d < -.95 ? J.cf : V.add(V.add(V.mul(J.cf, d), V.cross(c, J.cf)), V.mul(c, V.dot(c, J.cf) / (1 + d)));
    return [Math.asin(clamp(-V.dot(ua, J.cf), -1, 1)) / RAD, Math.asin(clamp(V.dot(ua, J.cr) * s, -1, 1)) / RAD, turned(V.ortho(z, ua), V.ortho(fa, ua), ua) * s, d];
  }
  // How far a bent limb is outside its joint's range, 0 when comfortable. m: elbow or knee position, p: the way it points
  // An arm raised in front turns inwards further than one held out to the side.
  function strainArm(J, s, S, m, end, p) { const ua = V.norm(V.sub(m, S)), fa = V.norm(V.sub(end, m)), [back, out, rot, d] = armAngles(J, s, ua, fa), bent = clamp((.97 - V.dot(ua, fa)) * 4, 0, 1); return past(back, -999, 50) * 2 + past(out, -40, 999) * 2 + past(rot, -78 - 45 * Math.max(0, V.dot(ua, J.cf)), 88) * bent * clamp((d + .7) * 3, 0, 1) * 1.6 + Math.max(0, V.dot(p, J.up) - .8) * 2; }
  function strainLeg(J, s, S, m, end) { const th = V.norm(V.sub(m, S)), sh = V.norm(V.sub(end, m)), [flex, out, rot] = hipAngles(J, s, th, sh), bent = clamp((.97 - V.dot(th, sh)) * 4, 0, 1); return past(flex, -18, 128) * 2 + past(out, -20, 48) * 2 + past(rot, -36, 55) * bent * 1.8; }
  // The strain functions start to complain early; this is how far a joint is past the very end of its measured range
  function beyond(J, s, leg, S, m, end) {
    const u = V.norm(V.sub(m, S)), v = V.norm(V.sub(end, m)), bent = V.dot(u, v) < .868;
    if (leg) { const [flex, out, rot] = hipAngles(J, s, u, v); return past(flex, -29.5, 139.5) + past(out, -34.5, 59.5) + (bent ? past(rot, -47.5, 69.5) : 0); }
    const [back, out, rot, d] = armAngles(J, s, u, v); return past(back, -999, 64.5) + past(out, -49.5, 999) + (bent && d > -.5 ? past(rot, -94.5 - 45 * Math.max(0, V.dot(u, J.cf)), 114.5) : 0);
  }
  // the least change to where the elbow or knee points that brings the limb back into range
  function comfort(J, s, leg, S, end, l1, l2, want, last, extra) {
    const d = V.norm(V.sub(end, S)), side = V.cross(d, want); let best = want, low = 1e9;
    for (let i = -17; i <= 18; i++) { const t = i * 10 * RAD, p = V.add(V.mul(want, Math.cos(t)), V.mul(side, Math.sin(t))), r = ik(S, end, l1, l2, p, .02), c = (leg ? strainLeg(J, s, S, r.mid, r.end) : strainArm(J, s, S, r.mid, r.end, p)) + Math.abs(t) * .16 + (last ? (1 - V.dot(p, last)) * .12 : 0) + Math.max(0, .065 - r.mid[1]) * 40 + (extra ? extra(r.mid, r.end) : 0); if (c < low) { low = c; best = p; } }
    return best;
  }
  /* An ankle points and flexes, and hardly twists. A planted foot whose shin leans too far lifts its heel and rolls onto the
     ball; a kneeling foot lies on its instep with the ankle held clear of the mat. */
  function ankle(J, s) {
    const H = J[s + 'hip'], l1 = V.len(V.sub(J[s + 'k'], H)), l2 = V.len(V.sub(J[s + 'a'], J[s + 'k'])), want = J[s + 't'], ball = V.mad(J[s + 'a'], want, .12), y0 = J[s + 'a'][1]; let t = want, sole = J[s + 'sole'], heel = 0;
    for (let q = 0; q < 4; q++) {
      const a = J[s + 'a'], sd = V.norm(V.sub(a, J[s + 'k'])), fr = V.ortho(J[s + 'kp'], sd), along = V.dot(want, sd), low = clamp((.15 - y0) / .05, 0, 1); let flat = V.mad(want, sd, -along);
      const n = V.len(flat); if (n > .02) flat = within(V.mul(flat, 1 / n), fr, 42); else flat = fr;
      const an = clamp(Math.acos(clamp(along, -1, 1)), 29 * RAD, (110 + 18 * low) * RAD); t = V.add(V.mul(sd, Math.cos(an)), V.mul(flat, Math.sin(an)));
      sole = V.ortho(V.ortho(V.mul(sd, -1), t), t); // top of the foot faces the shin
      const over = sole[1] < -.1, need = over ? .045 + .14 * Math.max(0, -t[1]) : .07 * Math.max(.3, sole[1]) + .13 * Math.max(0, -t[1]); heel = over ? 0 : clamp(-t[1], 0, .8) * low;
      if (a[1] >= need - .002) break;
      let to = [a[0], need, a[2]]; if (heel > .05) to = [ball[0] - t[0] * .12, need, ball[2] - t[2] * .12];
      const r = lift(H, ik(H, to, l1, l2, J[s + 'kp'], .02), .06); J[s + 'k'] = r.mid; J[s + 'a'] = r.end; J[s + 'kp'] = r.pole;
    }
    const a = J[s + 'a'], dip = -Math.max(0, a[1] - .02) / .14; if (t[1] < dip) { const g = Math.sqrt(1 - dip * dip) / (Math.hypot(t[0], t[2]) || 1); t = [t[0] * g, dip, t[2] * g]; }
    J[s + 't'] = t; J[s + 'sole'] = V.ortho(sole, t); J[s + 'ball'] = V.mad(a, t, .12); J[s + 'toe'] = clamp(heel * 1.1 - Math.max(0, a[1] - .2) * 6, 0, .8); // toes bend up when the heel lifts
    J[s + 'thigh'] = V.lerp(H, J[s + 'k'], .62); J[s + 'calf'] = V.lerp(J[s + 'k'], a, .4);
  }

  function ik(root, target, l1, l2, pole, least = Math.abs(l1 - l2) + .06) {
    let d = V.sub(target, root), dist = V.len(d);
    const dir = dist > 1e-4 ? V.mul(d, 1 / dist) : [0, -1, 0];
    dist = clamp(dist, least, (l1 + l2) * 0.998);
    const a = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist);
    const h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
    const p = V.ortho(pole, dir);
    return { mid: V.add(V.mad(root, dir, a), V.mul(p, h)), end: V.mad(root, dir, dist), pole: p };
  }

  // a joint that would sink into the mat swings up about its limb instead, so bones never change length
  function lift(S, r, least) {
    if (r.mid[1] >= least) return r;
    const d = V.norm(V.sub(r.end, S)), a = V.dot(V.sub(r.mid, S), d), c = V.mad(S, d, a), h = V.len(V.sub(r.mid, c)), top = Math.sqrt(Math.max(0, 1 - d[1] * d[1])); if (h * top < .01) return r;
    const u = V.ortho([0, 1, 0], d), q = V.ortho(V.mad(r.pole, u, -V.dot(r.pole, u)), d), k = clamp((least - c[1]) / (h * top), -1, 1), side = V.mad(q, u, -V.dot(q, u)), pole = V.norm(V.add(V.mul(u, k), V.mul(V.len(side) > .01 ? V.norm(side) : V.cross(d, u), Math.sqrt(1 - k * k))));
    return { mid: V.mad(c, pole, h), end: r.end, pole };
  }
  // k0, k1: poses; e: blend; opp: the opponent's joints; self: own joints from the previous pass
  // e may be one blend for the whole body or {hip, neck, limb}: the hips lead and the hands and feet follow
  function solve(k0, k1, e0, opp, self, wob, L, turn) {
    const E = typeof e0 === 'object' ? e0 : { hip: e0, neck: e0, limb: e0 }, e = E.limb;
    const point = (k, f) => {
      const v = k[f];
      if (typeof v === 'string' || typeof v[0] === 'string') {
        const [ref, x = 0, y = 0, z = 0] = typeof v === 'string' ? [v] : v;
        const src = ref[0] === 's' ? self : opp, j = src && src[ref.slice(2)];
        return j ? [j[0] + x, j[1] + y, j[2] + z] : [0, 1, 0];
      }
      return v;
    };
    const P = {};
    for (const f of POINTS) P[f] = V.lerp(point(k0, f), point(k1, f), E[f] ?? e);
    if (k1.via && k0 !== k1) for (const f in k1.via) P[f] = V.mad(P[f], k1.via[f], Math.sin(Math.PI * (E[f] ?? e))); // the way round the other body on the way to this pose
    if (k1.bow && k0 !== k1) for (const f in k1.bow) P[f] = V.mad(P[f], k1.bow[f], Math.sin(2 * Math.PI * (E[f] ?? e))); // a second bend: out one way first, then back the other, as when an arm slides under a neck
    if (P.neck[1] > 1) for (const f of ['lf', 'rf']) { const a = point(k0, f), b = point(k1, f), d = Math.hypot(a[0] - b[0], a[2] - b[2]); if (d > .06 && a[1] < .13 && b[1] < .13) P[f][1] += Math.min(.07, d * .22) * Math.sin(Math.PI * e); } // a step leaves the mat
    const dir = (f, def) => turnTo(k0[f] || def, k1[f] || def, f === 'pf' ? E.hip : f === 'cf' || f === 'look' ? E.neck : e);
    const J = {};
    // free hands go round with a turning body; moved straight from pose to pose they would pass through the chest
    if (e > 0 && e < 1 && k0 !== k1) {
      const f0 = V.norm(k0.cf || k0.pf || [1, 0, 0]), f1 = V.norm(k1.cf || k1.pf || [1, 0, 0]), n0 = point(k0, 'neck'), n1 = point(k1, 'neck'), w = clamp((Math.acos(clamp(V.dot(f0, f1), -1, 1)) / RAD - 25) / 30, 0, 1) * clamp((Math.min(n0[1], n1[1]) - .75) / .15, 0, 1);
      if (w > 0) for (const h of ['lh', 'rh']) {
        if (grips(k0, h) || grips(k1, h) || Math.min(k0[h][1], k1[h][1]) < .25) continue;
        const local = (k, n, f) => { const u = V.norm(V.sub(n, point(k, 'hip'))), c = V.ortho(f, u), q = V.cross(c, u), v = V.sub(k[h], n); return [V.dot(v, c), V.dot(v, u), V.dot(v, q)]; };
        const l = V.lerp(local(k0, n0, f0), local(k1, n1, f1), e), u = V.norm(V.sub(P.neck, P.hip)), c = V.ortho(turn ? turn.cf : dir('cf', f0), u), q = V.cross(c, u), round = V.add(P.neck, V.add(V.add(V.mul(c, l[0]), V.mul(u, l[1])), V.mul(q, l[2])));
        const half = V.sub(V.lerp(k0[h], k1[h], .5), V.lerp(n0, n1, .5)), cut = clamp((.2 - V.dot(half, turnTo(f0, f1, .5))) / .1, 0, 1); // only where the straight way cuts through
        P[h] = V.lerp(P[h], round, w * cut * clamp(Math.min(e, 1 - e) / .12, 0, 1));
      }
    }
    // an arm that comes up short is helped by the body leaning in, as a person would
    const lean = self ? self.lean.slice() : [0, 0, 0]; if (self) { for (const [w, h] of [['lw', 'lh'], ['rw', 'rh']]) { const m = V.sub(P[h], self[w]), l = V.len(m), straight = V.len(V.sub(self[w], self[w[0] + 's'])) > (L.ua + L.fa) * .97; if (straight && l > .004) for (let x = 0; x < 3; x++) lean[x] += m[x] * Math.min(1, .16 / l) * .5; } const l = V.len(lean); if (l > .08) for (let x = 0; x < 3; x++) lean[x] *= .08 / l; }
    J.lean = lean; P.neck = V.add(P.neck, lean); P.hip = V.mad(P.hip, [lean[0], lean[1] * .3, lean[2]], .45);
    J.hip = [P.hip[0], Math.max(0.12, P.hip[1] + wob * 0.5), P.hip[2]];
    let sp = V.sub(P.neck, P.hip), sl = V.len(sp);
    const up = V.norm(sp), len = clamp(sl, 0.36, L.spine);
    J.neck = V.mad(J.hip, up, len);
    J.neck[1] = Math.max(0.13, J.neck[1] + wob * 0.5);
    const pf = V.ortho(turn ? turn.pf : dir('pf', [1, 0, 0]), up), pr = V.cross(pf, up);
    const cf = V.ortho(turn ? turn.cf : dir('cf', pf), up), cr = V.cross(cf, up);
    Object.assign(J, { up, pf, pr, cf, cr });
    let look = dir('look', cf); { const h = V.dot(look, up), flat = V.mad(look, up, -h), l = V.len(flat); if (l > .05) look = V.norm(V.mad(V.mul(within(V.mul(flat, 1 / l), cf, 78), l), up, h)); }
    const hu = turn ? turn.hu : within(V.norm(V.add(V.mul(up, 1), V.mul(dir('hu', V.norm(V.mad(up, look, 0.35))), 1))), up, 55);
    const hf = V.ortho(turn ? turn.hf : look, hu);
    J.hu = hu; J.hf = hf;
    J.head = V.mad(V.mad(J.neck, hu, 0.2), hf, 0.03);
    if (J.head[1] < 0.12) J.head[1] = 0.12;
    const hr = V.cross(hf, hu);
    J.face = V.mad(V.mad(J.head, hf, 0.17), hu, -0.03);
    J.chin = V.mad(V.mad(J.head, hf, 0.1), hu, -0.17);
    J.throat = V.mad(V.mad(J.neck, hf, 0.08), hu, 0.07);
    J.nape = V.mad(V.mad(J.neck, hf, -0.08), hu, 0.09);
    J.occ = V.mad(J.head, hf, -0.13);
    J.earl = V.mad(J.head, hr, -0.12); J.earr = V.mad(J.head, hr, 0.12);
    J.chest = V.mad(V.mad(J.neck, up, -0.16), cf, 0.13);
    J.back = V.mad(V.mad(J.neck, up, -0.2), cf, -0.15);
    J.belly = V.mad(V.mad(J.hip, up, 0.17), cf, 0.14);
    J.small = V.mad(V.mad(J.hip, up, 0.12), pf, -0.15);
    J.liver = V.mad(V.mad(V.mad(J.hip, up, 0.2), cr, 0.16), cf, 0.05);
    const ls = V.mad(V.mad(J.neck, cr, -0.18), up, -0.045), rs = V.mad(V.mad(J.neck, cr, 0.18), up, -0.045);
    const reach = (s, h) => { const d = V.sub(h, s); return V.mad(s, V.norm(d), 0.05 * clamp((V.len(d) - 0.3) / 0.3, 0, 1)); };
    const roll = f => V.lerp(k0[f] || [0, 0, 0], k1[f] || [0, 0, 0], e); // a shoulder a pose rolls forward or lifts
    J.ls = V.add(reach(ls, P.lh), roll('lsh')); J.rs = V.add(reach(rs, P.rh), roll('rsh'));
    J.lhip = V.mad(V.mad(J.hip, pr, -0.095), up, -0.03); J.rhip = V.mad(V.mad(J.hip, pr, 0.095), up, -0.03);
    const floor = (p, m) => p[1] < m ? [p[0], m, p[2]] : p;
    const eDef = s => V.norm(V.add(V.add(V.mul(up, -0.8), V.mul(cr, 0.5 * s)), V.mul(cf, -0.25)));
    const kDef = s => V.norm(V.mad(pf, pr, 0.28 * s));
    const arm = (s, side, root, tgt) => {
      const to = limitReach(J, s, root, floor(tgt, 0.05), grips(k0, side + 'h') * (1 - e) + grips(k1, side + 'h') * e), r = ik(root, to, L.ua, L.fa, limitElbow(J, s, V.ortho(dir(side + 'e', eDef(s)), V.norm(V.sub(to, root))), V.norm(V.sub(to, root))), FOLD.arm);
      J[side + 'e'] = floor(r.mid, 0.05); J[side + 'w'] = r.end; J[side + 'ep'] = r.pole;
      const d = V.norm(V.sub(r.end, r.mid)); J[side + 'fist'] = V.mad(r.end, d, 0.07);
    };
    arm(-1, 'l', J.ls, P.lh); arm(1, 'r', J.rs, P.rh);
    const leg = (s, side, root, tgt) => {
      const to = floor(tgt, 0.075), d0 = V.norm(V.sub(to, root)), r = ik(root, to, L.th, L.sh, limitKnee(J, s, V.ortho(dir(side + 'k', kDef(s)), d0), d0), FOLD.leg);
      const k = floor(r.mid, 0.06), a = r.end, sd = V.norm(V.sub(a, k));
      J[side + 'k'] = k; J[side + 'a'] = a; J[side + 'kp'] = r.pole;
      J[side + 'thigh'] = V.lerp(root, k, 0.62); J[side + 'calf'] = V.lerp(k, a, 0.4);
      const front = V.ortho(V.mad(r.pole, V.sub(k, root), 0.6), sd);
      const low = clamp((0.2 - a[1]) / 0.08, 0, 1), vert = clamp((-sd[1] - 0.35) / 0.35, 0, 1);
      const flat = V.norm([front[0], 0, front[2]]);
      let t = V.norm(V.add(V.mul(front, 0.75), V.mul(sd, 0.55)));
      t = V.norm(V.lerp(t, flat, low * vert));
      t = V.norm(V.lerp(t, V.norm([sd[0], Math.max(sd[1], -0.1), sd[2]]), low * (1 - vert)));
      const toe = dir(side + 't', t);
      const dip = -(Math.max(a[1], .075) - .07) / .2; // keep the toes above the mat
      if (toe[1] < dip) { const h = Math.hypot(toe[0], toe[2]) || 1, k = Math.sqrt(1 - dip * dip) / h; toe[0] *= k; toe[2] *= k; toe[1] = dip; }
      // top of the foot: a quarter turn from the toes in the plane of the shin, so it is defined at every ankle angle
      const top = V.norm(V.add(V.mul(front, V.dot(toe, sd)), V.mul(sd, -V.dot(toe, front) - .1)));
      J[side + 't'] = toe; J[side + 'sole'] = V.norm(V.lerp(top, [0, 1, 0], low * vert));
      J[side + 'ball'] = V.mad(a, toe, 0.12);
    };
    leg(-1, 'l', J.lhip, P.lf); leg(1, 'r', J.rhip, P.rf);
    return J;
  }

  /* ---------- meshes ---------- */
  let T; // three.js arrives after the page is already readable
  const INK = 0x1b1512;
  let ok = true, renderer, scene, camera, figs, star, fence, mat;

  function loft(sec, n = 16) {
    const g = new T.BufferGeometry(), pos = [], idx = [], m = sec.length;
    for (const [y, rx, rz, ox = 0, oz = 0] of sec)
      for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; pos.push(ox + Math.cos(a) * rx, y, oz + Math.sin(a) * rz); }
    const q = (r, i) => r * n + i % n;
    for (let r = 0; r < m - 1; r++) for (let i = 0; i < n; i++) idx.push(q(r, i), q(r + 1, i), q(r + 1, i + 1), q(r, i), q(r + 1, i + 1), q(r, i + 1));
    const a = sec[0], z = sec[m - 1], ia = m * n, iz = ia + 1;
    pos.push(a[3] || 0, a[0] - Math.min(a[1], a[2]) * 0.35, a[4] || 0, z[3] || 0, z[0] + Math.min(z[1], z[2]) * 0.35, z[4] || 0);
    for (let i = 0; i < n; i++) idx.push(ia, q(0, i), q(0, i + 1), iz, q(m - 1, i + 1), q(m - 1, i));
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    return g;
  }
  const ball = (r, sx = 1, sy = 1, sz = 1) => { const g = new T.SphereGeometry(r, 16, 12); g.scale(sx, sy, sz); g.computeVertexNormals(); return g; };

  function makeFigure(c) {
    const root = new T.Group(); scene.add(root);
    const ramp = new T.DataTexture(new Uint8Array([140, 205, 255]), 3, 1, T.LuminanceFormat);
    ramp.minFilter = ramp.magFilter = T.NearestFilter; ramp.needsUpdate = true;
    const toon = color => new T.MeshToonMaterial({ color, gradientMap: ramp });
    const M = { skin: toon(c.skin), kit: toon(c.kit), dark: toon(c.dark), hair: toon(c.hair), beard: toon(c.beardColor || c.hair), ink: toon(INK), trim: toon(0xffffff) };
    const line = new T.ShaderMaterial({
      side: T.BackSide, uniforms: { w: { value: 0.0075 }, c: { value: new T.Color(INK) } },
      vertexShader: 'uniform float w;void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position+normal*w,1.);}',
      fragmentShader: 'uniform vec3 c;void main(){gl_FragColor=vec4(c,1.);}'
    });
    const parts = {};
    const part = (name, geo, m, outline = true, parent = root) => {
      const g = new T.Mesh(geo, M[m]); g.castShadow = true; g.receiveShadow = true; g.frustumCulled = false; parent.add(g);
      if (outline) { const o = new T.Mesh(geo, line); o.frustumCulled = false; g.add(o); }
      return name ? (parts[name] = g) : g;
    };
    const ua = loft([[-0.01, .048, .05], [.08, .055, .06], [.17, .05, .056, 0, .006], [.26, .04, .042], [.3, .037, .038]]);
    const sleeve = loft([[-0.015, .058, .06], [.06, .066, .07], [.15, .064, .068]]);
    const fa = loft([[-0.02, .036, .036], [.06, .047, .045], [.15, .039, .036], [.27, .027, .03]]);
    const th = loft([[0, .08, .088], [.12, .086, .094], [.28, .067, .076], [.41, .051, .056], [.45, .047, .048]]);
    const cuff = loft([[-0.03, .092, .096], [.1, .104, .11], [.24, .102, .112]]);
    const sh = loft([[-0.02, .044, .046], [.09, .054, .063, 0, -.018], [.2, .047, .054, 0, -.016], [.34, .031, .034], [.43, .031, .036]]);
    const foot = loft([[-.075, .024, .026, 0, -.04], [-.045, .036, .04, 0, -.03], [.02, .04, .045, 0, -.025], [.1, .045, .03, 0, -.042], [.165, .046, .02, 0, -.052], [.195, .034, .013, 0, -.056]]);
    for (const s of ['l', 'r']) {
      part(s + 'ua', ua, 'skin'); part(null, sleeve, c.bare ? 'skin' : 'kit', true, parts[s + 'ua']);
      const d = part(null, ball(.066), c.bare ? 'skin' : 'kit', true, parts[s + 'ua']); d.position.y = .005;
      part(s + 'fa', fa, 'skin');
      const wrap = part(null, loft([[.2, .037, .039], [.265, .035, .038]]), 'ink', false, parts[s + 'fa']);
      const glove = part(null, ball(.05, .82, 1, 1), 'dark', true, parts[s + 'fa']); glove.position.set(0, .315, .006);
      const fing = part(null, ball(.034, 1.05, .8, .9), 'skin', true, parts[s + 'fa']); fing.position.set(0, .345, .035);
      const thumb = part(null, ball(.019, 1, 1.5, 1), 'skin', true, parts[s + 'fa']); thumb.position.set(s === 'l' ? .038 : -.038, .315, .035);
      part(s + 'th', th, 'skin'); part(null, cuff, 'kit', true, parts[s + 'th']);
      part(s + 'sh', sh, 'skin'); part(s + 'ft', foot, 'skin');
    }
    part('pel', loft([[-.13, .07, .065], [-.09, .13, .1], [-.02, .152, .116], [.06, .146, .11], [.12, .136, .102]]), 'kit');
    part(null, loft([[.085, .149, .115], [.125, .144, .11]]), 'trim', false, parts.pel);
    part('neck', loft([[-0.03, .062, .06], [.06, .05, .05], [.16, .048, .05]]), 'skin');
    part('head', loft([[-.128, .03, .03, 0, .05], [-.108, .05, .055, 0, .034], [-.06, .066, .082, 0, .014], [.01, .075, .095], [.065, .074, .093], [.105, .056, .072], [.128, .025, .034]]), 'skin');
    const H = parts.head;
    part(null, loft([[-.045, .06, .045, 0, -.052], [.01, .081, .07, 0, -.032], [.06, .082, .094, 0, -.01], [.105, .064, .084, 0, -.004], [.137, .03, .042]]), 'hair', true, H);
    if (c.beard) part(null, loft([[-.137, .03, .03, 0, .052], [-.112, .056, .06, 0, .034], [-.065, .07, .074, 0, .018], [-.05, .069, .05, 0, .0]]), 'beard', true, H);
    for (const x of [-1, 1]) {
      const ear = part(null, ball(.02, .55, 1.2, .9), 'skin', true, H); ear.position.set(x * .077, -.01, -.004);
      const eye = part(null, ball(.0095, 1, 1.35, .6), 'ink', false, H); eye.position.set(x * .031, .004, .091);
      const brow = part(null, ball(.012, 1.7, .42, .6), 'ink', false, H); brow.position.set(x * .032, .031, .092); brow.rotation.z = x * .22;
    }
    const nose = part(null, ball(.014, .85, 1.35, 1.1), 'skin', true, H); nose.position.set(0, -.018, .1);
    const mouth = part(null, ball(.012, 1.7, .3, .5), 'ink', false, H); mouth.position.set(0, -.064, .094);

    // torso: a skin of rings swept between hips and shoulders, so it bends and twists
    const rings = [[0, .136, .1], [.16, .137, .1], [.34, .15, .11], [.52, .167, .122], [.7, .18, .127], [.84, .176, .114], [.94, .135, .088], [1, .075, .068]], n = 20;
    const tg = loft(rings.map(r => [r[0], r[1], r[2]]), n); part('torso', tg, c.bare ? 'skin' : 'kit');
    const mtx = new T.Matrix4(), v3 = (a) => new T.Vector3(a[0], a[1], a[2]);
    function place(p, at, y, z) { // y: bone axis, z: front hint
      const Y = V.norm(y), Z = V.ortho(z, Y), X = V.cross(Y, Z);
      mtx.makeBasis(v3(X), v3(Y), v3(Z)); p.quaternion.setFromRotationMatrix(mtx); p.position.set(at[0], at[1], at[2]);
    }
    return {
      root, parts,
      pose(J) {
        for (const s of ['l', 'r']) {
          const S = J[s + 's'], E = J[s + 'e'], W = J[s + 'w'], h = J[s + 'hip'], K = J[s + 'k'], A = J[s + 'a'];
          const ad = V.norm(V.sub(E, S)), fd = V.norm(V.sub(W, E));
          place(parts[s + 'ua'], S, ad, V.mul(J[s + 'ep'], -1));
          place(parts[s + 'fa'], E, fd, V.mad(V.mul(J[s + 'ep'], -1), J.cr, s === 'l' ? .2 : -.2));
          place(parts[s + 'th'], h, V.sub(K, h), J[s + 'kp']);
          place(parts[s + 'sh'], K, V.sub(A, K), J[s + 'kp']);
          place(parts[s + 'ft'], A, J[s + 't'], J[s + 'sole']);
        }
        place(parts.pel, J.hip, J.up, J.pf); place(parts.neck, J.neck, J.hu, J.hf); place(parts.head, J.head, J.hu, J.hf);
        const p = tg.attributes.position, a = V.mad(J.hip, J.up, .07), b = V.mad(J.neck, J.up, .02);
        const bow = clamp((L.spine - V.len(V.sub(J.neck, J.hip))) * 0.8, 0, .1);
        let i = 0;
        for (const [t, rx, rz] of rings) {
          const f = V.ortho(V.lerp(J.pf, J.cf, t), J.up), r = V.cross(f, J.up);
          const c = V.mad(V.lerp(a, b, t), f, -bow * Math.sin(Math.PI * t));
          for (let q = 0; q < n; q++) { const an = -q / n * Math.PI * 2, x = Math.cos(an) * rx, z = Math.sin(an) * rz; p.setXYZ(i++, c[0] + r[0] * x + f[0] * z, c[1] + r[1] * x + f[1] * z, c[2] + r[2] * x + f[2] * z); }
        }
        p.setXYZ(i++, a[0], a[1], a[2]); const tp = V.mad(b, J.up, .02); p.setXYZ(i, tp[0], tp[1], tp[2]);
        p.needsUpdate = true; tg.computeVertexNormals();
      }
    };
  }

  // Setting up takes a second or more on a slow phone, so it can be done a few milliseconds at a time with warm(); drawing before that finishes it in one go.
  let work = null, set = false, had = false, lost = false, retry = 0;
  /* Phones take the graphics away from a page in the background, and do not always give them back. The last frame stays on screen,
     and once the page is in view again everything is built afresh with a new connection, trying again every two seconds if refused. */
  function warm(ms) {
    if (lost) { if (document.hidden || performance.now() < retry) return false; lost = set = false; work = null; try { renderer.dispose(); } catch (e) { /* it is gone already */ } }
    if (set || !ok) return true; work = work || setUp(); const end = performance.now() + ms;
    do { const r = work.next(); if (!r.done) continue; if (!r.value && had) { lost = true; retry = performance.now() + 2000; return false; } set = true; ok = r.value; had = had || ok; return true; } while (performance.now() < end); return false;
  }
  const init = () => warm(Infinity) && ok;
  function* setUp() {
    if (!ok || !(T = window.THREE)) return false;
    try { renderer = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: false }); } catch (e) { return false; }
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; renderer.setPixelRatio(1);
    const real = !/figures=simple/.test(location.search) && window.FIGURE !== 'mannequin' && typeof Body !== 'undefined' && !!Body, tone = h => { const c = new T.Color(h); return real ? c.convertSRGBToLinear() : c; };
    if (real) { renderer.outputEncoding = T.sRGBEncoding; renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = .95; }
    scene = new T.Scene(); camera = new T.PerspectiveCamera(26, 1, .4, 30);
    scene.add(real ? new T.HemisphereLight(0xe8f0ff, 0xc98a3a, .16) : new T.HemisphereLight(0xffffff, 0xffe9c4, .5));
    if (real) { const rim = new T.DirectionalLight(0xcfe0ff, .9); rim.position.set(2.6, 2.4, -3); scene.add(rim); }
    const sun = new T.DirectionalLight(real ? 0xfff0dc : 0xffffff, real ? 1.75 : .62); sun.position.set(-1.6, 4.2, 2.6); sun.castShadow = true;
    Object.assign(sun.shadow.camera, { left: -2.2, right: 2.2, top: 2.2, bottom: -2.2, near: .5, far: 9 });
    sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0012; sun.shadow.normalBias = .035; scene.add(sun);
    mat = new T.Group(); mat.position.y = -.01; scene.add(mat);
    const disc = (r0, r1, c, y) => { const m = new T.Mesh(r0 ? new T.RingGeometry(r0, r1, 72) : new T.CircleGeometry(r1, 72), new T.MeshBasicMaterial({ color: tone(c), toneMapped: false })); m.rotation.x = -Math.PI / 2; m.position.y = y; mat.add(m); };
    disc(0, 1.75, 0xffd75e, -.012); disc(1.6, 1.68, 0xffffff, -.008);
    const sm = new T.Mesh(new T.CircleGeometry(1.75, 72), new T.ShadowMaterial({ opacity: .3, color: 0x5a2b00 })); sm.rotation.x = -Math.PI / 2; sm.receiveShadow = true; mat.add(sm);
    const look = {
      a: { skin: 0xc08a6c, kit: 0xd42a1c, dark: 0x6d100c, hair: 0x231913, beardColor: 0x37271c, lip: 0x965a4e, iris: 0x4a2e1c, size: { chest: .85, waist: 1.03, hips: .93, arm: 0, thigh: 0, calf: 0 }, beard: 1, crop: true, ears: .8, stern: 1, bare: true, band: 0x15110f, hem: 62, cut: .55,
        face: { squint: .2, brow: 1, noseLong: .55, noseOut: .5, noseWide: -.02, bridge: .12, lips: .22, mouth: -.02, cheekbone: .15, hollow: .3, jaw: .03, chin: .3, skull: -.01 },
        grow: { line: 168.1, peak: .4, temple: [[158, 6.9], [161, 6.5], [164, 6.1], [166.5, 5.5], [168, 4.9]], cheek: [[0, 154.7], [3.3, 154.8], [4.3, 155.2], [5.9, 156.8], [6.7, 159], [7.4, 161]], tash: .72 } },
      b: { skin: 0xd8a78f, kit: 0x1f52c4, dark: 0x0d2560, hair: 0x49301f, beardColor: 0x663c22, lip: 0xa05e50, iris: 0x587280, size: { chest: .92, waist: 1.02, hips: .92, arm: .04, thigh: -.01, calf: 0 }, beard: .85, ears: .6, stern: .4, bare: true, tattoos: true, band: 0xf2f2f2, hem: 62, cut: .8,
        face: { squint: .22, brow: .9, noseLong: .35, noseOut: .42, noseWide: -.12, bridge: -.02, lips: .16, mouth: .02, cheekbone: .1, hollow: .42, jaw: -.06, chin: .35, skull: -.05 },
        grow: { line: 168.9, peak: .15, temple: [[158, 7.1], [161, 6.9], [164, 6.6], [166.5, 5.9], [168.6, 4.6]], cheek: [[0, 156.9], [2.8, 157.1], [4, 157.4], [5.4, 158.8], [6.3, 160.2], [7.4, 161.5]], tash: 1 } }
    };
    // two builds of the fighters: 'real' (scanned-body mesh) and 'mannequin' (built from simple shapes)
    if (real) {
      const room = new T.Scene(), glow = (x, y, z, w, h, d, c, e) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(e), side: T.DoubleSide })); m.position.set(x, y, z); room.add(m); }; // a studio for the skin to reflect
      glow(0, 0, 0, 20, 12, 20, 0x8a7a66, .42); glow(0, -5.8, 0, 19, .2, 19, 0xffc060, .5); glow(-4, 5.5, 4, 6, .2, 5, 0xffffff, 7); glow(8, 2, -5, .2, 5, 4, 0xbcd4ff, 5); glow(-9, 1, -4, .2, 4, 3, 0xffffff, 3);
      const pm = new T.PMREMGenerator(renderer), env = pm.fromScene(room, .04).texture;
      yield; const a = yield* Body.make.steps(T, scene, look.a, env); yield; const b = yield* Body.make.steps(T, scene, look.b, env); figs = { a, b }; yield;
    } else figs = { a: makeFigure(look.a), b: makeFigure(look.b) };
    // the mark of a blow: rays around the point of contact, open in the middle so the contact itself can be seen
    const rays = fat => Array.from({ length: 9 }, (_, i) => { const a = i / 9 * Math.PI * 2, c = Math.cos(a), n = Math.sin(a), long = i % 2 ? .235 : .285, sp = new T.Shape(); [[.135 - fat, 0], [.185, .015 + fat], [long + fat * 2, 0], [.185, -.015 - fat]].forEach(([r, w], q) => sp[q ? 'lineTo' : 'moveTo'](c * r - n * w, n * r + c * w)); return sp; });
    star = new T.Group(); const [s1, s2] = [[tone(INK), .008, 8], [0xffffff, 0, 9]].map(([color, fat, order]) => { const o = new T.Mesh(new T.ShapeGeometry(rays(fat)), new T.MeshBasicMaterial({ color, toneMapped: false, depthTest: false, transparent: true })); o.renderOrder = order; return o; });
    star.add(s1, s2); scene.add(star);
    fence = new T.Group(); const lm = new T.LineBasicMaterial({ color: tone(INK), transparent: true, opacity: .55 }), pts = [];
    const W = 1.15, HT = 1.55; for (let i = -14; i <= 14; i++) for (const s of [-1, 1]) { // chain-link diagonals clipped to the panel
      const z0 = i * .16; let A = [z0, 0], B = [z0 + s * HT, HT];
      const cl = (P, Q) => { const lim = P[0] < -W ? -W : P[0] > W ? W : null; if (lim === null) return P; const k = (lim - P[0]) / (Q[0] - P[0]); return [lim, P[1] + (Q[1] - P[1]) * k]; };
      if ((A[0] < -W && B[0] < -W) || (A[0] > W && B[0] > W)) continue; const a2 = cl(A, B), b2 = cl(B, A);
      pts.push(new T.Vector3(0, a2[1], a2[0]), new T.Vector3(0, b2[1], b2[0]));
    }
    fence.add(new T.LineSegments(new T.BufferGeometry().setFromPoints(pts), lm));
    const pad = (x, y, z, w, h, d) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshStandardMaterial({ color: tone(0x2b2320), roughness: .6 })); m.position.set(x, y, z); fence.add(m); };
    pad(0, HT + .04, 0, .09, .1, W * 2 + .1); pad(0, HT / 2, -W, .09, HT, .09); pad(0, HT / 2, W, .09, HT, .09);
    scene.add(fence);
    return true;
  }

  /* ---------- clips ---------- */
  const EASE = { smooth: t => t * t * (3 - 2 * t), snap: t => t * t * (1.6 - .6 * t), out: t => 1 - (1 - t) ** 2.2, fall: t => t ** 1.7, back: t => 1 - (1 - t) ** 2 * (1 + .6 * t) };
  function timing(clip) { // [{t0 arrive start, t1 arrive end, t2 hold end}]
    let t = 0; clip.marks = clip.keys.map((k, i) => { const a = t, b = a + (i ? k.d : 0); t = b + k.h; return { a, b, c: t }; }); clip.total = t;
    // a pose marked `go` is only passed through, as when a body is falling: its speed carries across instead of stopping there. on: speed at the start and end of the way in, against the average
    const far = (p, k) => ['hip', 'neck'].map(j => V.sub(k.b[j], p.b[j])).flat();
    clip.keys.forEach((k, i) => { k.on = null; }); clip.keys.forEach((k, i) => {
      const q = clip.keys[i + 1]; if (!k.go || !q || !i) return; const d1 = far(clip.keys[i - 1], k), d2 = far(k, q), l1 = Math.hypot(...d1) || 1e-6, l2 = Math.hypot(...d2) || 1e-6, same = Math.max(0, d1.reduce((s, x, n) => s + x * d2[n], 0) / l1 / l2), v1 = l1 / k.d, v2 = l2 / q.d, v = Math.min((v1 + v2) / 2, v1 * 2, v2 * 1.6) * same;
      k.on = [k.on ? k.on[0] : 0, v / v1]; q.on = [v / v2, q.e === 'fall' ? 1.7 : 0]; });
    return clip;
  }
  /* A combination is made from the finished films of its moves, so each part is exactly the motion of that move on its own.
     A move ends back in stance; its last frames melt into the opening stance of the next, over longer when the two are further apart. */
  const PAUSE = 50, LONG = 110; // the longest a pose is held on the way through a combination; alone, a move waits longer so it can be studied
  // where a move's own film should be read, at a time in its shortened version: holds are hurried through, starting and ending at normal speed
  const hurry = m => {
    const cuts = [], PAUSE_ = m.p === 'takedown' ? LONG : PAUSE; let saved = 0; m.keys.forEach((k, i) => { const q = m.marks[i], h = q.c - q.b; if (i && i < m.keys.length - 1 && h > PAUSE_) { const cut = Math.floor((h - PAUSE_) * HZ / 1000) * 1000 / HZ; if (cut > 0) { cuts.push({ at: q.b - saved, b: q.b, h, p: h - cut }); saved += cut; } } });
    return { cuts, short: t => t - cuts.reduce((s, c) => s + (t <= c.b ? 0 : t >= c.b + c.h ? c.h - c.p : (t - c.b) * (1 - c.p / c.h)), 0),
      own: t => { let r = t; for (const c of cuts) { if (t < c.at) break; const u = (t - c.at) / c.p, e = c.p / c.h; if (u >= 1) r += c.h - c.p; else { r = c.b + c.h * (((2 * e - 2) * u + 3 - 3 * e) * u * u + e * u); break; } } return r; } };
  };
  const EARLY = .7, INTO = 16, LAP = 18, ROOM = .8, HEAVY = 6, SHOOT = 12, KICKS = new Set(['lowkick', 'highkick', 'teep', 'sidekick']); // a punch hands over this far before it is home, as the next one loads; a kicking foot comes down first. Before a shot the body needs time to stop rising, or it would have to drop faster than it can fall
  const REACH = 50; // extra frames of melting for each metre between the two poses
  function join(moves) {
    const keys = [], marks = [], parts = [], ms = 1000 / HZ; let at = 0, lap = 0, into = 0; // at: the frame of the joined film where the next part starts
    const apart = (p, k) => Math.max(...['a', 'b'].flatMap(w => ['hip', 'neck', 'lf', 'rf', 'lh', 'rh'].map(j => [p[w][j], k[w][j]]).filter(([x, y]) => x && y && typeof x[0] === 'number' && typeof y[0] === 'number').map(([x, y]) => V.len(V.sub(x, y)))));
    moves.forEach((m, n) => {
      if (!m.marks) timing(m); const { short, own } = hurry(m), next = moves[n + 1], last = m.keys.length - 1, from = Math.max(0, Math.floor(m.marks[1].a / ms) - (n ? lap - into : 30)), off = (at - from) * ms;
      const soon = next ? Math.min(next.p === 'takedown' ? 34 : 26, LAP + (next.p === 'takedown' ? SHOOT : m.id === 'overhand' ? HEAVY : 0) + Math.round(apart(m.keys[last], next.keys[0]) * REACH)) : 0, home = short(m.marks[last].b) / ms, away = short(m.marks[last].a) / ms, to = next ? Math.round(Math.max(away + 1, home - 8 - (KICKS.has(m.id) ? 0 : EARLY * (home - away)))) + soon : Math.ceil(short(m.total) / ms) + 2;
      if (n) { const q = marks[marks.length - 1]; q.c = short(m.marks[1].a) + off; q.b = Math.min(q.b, q.c); q.a = Math.min(q.a, q.b); }
      m.keys.forEach((k, i) => { if (n && !i) return; const q = { a: short(m.marks[i].a), b: short(m.marks[i].b), c: short(m.marks[i].c) }; keys.push({ ...k, of: n, src: m.id, t: k.t && m.n, say: next ? 0 : k.say }); marks.push(i ? { a: q.a + off, b: q.b + off, c: q.c + off } : { a: 0, b: 0, c: q.c + off }); });
      parts.push({ m, from, to, at, own, lap: n ? lap : 0 }); at += to - from - soon; lap = soon;
      if (next) { if (!next.marks) timing(next); const blow = next.keys.findIndex(k => k.hit), room = (next.marks[blow < 0 ? 1 : blow].b - next.marks[1].a) / ms; into = KICKS.has(m.id) ? 0 : Math.max(0, Math.min(INTO, lap - 4, Math.floor(room * ROOM))); } // the next punch starts to load while this one is still coming back
    });
    return { keys, marks, parts, total: marks[marks.length - 1].c };
  }
  // the pose k of the way from a to b. Halfway between two poses a limb would be too short, so it is bent again at its true length
  function mix(names, a, b, k) {
    const J = {}, one = v => Math.abs(V.len(v) - 1) < 1e-3, at = (f, c) => [f[c * 3], f[c * 3 + 1], f[c * 3 + 2]], of = j => at(b, names.indexOf(j)), out = new Float32Array(b.length);
    names.forEach((name, c) => { const p = at(a, c), q = at(b, c), v = V.lerp(p, q, k); J[name] = one(p) && one(q) ? V.norm(v) : v; });
    LIMBS.forEach(([s, a, m, e], l) => { const S = J[s + a], E = J[s + e], l1 = V.len(V.sub(of(s + m), of(s + a))), l2 = V.len(V.sub(of(s + e), of(s + m))), r = lift(S, ik(S, E, l1, l2, V.ortho(J[s + m + 'p'], V.norm(V.sub(E, S))), .02), l < 2 ? .05 : .06); J[s + m] = r.mid; J[s + m + 'p'] = r.pole; J[s + e] = r.end;
      if (l > 1) { J[s + 'ball'] = V.mad(r.end, J[s + 't'], .12); J[s + 'thigh'] = V.lerp(S, r.mid, .62); J[s + 'calf'] = V.lerp(r.mid, r.end, .4); } else J[s + 'fist'] = V.mad(r.end, V.norm(V.sub(r.end, r.mid)), .07); });
    ankle(J, 'l'); ankle(J, 'r'); names.forEach((name, c) => out.set(J[name], c * 3)); return out;
  }
  function splice(clip, budget) {
    for (const p of clip.parts) if (!p.m.film) { if (!prepare(p.m, budget) || budget < Infinity) return false; } // one slice of work at a time, so the page never freezes
    const { names, F } = clip.parts[0].m.film, z = clip.parts[clip.parts.length - 1], n = z.at + z.to - z.from, film = { ...clip.parts[0].m.film, n, calm: null, A: new Float32Array(n * F), B: new Float32Array(n * F) };
    clip.parts.forEach(({ m, from, to, at, own, lap }) => { for (const w of ['A', 'B']) for (let i = from; i < to; i++) {
      const o = (at + i - from) * F, r = Math.min(m.film.n - 1, own(i * 1000 / HZ) * HZ / 1000), i0 = Math.floor(r + 1e-3), pose = q => m.film[w].subarray(q * F, (q + 1) * F), x = (i - from + 1) / (lap + 1);
      let src = pose(i0); if (r - i0 > 1e-3) src = mix(names, src, pose(i0 + 1), r - i0);
      film[w].set(x < 1 ? mix(names, film[w].slice(o, o + F), src, x * x * x * (x * (6 * x - 15) + 10)) : src, o); } });
    clip.film = film; clip.fix = true; return true;
  }
  const lately = (clip, i, t) => { while (i && !clip.keys[i].hit && t - clip.marks[i - 1].b < 450) i--; return { hit: clip.keys[i].hit, since: t - clip.marks[i].b, at: clip.marks[i].b }; }; // the blow being struck, or the one that has just landed: its mark and its sting outlast the touch
  function sample(clip, t) {
    if (!clip.marks) timing(clip);
    t = clamp(t, 0, clip.total); const n = clip.keys.length; let i = 0;
    while (i < n - 1 && t >= clip.marks[i].c) i++;
    const m = clip.marks[i], k = clip.keys[i], p = clip.keys[Math.max(0, i - 1)];
    const f = k.on ? t => ((k.on[0] + k.on[1] - 2) * t + 3 - 2 * k.on[0] - k.on[1]) * t * t + k.on[0] * t : EASE[k.e] || EASE.smooth, e = t >= m.b || m.b === m.a ? 1 : f((t - m.a) / (m.b - m.a));
    const u = t >= m.b || m.b === m.a ? 1 : (t - m.a) / (m.b - m.a), lead = k.e === 'fall' || k.on ? 0 : k.e === 'snap' ? .2 : .1, by = l => f(Math.min(1, u / (1 - l)));
    return { i, p, k, e, parts: { hip: by(lead), neck: by(lead * .55), limb: e }, since: t - m.b, blow: lately(clip, i, t) };
  }
  // Feet turn smoothly from one keyframe's angle to the next (as quaternions). Working the ankle out
  // afresh on every frame made feet flip over whenever a shin passed close to the mat.
  const quat = (y, z0) => {
    const z = V.ortho(z0, y), x = V.cross(y, z), m = [x, y, z], tr = x[0] + y[1] + z[2]; let q;
    if (tr > 0) { const s = Math.sqrt(tr + 1) * 2; q = [(y[2] - z[1]) / s, (z[0] - x[2]) / s, (x[1] - y[0]) / s, s / 4]; }
    else { const i = x[0] > y[1] && x[0] > z[2] ? 0 : y[1] > z[2] ? 1 : 2, j = (i + 1) % 3, k = (i + 2) % 3, s = Math.sqrt(Math.max(1e-9, 1 + m[i][i] - m[j][j] - m[k][k])) * 2; q = []; q[i] = s / 4; q[j] = (m[j][i] + m[i][j]) / s; q[k] = (m[k][i] + m[i][k]) / s; q[3] = (m[j][k] - m[k][j]) / s; }
    return q;
  };
  const slerp = (a, b, t) => { let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3], s = 1; if (d < 0) { d = -d; s = -1; } const th = Math.acos(Math.min(1, d)), n = Math.sin(th), u = n < 1e-3 ? 1 - t : Math.sin((1 - t) * th) / n, w = (n < 1e-3 ? t : Math.sin(t * th) / n) * s; return a.map((v, i) => v * u + b[i] * w); };
  const feetAt = k => { // both fighters' foot angles in a finished keyframe
    if (k.feet) return k.feet; let A = null, B = null;
    for (let q = 0; q < 6; q++) { const a = solve(k.a, k.a, 1, B, A, 0, BUILD.a), b = solve(k.b, k.b, 1, a, B, 0, BUILD.b); A = a; B = b; }
    return k.feet = [A, B].map(J => ['l', 'r'].map(s => quat(J[s + 't'], J[s + 'sole'])));
  };
  function plant(J, f0, f1, e) {
    ['l', 'r'].forEach((s, i) => {
      const [x, y, z, w] = slerp(f0[i], f1[i], e), a = J[s + 'a'], toe = V.norm([2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w)]);
      const dip = -(Math.max(a[1], .075) - .07) / .2; if (toe[1] < dip) { const g = Math.sqrt(1 - dip * dip) / (Math.hypot(toe[0], toe[2]) || 1); toe[0] *= g; toe[2] *= g; toe[1] = dip; }
      J[s + 't'] = toe; J[s + 'sole'] = [2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y)]; J[s + 'ball'] = V.mad(a, toe, .12);
    });
  }
  function posed(clip, t, clock = 0) { // the pose as authored, before contact is resolved
    const s = sample(clip, t), w = Math.sin(clock * 2.6) * .009, w2 = Math.sin(clock * 2.6 + 1.7) * .009;
    const turn = L => { if (!L) return null; const x = clamp(t / 1000 * HZ, 0, L.length - 1.001), i = Math.floor(x), o = {}; for (const f in L[i]) o[f] = V.norm(V.lerp(L[i][f], L[i + 1][f], x - i)); return o; }, ta = turn(clip.turns && clip.turns[0]), tb = turn(clip.turns && clip.turns[1]);
    let A = null, B = null;
    for (let q = 0; q < 5; q++) { const a = solve(s.p.a, s.k.a, s.parts, B, A, w, BUILD.a, ta), b = solve(s.p.b, s.k.b, s.parts, a, B, w2, BUILD.b, tb); A = a; B = b; }
    const f0 = feetAt(s.p), f1 = feetAt(s.k); plant(A, f0[0], f1[0], s.e); plant(B, f0[1], f1[1], s.e);
    return { A, B, s };
  }

  /* ---------- contact: keep the two bodies from passing through each other ----------
     Each fighter is a set of capsules. Overlaps are pushed apart, limb lengths restored, and the result kept as
     small corrections per joint, worked out once per clip in time order so contact stays steady from frame to frame. */
  const PTS = ['hip', 'neck', 'head', 'le', 're', 'lw', 'rw', 'lk', 'rk', 'la', 'ra'], N = PTS.length, HZ = 60;
  // a capsule end is a moving point plus a fixed offset: [point index, joint name]
  const CAPS = [['hip', 'neck', 0, 1, .115], ['ls', 'rs', 1, 1, .08], ['lhip', 'rhip', 0, 0, .122], ['neck', 'head', 1, 2, .06], ['head', 'head', 2, 2, .1],
    ['ls', 'le', 1, 3, .05], ['rs', 're', 1, 4, .05], ['le', 'lw', 3, 5, .042], ['re', 'rw', 4, 6, .042], ['lw', 'lfist', 5, 5, .05], ['rw', 'rfist', 6, 6, .05],
    ['lhip', 'lk', 0, 7, .09], ['rhip', 'rk', 0, 8, .09], ['lk', 'la', 7, 9, .055], ['rk', 'ra', 8, 10, .055], ['la', 'lball', 9, 9, .035], ['ra', 'rball', 10, 10, .035]];
  const BONES = [[0, 1], [1, 2], [3, 5], [4, 6], [7, 9], [8, 10]], ROOTED = [['ls', 1, 3], ['rs', 1, 4], ['lhip', 0, 7], ['rhip', 0, 8]];
  const FOLDS = [[1, 5, FOLD.arm, 0], [1, 6, FOLD.arm, 1], [0, 9, FOLD.leg, 2], [0, 10, FOLD.leg, 3]];
  const ROUNDS = 2, GIVE = [.3, .3, .5, 1, 1, 1, 1, .9, .9, 1, 1], SOFT = .012,
    LEASH = [.14, .16, .19, .24, .24, .27, .27, .21, .21, .28, .28]; // how far contact may move each point from the pose, so bodies that cross are not dragged along
  const body = (J, c) => { // flat copy: points then capsule ends relative to their point
    const p = new Float64Array(N * 3), ends = new Float64Array(CAPS.length * 6), root = new Float64Array(12), len = [];
    PTS.forEach((n, i) => { for (let k = 0; k < 3; k++) p[i * 3 + k] = J[n][k]; });
    CAPS.forEach(([a, b, i, j], q) => { for (let k = 0; k < 3; k++) { ends[q * 6 + k] = J[a][k] - p[i * 3 + k]; ends[q * 6 + 3 + k] = J[b][k] - p[j * 3 + k]; } });
    ROOTED.forEach(([n, i, j], q) => { for (let k = 0; k < 3; k++) root[q * 3 + k] = J[n][k] - p[i * 3 + k]; len.push(V.len(V.sub(J[PTS[j]], J[n]))); });
    const bl = BONES.map(([i, j]) => V.len(V.sub(J[PTS[i]], J[PTS[j]]))), w = GIVE.slice();
    if (J.la[1] < .13) w[9] = .2; if (J.ra[1] < .13) w[10] = .2;
    if (c) for (let i = 0; i < p.length; i++) p[i] += c[i];
    return { p, ends, root, len, bl, w, cf: J.cf, home: c && c.home ? p.map((v, i) => J[PTS[Math.floor(i / 3)]][i % 3] + c.home[i]) : null };
  };
  const clo = new Float64Array(8); // closest points of two segments: s, t, normal xyz, distance
  function closest(ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz) {
    const ux = bx - ax, uy = by - ay, uz = bz - az, vx = dx - cx, vy = dy - cy, vz = dz - cz, rx = ax - cx, ry = ay - cy, rz = az - cz;
    const a = ux * ux + uy * uy + uz * uz, e = vx * vx + vy * vy + vz * vz, f = vx * rx + vy * ry + vz * rz, c = ux * rx + uy * ry + uz * rz; let s = 0, t = 0;
    if (a < 1e-9) t = e < 1e-9 ? 0 : clamp(f / e, 0, 1); else if (e < 1e-9) s = clamp(-c / a, 0, 1);
    else { const b = ux * vx + uy * vy + uz * vz, q = a * e - b * b; s = q > 1e-7 ? clamp((b * f - c * e) / q, 0, 1) : .5; t = (b * s + f) / e; if (t < 0) { t = 0; s = clamp(-c / a, 0, 1); } else if (t > 1) { t = 1; s = clamp((b - c) / a, 0, 1); } }
    const x = rx + ux * s - vx * t, y = ry + uy * s - vy * t, z = rz + uz * s - vz * t; clo[0] = s; clo[1] = t; clo[2] = x; clo[3] = y; clo[4] = z; clo[5] = Math.sqrt(x * x + y * y + z * z);
  }
  function contacts(A, B, fn) {
    for (let i = 0; i < CAPS.length; i++) {
      if (A.free && A.free.includes(CAPS[i][1])) continue; // a limb the keyframe tucks between the bodies on purpose
      const ca = CAPS[i], i0 = ca[2] * 3, i1 = ca[3] * 3, e = i * 6, a = A.p, x = A.ends, ax = a[i0] + x[e], ay = a[i0 + 1] + x[e + 1], az = a[i0 + 2] + x[e + 2], bx = a[i1] + x[e + 3], by = a[i1 + 1] + x[e + 4], bz = a[i1 + 2] + x[e + 5];
      for (let j = 0; j < CAPS.length; j++) {
        const cb = CAPS[j], j0 = cb[2] * 3, j1 = cb[3] * 3, g = j * 6, b = B.p, y = B.ends, R = ca[4] + cb[4];
        const cx = b[j0] + y[g], cy = b[j0 + 1] + y[g + 1], cz = b[j0 + 2] + y[g + 2], dx = b[j1] + y[g + 3], dy = b[j1 + 1] + y[g + 4], dz = b[j1 + 2] + y[g + 5];
        if (Math.min(ax, bx) - R > Math.max(cx, dx) || Math.min(cx, dx) - R > Math.max(ax, bx) || Math.min(ay, by) - R > Math.max(cy, dy) || Math.min(cy, dy) - R > Math.max(ay, by) || Math.min(az, bz) - R > Math.max(cz, dz) || Math.min(cz, dz) - R > Math.max(az, bz)) continue;
        closest(ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz); if (clo[5] < R - SOFT) { fn(i, j, R - SOFT - clo[5]); }
      }
    }
  }
  const OWN = [[7, 11], [7, 12], [7, 2], [7, 0], [8, 11], [8, 12], [8, 2], [8, 0], [9, 11], [9, 12], [9, 2], [9, 0], [10, 11], [10, 12], [10, 2], [10, 0], [13, 12], [14, 11], [13, 14]];
  function own(F, fn) { for (const [i, j] of OWN) { const c = CAPS[i], d = CAPS[j], p = F.p, x = F.ends, e = i * 6, g = j * 6, at = (q, o) => [p[q * 3] + x[o], p[q * 3 + 1] + x[o + 1], p[q * 3 + 2] + x[o + 2]], a = at(c[2], e), b = at(c[3], e + 3), m = at(d[2], g), n = at(d[3], g + 3), R = c[4] + d[4] - .012; closest(...a, ...b, ...m, ...n); if (clo[5] < R) fn(i, j, R - clo[5]); } }
  function overlap(S, free) { let worst = 0, sum = 0, who = ''; const A = body(S.A); A.free = free; contacts(A, body(S.B), (i, j, d) => { sum += d; if (d > worst) { worst = d; who = CAPS[i][0] + '-' + CAPS[i][1] + ' x ' + CAPS[j][0] + '-' + CAPS[j][1]; } }); return { worst, sum, who }; }
  function selfOverlap(J) { let sum = 0; const F = body(J); own(F, (i, j, d) => { sum += Math.max(0, d - .02); }); return sum; }
  function separate(A, B) {
    const push = (F, i, x, y, z) => { F.p[i * 3] += x; F.p[i * 3 + 1] += y; F.p[i * 3 + 2] += z; };
    const shove = (F, cap, s, x, y, z, d, k) => { const [, , i, j] = CAPS[cap], a = 1 - s, b = s, l = d * k; if (i === j) push(F, i, x * l * F.w[i], y * l * F.w[i], z * l * F.w[i]); else { push(F, i, x * l * F.w[i] * a, y * l * F.w[i] * a, z * l * F.w[i] * a); push(F, j, x * l * F.w[j] * b, y * l * F.w[j] * b, z * l * F.w[j] * b); } };
    const ease = (F, cap, s) => { const [, , i, j] = CAPS[cap]; return i === j ? F.w[i] : F.w[i] * (1 - s) ** 2 + F.w[j] * s * s; };
    const rod = (F, i, j, L, off) => { const p = F.p, o = off === undefined ? -1 : off * 3, x = p[j * 3] - p[i * 3] - (o < 0 ? 0 : F.root[o]), y = p[j * 3 + 1] - p[i * 3 + 1] - (o < 0 ? 0 : F.root[o + 1]), z = p[j * 3 + 2] - p[i * 3 + 2] - (o < 0 ? 0 : F.root[o + 2]), l = Math.hypot(x, y, z) || 1, wi = F.w[i], wj = F.w[j], k = (l - L) / l / (wi + wj); push(F, i, x * k * wi, y * k * wi, z * k * wi); push(F, j, -x * k * wj, -y * k * wj, -z * k * wj); };
    for (let it = 0; it < 12; it++) {
      let any = false;
      contacts(A, B, (i, j, d) => {
        any = true; const s = clo[0], t = clo[1], l = clo[5]; let x, y, z; if (l < 1e-5) { x = 0; y = 1; z = 0; } else { x = clo[2] / l; y = clo[3] / l; z = clo[4] / l; }
        const k = .8 / (ease(A, i, s) + ease(B, j, t)); shove(A, i, s, x, y, z, d, k); shove(B, j, t, x, y, z, -d, k);
      });
      for (const F of [A, B]) {
        own(F, (i, j, d) => { any = true; const s = clo[0], t = clo[1], l = clo[5] || 1; let x = clo[2] / l, y = clo[3] / l, z = clo[4] / l; const back = j ? 0 : -(x * F.cf[0] + y * F.cf[1] + z * F.cf[2]); if (back > -.2) { const g = back + .5; x += F.cf[0] * g; y += F.cf[1] * g; z += F.cf[2] * g; const q = Math.hypot(x, y, z) || 1; x /= q; y /= q; z /= q; } // an arm comes round to the front of its own chest, never out of the back
          const k = .7 / (ease(F, i, s) + ease(F, j, t)); shove(F, i, s, x, y, z, d, k); shove(F, j, t, x, y, z, -d, k); });
        if (F.home) for (let i = 0; i < N; i++) { const p = F.p, h = F.home, q = i * 3, x = p[q] - h[q], y = p[q + 1] - h[q + 1], z = p[q + 2] - h[q + 2], l = Math.hypot(x, y, z); if (l > LEASH[i]) { const k = LEASH[i] / l; p[q] = h[q] + x * k; p[q + 1] = h[q + 1] + y * k; p[q + 2] = h[q + 2] + z * k; } }
        for (let r = 0; r < 2; r++) { BONES.forEach(([i, j], q) => rod(F, i, j, F.bl[q])); ROOTED.forEach(([, i, j], q) => rod(F, i, j, F.len[q], q)); }
        FOLDS.forEach(([i, j, L, off]) => { const p = F.p, o = off * 3, x = p[j * 3] - p[i * 3] - F.root[o], y = p[j * 3 + 1] - p[i * 3 + 1] - F.root[o + 1], z = p[j * 3 + 2] - p[i * 3 + 2] - F.root[o + 2]; if (x * x + y * y + z * z < L * L) rod(F, i, j, L, off); });
        for (let i = 0; i < N; i++) { const m = i === 0 ? .12 : i === 1 ? .13 : i === 2 ? .11 : i < 9 ? .05 : .075; if (F.p[i * 3 + 1] < m) F.p[i * 3 + 1] = m; }
      }
      if (!any && it > 4) break;
    }
  }
  /* ---------- weight: bodies are not rigid ----------
     Every joint hangs on a damped spring from the authored motion, so it trails when the body speeds up and carries on when
     the body stops. A gripping hand and a planted foot stay put, a falling body goes loose, and a blow pushes what it lands on. */
  //            hip  neck head  le   re   lw   rw   lk   rk   la   ra
  const LOOSE = [.05, .3, .5, .55, .55, .42, .42, .3, .3, .42, .42], FREQ = [4, 2.9, 3.1, 2.5, 2.5, 2.7, 2.7, 2.6, 2.6, 2.4, 2.4], MOST = [.03, .075, .1, .11, .11, .12, .12, .09, .09, .12, .12], TOP = [5, 6.5, 9, 14, 14, 15, 15, 14, 14, 18, 18];
  const PUSH = { head: { 2: 3, 1: 1 }, face: { 2: 3, 1: 1 }, chin: { 2: 3, 1: .9 }, earl: { 2: 3, 1: 1 }, earr: { 2: 3, 1: 1 }, throat: {}, chest: { 1: 1.9, 2: .7, 0: .5 }, belly: { 0: 1.3, 1: -.7, 2: -1.1 }, liver: { 0: 1.1, 1: -.6, 2: -1 }, lthigh: { 7: 2.2, 0: .5 }, rthigh: { 7: .1, 8: 2.2, 0: .5 } };
  function weigh(clip, frames) { // offsets for both fighters at every frame: [frame * 33 + point * 3]
    const n = frames.length, M = N * 3, dt = 1 / HZ;
    return ['A', 'B'].map((w, wi) => {
      const path = new Float32Array(n * M), out = new Float32Array(n * M), me = wi ? 'b' : 'a';
      frames.forEach((S, i) => PTS.forEach((p, q) => { for (let x = 0; x < 3; x++) path[i * M + q * 3 + x] = S[w][p][x]; }));
      const cap = (i, j) => { for (let q = 0; q < N; q++) { const a = i * M + q * 3, b = j * M + q * 3, d = [path[a] - path[b], path[a + 1] - path[b + 1], path[a + 2] - path[b + 2]], l = V.len(d), m = TOP[q] * dt; if (l > m) for (let x = 0; x < 3; x++) path[a + x] = path[b + x] + d[x] * m / l; } };
      for (let i = 1; i < n; i++) cap(i, i - 1); for (let i = n - 2; i >= 0; i--) cap(i, i + 1); // no joint moves faster than a person can move it
      const o = new Float64Array(M), v = new Float64Array(M), hits = clip.keys.map((k, i) => k.hit && clip.p !== 'submission' && k.hit[0] === me ? clip.marks[i].b : null);
      for (let i = 0; i < n; i++) {
        const S = frames[i], { k, p, e } = S.s, J = S[w], pose = [p[me], k[me]], falling = k.e === 'fall' && (S.s.since < 500), t = i * 1000 / HZ;
        const held = f => grips(pose[0], f) * (1 - e) + grips(pose[1], f) * e, strike = k.hit && k.hit[0] !== me && S.s.since < 0 ? .15 : 1;
        const down = clamp((1 - J.neck[1]) / .4, 0, 1), planted = a => clamp((.2 - J[a][1]) / .08, 0, 1);
        hits.forEach((h, q) => { if (h === null || Math.abs(h - t) >= 500 / HZ) return; const by = S[wi ? 'A' : 'B'], at = J[clip.keys[q].hit.slice(2)], tip = ['lw', 'rw', 'la', 'ra', 'lk', 'rk', 'le', 're'].reduce((a, b) => V.len(V.sub(by[a], at)) < V.len(V.sub(by[b], at)) ? a : b), f0 = frames[Math.max(0, i - 4)][wi ? 'A' : 'B']; let d = V.sub(by[tip], f0[tip]); if (V.len(d) < .02) d = V.sub(J.neck, by.neck); d = V.norm(V.add(V.norm(d), V.mul(V.norm(V.sub(J.neck, by.neck)), .5)));
          for (const [j, f] of Object.entries(PUSH[clip.keys[q].hit.slice(2)] || { 1: 1 })) for (let x = 0; x < 3; x++) v[j * 3 + x] += d[x] * f; });
        for (let q = 0; q < N; q++) {
          let g = LOOSE[q] * (falling ? 1.7 : 1), f = FREQ[q] * (falling ? .8 : 1);
          if (q === 3 || q === 5) g *= 1 - held('lh'); if (q === 4 || q === 6) g *= 1 - held('rh'); if (q >= 3) g *= strike;
          if (q === 9 || q === 7) g *= 1 - planted('la') * (q === 9 ? 1 : .7); if (q === 10 || q === 8) g *= 1 - planted('ra') * (q === 10 ? 1 : .7); if (q < 3 && !falling) g *= 1 - .5 * down;
          const om = 2 * Math.PI * f, a = i * M + q * 3, a0 = Math.max(0, i - 1) * M + q * 3, a1 = Math.min(n - 1, i + 1) * M + q * 3;
          for (let x = 0; x < 3; x++) { const c = q * 3 + x, acc = clamp((path[a1 + x] - 2 * path[a + x] + path[a0 + x]) / dt / dt, -160, 160); v[c] += (-om * om * o[c] - 2 * .42 * om * v[c] - acc * g) * dt; o[c] += v[c] * dt; }
          const l = Math.hypot(o[q * 3], o[q * 3 + 1], o[q * 3 + 2]), m = MOST[q] * (falling ? 1.4 : 1), sq = l > 1e-6 ? m * Math.tanh(l / m) / l : 1; // soft limit
          for (let x = 0; x < 3; x++) out[a + x] = path[a + x] + o[q * 3 + x] * sq - S[w][PTS[q]][x];
        }
      }
      return out;
    });
  }
  // Work out a clip's motion a slice at a time; true once finished
  function prepare(clip, budget = Infinity) {
    if (clip.film) return true; if (clip.parts) return splice(clip, budget); if (!clip.marks) timing(clip);
    const M = N * 3, t0 = performance.now(), late = () => performance.now() - t0 > budget; if (!clip.turns) { turning(clip); if (late()) return false; } if (!clip.poles) { steady(clip); if (late()) return false; }
    const n = clip.poles[0].length / 12, w = clip.work || (clip.work = { i: 0, a: [], b: [], S: [] });
    while (w.S.length < n) { const t = w.S.length * 1000 / HZ, S = posed(clip, t, 0); turnLimbs(S, clip, t); w.S.push(S); if (late()) return false; }
    if (!w.o) w.o = weigh(clip, w.S);
    while (w.i < n) {
      const i = w.i, S = w.S[i], begin = (L, o) => { const c = new Float64Array(M), p = L[i - 1]; for (let q = 0; q < M; q++) c[q] = o[i * M + q] + (p ? (p[q] - o[(i - 1) * M + q]) * .95 : 0); c.home = o.subarray(i * M, (i + 1) * M); return c; }, A0 = body(S.A), B0 = body(S.B);
      const A = body(S.A, begin(w.a, w.o[0])), B = body(S.B, begin(w.b, w.o[1])); A.free = S.s.k.free; separate(A, B); if (!i) for (let q = 0; q < 3; q++) separate(A, B);
      w.a.push(A.p.map((v, q) => v - A0.p[q])); w.b.push(B.p.map((v, q) => v - B0.p[q])); w.i++; if (late() && w.i < n) return false;
    }
    const tail = w.tail || (w.tail = finish(clip, w, n)); for (;;) { const { done } = tail.next(); if (done) return true; if (late()) return false; }
  }
  // the second half of the work, in steps short enough to fit between two frames
  function* finish(clip, w, n) {
    const M = N * 3;
    const K = [.05, .12, .2, .26, .2, .12, .05], smooth = L => { const out = new Float32Array(n * M); for (let i = 0; i < n; i++) for (let q = 0; q < 7; q++) { const s = L[clamp(i + q - 3, 0, n - 1)]; for (let m = 0; m < M; m++) out[i * M + m] += s[m] * K[q]; } return out; };
    const fa = smooth(w.a), fb = smooth(w.b), names = Object.keys(w.S[0].A).filter(k => Array.isArray(w.S[0].A[k])), F = names.length * 3, film = { n, names, F, A: new Float32Array(n * F), B: new Float32Array(n * F) };
    const LA = w.S.map(S => S.A), LB = w.S.map(S => S.B), move = (L, f) => L.forEach((J, i) => { const j = Math.min(i, n - 2); shift(J, f, j, i - j); });
    move(LA, fa); move(LB, fb); yield* soften(LA, LB, clip, 'a'); yield* soften(LB, LA, clip, 'b');
    // smoothing and joint limits can put a limb back inside a body or a pair of shorts: resolve what is left on the finished motion
    for (let round = 0; round < ROUNDS; round++) {
      move(LA, cushion(LA)); move(LB, cushion(LB)); const a = [], b = [];
      for (let i = 0; i < n; i++) {
        if (i % 8 === 0) yield; const S = w.S[i].s, A0 = body(LA[i]), B0 = body(LB[i]), from = (L, J, foe, me) => { const c = L[i - 1] ? Float64Array.from(L[i - 1], v => v * .8) : new Float64Array(M), g = new Float64Array(M); if (round < ROUNDS - 1 && (clip.p === 'submission' || !S.k.hit && !S.p.hit)) regrip(S, me, J, foe, g); for (let q = 9; q < 21; q++) if (g[q]) c[q] = g[q]; return c; };
        const A = body(LA[i], from(a, LA[i], LB[i], 'a')), B = body(LB[i], from(b, LB[i], LA[i], 'b')); A.free = S.k.free; separate(A, B); a.push(A.p.map((v, q) => v - A0.p[q])); b.push(B.p.map((v, q) => v - B0.p[q]));
      }
      move(LA, smooth(a)); move(LB, smooth(b)); yield* soften(LA, LB, clip, 'a'); yield* soften(LB, LA, clip, 'b');
    }
    tempo(LA, clip, 'a'); tempo(LB, clip, 'b'); spare(LA); spare(LB); land(LA, clip, 'a'); land(LB, clip, 'b');
    for (const [L, to] of [[LA, film.A], [LB, film.B]]) L.forEach((J, i) => { ankle(J, 'l'); ankle(J, 'r'); names.forEach((k, q) => to.set(J[k], i * F + q * 3)); });
    if (clip.p !== 'submission') stay(clip, film); if (clip.tap) tapOut(clip, film);
    clip.film = film; clip.fix = true; clip.work = clip.poles = clip.turns = null;
  }
  /* The end of a submission: blue's free hand opens and taps three times, then red lets go.
     clip.tap = [hand, what it taps: 'mat' or two of red's joints, distance from that line to the fist when the palm is flat on it]. Times are ms after the lock is on. */
  const TAP = { from: 100, at: [23, 35, 47].map(f => f * 1000 / HZ), free: 900, loose: 480, ease: .36, high: .13 };
  // Nobody moves before they are hit: hold the struck fighter still until the blow is `give` frames away, then play the same motion fast enough to be in place as it lands
  const SKULL = ['head', 'hf', 'hu', 'face', 'chin', 'occ', 'earl', 'earr']; // the head alone, whipping on the neck
  function stay(clip, film) {
    const { names, F } = film; clip.keys.forEach((k, q) => {
      if (!k.hit || !k.give) return; const [D, part = 1, only] = k.give; const f = k.hit[0] === 'a' ? film.A : film.B, b = clip.marks[q].b * HZ / 1000, L = Math.min(16, Math.floor(b - clip.marks[q].a * HZ / 1000) + 1); if (L <= D) return;
      const from = Math.ceil(b - L), keep = f.slice((from - 1) * F, (Math.ceil(b) + 1) * F), at = i => keep.subarray((i - from + 1) * F, (i - from + 2) * F), s0 = D / L;
      for (let i = from; i < b; i++) { const u = Math.min(1, (b - i) / D), r = b - L * (u * (1 - u) * (1 - u) * s0 + u * u * (3 - 2 * u)) * part - (b - i) * (1 - part), a = Math.floor(r); const v = r - a < 1e-3 ? at(a) : mix(names, at(a), at(a + 1), r - a); if (!only) { f.set(v, i * F); continue; }
        const c = names.indexOf('neck') * 3, now = at(i); for (const j of SKULL) { const o = names.indexOf(j) * 3; if (o < 0) continue; const own = j[0] === 'h' && j !== 'head'; for (let x = 0; x < 3; x++) f[i * F + o + x] = v[o + x] + (own ? 0 : now[c + x] - v[c + x]); } }
    });
  }
  function tapOut(clip, film) {
    const { n, names, F, A, B } = film, last = clip.marks[clip.marks.length - 1], col = j => names.indexOf(j) * 3, get = (f, i, j) => { const o = i * F + col(j); return [f[o], f[o + 1], f[o + 2]]; }, at = ms => Math.round((last.b + ms) * HZ / 1000);
    // letting go: the last part of the squeeze, run backwards
    const hold = at(TAP.free), back = (last.b - (clip.release || TAP.ease) * (last.b - last.a)) * HZ / 1000, keep = { A: A.slice(), B: B.slice() };
    for (let i = hold + 1; i < n; i++) { const u = Math.min(1, (i - hold) / (TAP.loose * HZ / 1000)), r = hold - (hold - back) * u * u * (3 - 2 * u), a = Math.floor(r); for (const [f, k] of [[A, keep.A], [B, keep.B]]) f.set(r - a < 1e-3 ? k.subarray(a * F, (a + 1) * F) : mix(names, k.subarray(a * F, (a + 1) * F), k.subarray((a + 1) * F, (a + 2) * F), r - a), i * F); }
    const [h, on, off, dx = 0, dz = 0] = clip.tap, [f0, f1, f2] = TAP.at;
    const high = ms => { if (ms <= f0) { const u = clamp((ms - TAP.from) / (f0 - TAP.from), 0, 1); return Math.sin(Math.PI * Math.pow(u, 1.4)); } const u = ms < f1 ? (ms - f0) / (f1 - f0) : ms < f2 ? (ms - f1) / (f2 - f1) : 1; return 4 * u * (1 - u) * .8; };
    for (let i = at(TAP.from); i < n; i++) {
      const ms = (i - at(0)) * 1000 / HZ, u = clamp((ms - TAP.from) / (f0 - TAP.from), 0, 1), v = clamp((ms - TAP.free) / TAP.loose, 0, 1), w = u * u * (3 - 2 * u) * (1 - v * v * (3 - 2 * v)), S = get(B, i, h + 's'), E = get(B, i, h + 'e'), W = get(B, i, h + 'w'), P = get(B, i, h + 'fist'), l1 = V.len(V.sub(E, S)), l2 = V.len(V.sub(W, E)), fold = Math.sqrt(l1 * l1 + l2 * l2 - 2 * l1 * l2 * Math.cos(.56)); let C, N = [0, 1, 0];
      if (on === 'mat') C = [P[0] + dx, off, P[2] + dz]; else { const a = get(A, i, on[0]), b = get(A, i, on[1]), d = V.sub(b, a), c = V.mad(a, d, clamp(V.dot(V.sub(P, a), d) / V.dot(d, d), on[2] || 0, 1)); N = V.norm(V.sub(P, c)); C = V.mad(c, N, off); }
      const goal = V.mad(V.lerp(P, C, w), N, TAP.high * high(ms)); let to = V.add(goal, V.sub(W, P)), r; const pole = get(B, i, h + 'ep');
      for (let q = 0; q < 4; q++) { r = lift(S, ik(S, to, l1, l2, V.ortho(pole, V.norm(V.sub(to, S))), w > 0 ? Math.min(fold, V.len(V.sub(W, S))) : .02), .05); r.fist = V.mad(r.end, V.norm(V.sub(r.end, r.mid)), .07); to = V.add(to, V.sub(goal, r.fist)); }
      for (const [j, v] of [['e', r.mid], ['w', r.end], ['ep', r.pole], ['fist', r.fist]]) B.set(v, i * F + col(h + j));
    }
  }
  /* Elbows and knees swing about the line from shoulder to hand or hip to foot. Work out that angle once for the whole
     clip, hold it inside the joint's range and smooth it over time, so no limb snaps from one side to the other. */
  const LIMBS = [['l', 's', 'e', 'w', -1], ['r', 's', 'e', 'w', 1], ['l', 'hip', 'k', 'a', -1], ['r', 'hip', 'k', 'a', 1]];
  const SPREAD = [.02, .04, .08, .12, .15, .18, .15, .12, .08, .04, .02];
  // a direction square to a moving axis, followed as one continuous angle and never turning faster than `most` degrees a frame
  const about = (n, axis, want, most) => { // axis(i): unit vector to turn about; want(i): the direction asked for
    const carry = [], ask = []; let r = V.ortho(want(0), axis(0)), sum = 0;
    for (let i = 0; i < n; i++) {
      const u = axis(i); if (i) { const o = axis(i - 1), c = V.cross(o, u), d = V.dot(o, u); r = d < -.999 ? r : V.add(V.add(V.mul(r, d), V.cross(c, r)), V.mul(c, V.dot(c, r) / (1 + d))); r = V.ortho(r, u); }
      const w = V.ortho(want(i), u), a = Math.atan2(V.dot(V.cross(r, w), u), V.dot(r, w)); let d = a - sum; d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI; sum += d; carry.push(r); ask.push(sum);
    }
    const m = most * RAD, f = ask.slice(), g = ask.slice(); for (let i = 1; i < n; i++) f[i] = f[i - 1] + clamp(ask[i] - f[i - 1], -m, m); for (let i = n - 2; i >= 0; i--) g[i] = g[i + 1] + clamp(ask[i] - g[i + 1], -m, m);
    return carry.map((c, i) => { const a = SPREAD.reduce((o, k, q) => { const j = clamp(i + q - 5, 0, n - 1); return o + k * (f[j] + g[j]) / 2; }, 0); return V.add(V.mul(c, Math.cos(a)), V.mul(V.cross(axis(i), c), Math.sin(a))); });
  };
  /* The best way round for an elbow or knee over a whole clip. Every few frames it tries a full circle of directions, then
     finds the one path through them that costs least: inside the joint's range, off the mat, out of the other body, near the
     pose and never swinging faster than a person could. Choosing it all at once is what stops a joint flipping sides. */
  function route(n, axis, want, cost, free) {
    const D = 24, W = 2 * Math.PI / D, GAP = 4, C = Math.ceil((n - 1) / GAP) + 1, carry = [], pose = []; let r = V.ortho(want(0), axis(0));
    for (let i = 0; i < n; i++) {
      const u = axis(i); if (i) { const o = axis(i - 1), c = V.cross(o, u), d = V.dot(o, u); r = V.ortho(d < -.999 ? r : V.add(V.add(V.mul(r, d), V.cross(c, r)), V.mul(c, V.dot(c, r) / (1 + d))), u); }
      const w = V.ortho(want(i), u); carry.push(r); pose.push(Math.atan2(V.dot(V.cross(r, w), u), V.dot(r, w)));
    }
    let calm = true; for (let i = 0; calm && i < n; i += GAP) calm = cost(i, want(i), free(i)) < .02 && (!i || Math.abs(Math.atan2(Math.sin(pose[i] - pose[i - GAP]), Math.cos(pose[i] - pose[i - GAP]))) < .5); if (calm) return about(n, axis, want, 13); // comfortable as posed: nothing to search for
    const turn = (i, a) => V.add(V.mul(carry[i], Math.cos(a)), V.mul(V.cross(axis(i), carry[i]), Math.sin(a))), off = x => x - Math.round(x / (2 * Math.PI)) * 2 * Math.PI, back = []; let best = new Float64Array(D);
    for (let c = 0; c < C; c++) {
      const i = Math.min(n - 1, c * GAP), f = free(i), next = new Float64Array(D), from = new Int8Array(D);
      for (let q = 0; q < D; q++) { let low = 1e9; if (!c) low = 0; else for (let z = -2; z <= 2; z++) { const v = best[(q + z + D) % D] + z * z * .05; if (v < low) { low = v; from[q] = z; } } const a = q * W, t = Math.abs(off(a - pose[i])); next[q] = low + t * (f ? .14 : 1.5) + t * t * .05 + cost(i, turn(i, a), f); }
      best = next; back.push(from);
    }
    let q = best.indexOf(Math.min(...best)), a = q * W; const at = new Float64Array(C); for (let c = C - 1; c >= 0; c--) { at[c] = a; const z = back[c][q]; q = (q + z + D) % D; a += z * W; }
    const path = Array.from({ length: n }, (_, i) => { const x = i / GAP, c = Math.min(C - 2, Math.floor(x)), v = C < 2 ? at[0] : at[c] + (at[c + 1] - at[c]) * Math.min(1, x - c), d = off(pose[i] - v); return v + d * clamp((.4 - Math.abs(d)) / .15, 0, 1); }); // close to the pose: use the pose itself
    return carry.map((c, i) => turn(i, SPREAD.reduce((o, k, j) => o + k * path[clamp(i + j - 5, 0, n - 1)], 0)));
  }
  /* Which way the hips, chest and face point, as an angle about the spine or neck carried on from one frame to the next. Kept
     to the speed a person can turn, so a body going upside down or spinning rolls over instead of flipping in one frame. */
  function turning(clip) {
    const n = Math.ceil(clip.total / 1000 * HZ) + 2, all = Array.from({ length: n }, (_, i) => posed(clip, i * 1000 / HZ, 0));
    const blur = (g, i) => SPREAD.reduce((o, k, q) => V.mad(o, g(clamp(i + q - 5, 0, n - 1)), k), [0, 0, 0]);
    clip.turns = ['A', 'B'].map(w => {
      const J = i => all[i][w], pf = about(n, i => J(i).up, i => J(i).pf, 13), cf = about(n, i => J(i).up, i => J(i).cf, 13), h = all.map((_, i) => J(i).hu);
      for (let i = 1; i < n; i++) h[i] = within(h[i], h[i - 1], 8); for (let i = n - 2; i >= 0; i--) h[i] = within(h[i], h[i + 1], 8);
      const hu = h.map((_, i) => V.norm(blur(q => h[q], i))), hf = about(n, i => hu[i], i => J(i).hf, 13);
      const c = about(n, i => J(i).up, i => within(cf[i], pf[i], 44), 13), u = hu.map((v, i) => within(v, J(i).up, 55)), f = about(n, i => u[i], i => within(V.ortho(hf[i], u[i]), V.ortho(c[i], u[i]), 74), 13); // the spine twists about 45 degrees, the neck about 80
      return pf.map((v, i) => ({ pf: v, cf: c[i], hu: u[i], hf: f[i] }));
    });
  }
  // Last, take out sudden kinks: where a limb changes speed faster than muscle could manage, its path is blended with a smoothed
  // one. The limb that lands a strike is left alone around the hit.
  // a pose can set an elbow or knee by hand (an arm wrapped round a neck, a knee closed over an ankle): `set` names the joint, and a rolled shoulder implies its elbow
  const pinned = (clip, i, me, s, m) => { const { p, k, e } = sample(clip, i * 1000 / HZ), P = (e > .5 ? k : p)[me]; return !!(m === 'e' && P[s + 'sh'] || P.set && P.set.includes(s + m)); };
  const near = new WeakMap(); // each body part as a middle and a half length, worked out once per frame
  function inside(foe, S, m, end, r) { // how deep a bent limb sits in the other body, in metres
    let parts = near.get(foe); if (!parts) near.set(foe, parts = CAPS.map(([a, b, , , R]) => { const x = foe[a], y = foe[b]; return [x, y, (x[0] + y[0]) / 2, (x[1] + y[1]) / 2, (x[2] + y[2]) / 2, Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]) / 2 + R]; }));
    let sum = 0; for (let h = 0; h < 2; h++) {
      const p = h ? m : S, q = h ? end : m, cx = (p[0] + q[0]) / 2, cy = (p[1] + q[1]) / 2, cz = (p[2] + q[2]) / 2, l = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) / 2 + r;
      for (let c = 0; c < parts.length; c++) { const o = parts[c], dx = o[2] - cx, dy = o[3] - cy, dz = o[4] - cz, far = l + o[5]; if (dx * dx + dy * dy + dz * dz > far * far) continue; const x = o[0], y = o[1]; closest(p[0], p[1], p[2], q[0], q[1], q[2], x[0], x[1], x[2], y[0], y[1], y[2]); const d = r + CAPS[c][4] - SOFT - clo[5]; if (d > 0) sum += d; }
    }
    return sum;
  }
  function* soften(list, foe, clip, me) {
    foe.forEach(J => near.delete(J));
    const n = list.length, R = 6, hits = clip.keys.map((k, i) => k.hit && clip.p !== 'submission' && k.hit[0] !== me ? [clip.marks[i].b / 1000 * HZ, k.hit.slice(2)] : null).filter(Boolean);
    const G = [.02, .05, .09, .13, .16, .18, .16, .13, .09, .05, .02].map((v, i, a) => v / a.reduce((x, y) => x + y));
    for (const [s, a, m, e] of LIMBS) {
      yield; const S = list.map(J => J[s + a]), M = list.map(J => J[s + m]), E = list.map(J => J[s + e]), P = list.map(J => J[s + m + 'p']), up = M.map((v, i) => V.norm(V.sub(v, S[i]))), lo = E.map((v, i) => V.norm(V.sub(v, M[i]))), kink = new Float32Array(n), need = new Float32Array(n);
      for (let i = 1; i < n - 1; i++) kink[i] = Math.max(...[up, lo].map(d => V.len(V.sub(V.add(d[i - 1], d[i + 1]), V.mul(d[i], 2))))) / RAD; // degrees per frame, per frame
      const calm = i => hits.reduce((c, [f, at]) => { if (Math.abs(f - i) > 14) return c; const h = clamp(Math.round(f), 0, n - 1), T = foe[h][at], near = q => Math.min(V.len(V.sub(list[h][q[0] + q[3]], T)), V.len(V.sub(list[h][q[0] + q[2]], T))), mine = near([s, a, m, e]); return LIMBS.some(q => near(q) < mine - .001) ? c : Math.min(c, clamp((Math.abs(f - i) - 6) / 8, 0, 1)); }, 1);
      for (let i = 0; i < n; i++) { let k = 0; for (let q = -R; q <= R; q++) k = Math.max(k, kink[clamp(i + q, 0, n - 1)] * (1 - Math.abs(q) / (R + 1))); need[i] = clamp((k - 2.5) / 5, 0, 1) * calm(i); }
      const mean = (L, i) => G.reduce((o, k, q) => V.mad(o, L[clamp(i + q - 5, 0, n - 1)], k), [0, 0, 0]), arm = E.map((v, i) => V.sub(v, S[i])), res = [];
      const way = arm.map((v, i) => need[i] < .01 ? v : V.lerp(v, mean(arm, i), need[i])), line = way.map(V.norm), B = BUILD[me], l1 = m === 'k' ? B.th : B.ua, l2 = m === 'k' ? B.sh : B.fa, g = s === 'l' ? -1 : 1;
      const w = m === 'k' ? .07 : .045, leg = m === 'k', most = leg ? FOLD.leg : FOLD.arm, pole = route(n, i => line[i], i => P[i], (i, p, free) => {
        const J = list[i], r = ik(S[i], V.add(S[i], way[i]), l1, l2, p, most), low = Math.max(0, .065 - r.mid[1]) * 90; if (!free) return low;
        return low + (leg ? strainLeg(J, g, S[i], r.mid, r.end) : strainArm(J, g, S[i], r.mid, r.end, p)) * 1.5 + inside(foe[i], S[i], r.mid, r.end, w) * 9;
      }, i => !pinned(clip, i, me, s, m));
      for (let i = 0; i < n; i++) { const to = V.add(S[i], way[i]); to[1] = Math.max(to[1], m === 'k' ? .075 : .05); res.push(lift(S[i], ik(S[i], to, l1, l2, pole[i], m === 'k' ? FOLD.leg : FOLD.arm), m === 'k' ? .06 : .05)); }
      res.forEach((r, i) => { const J = list[i], leg = m === 'k'; J[s + m] = r.mid; J[s + m + 'p'] = r.pole; J[s + e] = r.end;
        if (leg) { J[s + 'ball'] = V.mad(J[s + 'a'], J[s + 't'], .12); J[s + 'thigh'] = V.lerp(J[s + a], J[s + m], .62); J[s + 'calf'] = V.lerp(J[s + m], J[s + e], .4); } else J[s + 'fist'] = V.mad(J[s + e], V.norm(V.sub(J[s + e], J[s + m])), .07); });
    }
  }
  // Hips, neck and head cannot change speed in a single frame: spread any jolt over the frames around it
  function cushion(list) {
    const n = list.length, fix = new Float32Array(n * N * 3), G = [.02, .05, .09, .13, .16, .18, .16, .13, .09, .05, .02].map((v, i, a) => v / a.reduce((x, y) => x + y));
    ['hip', 'neck', 'head'].forEach((name, q) => {
      const X = list.map(J => J[name]), g = X.map((v, i) => i && i < n - 1 ? V.len(V.sub(V.add(X[i - 1], X[i + 1]), V.mul(v, 2))) * HZ * HZ / 9.81 : 0), at = i => X[clamp(i, 0, n - 1)];
      for (let i = 0; i < n; i++) { let k = 0; for (let o = -6; o <= 6; o++) k = Math.max(k, (g[clamp(i + o, 0, n - 1)] || 0) * (1 - Math.abs(o) / 8)); const need = clamp((k - 7) / 9, 0, 1); if (need < .01) continue; const m = G.reduce((o, k, j) => V.mad(o, at(i + j - 5), k), [0, 0, 0]); for (let x = 0; x < 3; x++) fix[i * N * 3 + q * 3 + x] = (m[x] - X[i][x]) * need; }
    });
    return fix;
  }
  // Last look at each joint: where one is still past the end of its range, swing the elbow or knee the few degrees that bring it back, easing in and out
  function spare(list) {
    const n = list.length, K = 7;
    LIMBS.forEach(([s, a, m, e, g], q) => {
      const leg = q > 1, at = (J, t) => { const S = J[s + a], d = V.norm(V.sub(J[s + e], S)), p = V.ortho(J[s + m + 'p'], d), c = V.add(V.mul(p, Math.cos(t)), V.mul(V.cross(d, p), Math.sin(t))); return ik(S, J[s + e], V.len(V.sub(J[s + m], S)), V.len(V.sub(J[s + e], J[s + m])), c, .02); };
      const need = list.map(J => { let low = beyond(J, g, leg, J[s + a], J[s + m], J[s + e]), best = 0; if (low < .001) return 0; for (let t = 2; t <= 30; t += 2) for (const z of [-t, t]) { const r = at(J, z * RAD), c = beyond(J, g, leg, J[s + a], r.mid, r.end) + t * .0004 + Math.max(0, .06 - r.mid[1]) * 20; if (c < low - .001) { low = c; best = z; } } return best; });
      if (!need.some(Boolean)) return;
      list.forEach((J, i) => { let t = 0; for (let o = -K; o <= K; o++) { const v = (need[i + o] || 0) * (.5 + .5 * Math.cos(Math.PI * o / (K + 1))); if (Math.abs(v) > Math.abs(t)) t = v; } if (Math.abs(t) < .1) return;
        const r = at(J, t * RAD); J[s + m] = r.mid; J[s + m + 'p'] = r.pole; J[s + e] = r.end; if (leg) { J[s + 'thigh'] = V.lerp(J[s + a], r.mid, .62); J[s + 'calf'] = V.lerp(r.mid, r.end, .4); } else J[s + 'fist'] = V.mad(r.end, V.norm(V.sub(r.end, r.mid)), .07); });
    });
  }
  // The fastest an elbow or knee can open or close, in degrees a frame. The moment a strike lands is kept as posed.
  function tempo(list, clip, me) {
    const n = list.length, hits = clip.keys.map((k, i) => k.hit && k.hit[0] !== me ? Math.round(clip.marks[i].b / 1000 * HZ) : -1).filter(i => i >= 0 && i < n);
    LIMBS.forEach(([s, a, m, e], q) => {
      const most = q < 2 ? 36 : 23, l1 = V.len(V.sub(list[0][s + m], list[0][s + a])), l2 = V.len(V.sub(list[0][s + e], list[0][s + m]));
      const f = list.map(J => Math.acos(clamp(V.dot(V.norm(V.sub(J[s + m], J[s + a])), V.norm(V.sub(J[s + e], J[s + m]))), -1, 1)) / RAD), g = f.slice(), h = f.slice(), pin = i => hits.includes(i);
      for (let i = 1; i < n; i++) if (!pin(i)) g[i] = clamp(f[i], g[i - 1] - most, g[i - 1] + most);
      for (let i = n - 2; i >= 0; i--) if (!pin(i)) h[i] = clamp(f[i], h[i + 1] - most, h[i + 1] + most);
      list.forEach((J, i) => { const next = hits.find(x => x >= i && x - i < 14), v = next !== undefined ? h[i] : g[i]; if (Math.abs(v - f[i]) < .5) return;
        const S = J[s + a], d = V.norm(V.sub(J[s + e], S)), r = lift(S, ik(S, V.mad(S, d, Math.sqrt(l1 * l1 + l2 * l2 + 2 * l1 * l2 * Math.cos(v * RAD))), l1, l2, J[s + m + 'p'], .02), q < 2 ? .05 : .06); J[s + m] = r.mid; J[s + m + 'p'] = r.pole; J[s + e] = r.end;
        if (q > 1) { J[s + 'ball'] = V.mad(r.end, J[s + 't'], .12); J[s + 'thigh'] = V.lerp(S, r.mid, .62); J[s + 'calf'] = V.lerp(r.mid, r.end, .4); } else J[s + 'fist'] = V.mad(r.end, V.norm(V.sub(r.end, r.mid)), .07); });
    });
  }
  // Carry a blow the last few centimetres to the skin. `land` on a key names the limb and the distance: the body leans in with it and every bone keeps its length.
  function land(list, clip, me) {
    clip.keys.forEach((key, q) => {
      if (!key.land || key.hit[0] === me) return; const [tip, ...D] = key.land, f = Math.round(clip.marks[q].b / 1000 * HZ), leg = /k|a/.test(tip[1]), back = key.say ? .6 : 1, ease = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
      list.forEach((J, i) => {
        const w = i <= f ? ease((i - f + 12) / 12) : ease((f + 4 + 18 * back - i) / (18 * back)); if (w < .002) return;
        const d = V.mul(D, w), M = N * 3, len = LIMBS.map(([s, a, m, e]) => [V.len(V.sub(J[s + m], J[s + a])), V.len(V.sub(J[s + e], J[s + m]))]), poles = LIMBS.map(([s, , m]) => J[s + m + 'p']);
        const move = (v, hip, up, end) => { const fix = new Float64Array(M * 2); [hip, up, up, 0, 0, up, up, 0, 0, 0, 0].forEach((k, p) => { if (['hip', 'neck', 'head', 'le', 're', 'lw', 'rw', 'lk', 'rk', 'la', 'ra'][p] === (tip[1] === 'k' ? tip[0] + 'a' : tip)) k = end; for (let x = 0; x < 3; x++) fix[p * 3 + x] = v[x] * k; }); shift(J, fix, 0, 0); };
        move(d, leg ? .7 : .45, leg ? .4 : 1.1, 1);
        const at = LIMBS.findIndex(([s, , m, e]) => s + e === tip || s + m === tip), [s, a, , e] = LIMBS[at], line = V.sub(J[s + e], J[s + a]), over = V.len(line) - (len[at][0] + len[at][1]) * .998; if (over > 0) move(V.mul(V.norm(line), over), leg ? 1 : .5, leg ? .5 : 1, 0);
        LIMBS.forEach(([s, a, m, e], n) => { const S = J[s + a], E = J[s + e], r = lift(S, ik(S, E, len[n][0], len[n][1], V.ortho(poles[n], V.norm(V.sub(E, S))), .02), n < 2 ? .05 : .06); J[s + m] = r.mid; J[s + m + 'p'] = r.pole; J[s + e] = r.end;
          if (n > 1) { J[s + 'ball'] = V.mad(r.end, J[s + 't'], .12); J[s + 'thigh'] = V.lerp(S, r.mid, .62); J[s + 'calf'] = V.lerp(r.mid, r.end, .4); } else J[s + 'fist'] = V.mad(r.end, V.norm(V.sub(r.end, r.mid)), .07); });
      });
    });
  }
  // how far each hand has come off what its pose tells it to hold, now that both bodies are where contact left them
  function regrip(s, me, J, foe, out) {
    const a = s.p[me], b = s.k[me], e = s.e; ['lh', 'rh'].forEach((h, q) => {
      const at = k => { const v = k[h]; if (!grips(k, h)) return null; const [ref, x = 0, y = 0, z = 0] = typeof v === 'string' ? [v] : v, j = (ref[0] === 's' ? J : foe)[ref.slice(2)]; return j && [j[0] + x, j[1] + y, j[2] + z]; }, A = at(a), B = at(b), w = (A ? 1 - e : 0) + (B ? e : 0); if (w < .02) return;
      const T = A && B ? V.lerp(A, B, e) : A || B, d = V.sub(T, J[h[0] + 'w']), l = V.len(d), k = w * Math.min(1, .3 / (l || 1)); for (let x = 0; x < 3; x++) { out[(5 + q) * 3 + x] += d[x] * k; out[(3 + q) * 3 + x] += d[x] * k * .5; }
    });
  }
  function steady(clip) {
    const n = Math.ceil(clip.total / 1000 * HZ) + 2, raw = [new Float32Array(n * 12), new Float32Array(n * 12)], last = [[], []];
    for (let i = 0; i < n; i++) { const S = posed(clip, i * 1000 / HZ, 0); [S.A, S.B].forEach((J, w) => { LIMBS.forEach(([s, a, m, e, g], q) => {
      const d = V.norm(V.sub(J[s + e], J[s + a])), bent = V.len(V.sub(J[s + e], J[s + a])) / (q < 2 ? L.ua + L.fa : L.th + L.sh), p = last[w][q] = pinned(clip, i, w ? 'b' : 'a', s, m) ? V.norm(J[s + m + 'p']) : comfort(J, g, q > 1, J[s + a], J[s + e], V.len(V.sub(J[s + m], J[s + a])), V.len(V.sub(J[s + e], J[s + m])), J[s + m + 'p'], last[w][q]), k = .15 + clamp((1 - bent) * 12, 0, 1); for (let x = 0; x < 3; x++) raw[w][i * 12 + q * 3 + x] = p[x] * k; }); }); } // a nearly straight limb says little about where its joint points
    const cap = 11, step = (R, i, j) => { for (let q = 0; q < 4; q++) { const at = f => [0, 1, 2].map(x => R[f * 12 + q * 3 + x]), v = at(i), k = V.len(v), p = within(V.mul(v, 1 / k), V.norm(at(j)), cap); for (let x = 0; x < 3; x++) R[i * 12 + q * 3 + x] = p[x] * k; } };
    for (const R of raw) { for (let i = 1; i < n; i++) step(R, i, i - 1); for (let i = n - 2; i >= 0; i--) step(R, i, i + 1); }
    const K = [.03, .05, .08, .11, .14, .18, .14, .11, .08, .05, .03]; clip.poles = raw.map(R => { const out = new Float32Array(R.length); for (let i = 0; i < n; i++) for (let q = 0; q < 11; q++) { const s = clamp(i + q - 5, 0, n - 1) * 12; for (let x = 0; x < 12; x++) out[i * 12 + x] += R[s + x] * K[q]; } return out; });
  }
  function settle(J, poles, i, f) {
    LIMBS.forEach(([s, a, m, e], q) => {
      const at = x => poles[i * 12 + q * 3 + x] * (1 - f) + poles[(i + 1) * 12 + q * 3 + x] * f, S = J[s + a], E = J[s + e], M = J[s + m], d = V.norm(V.sub(E, S)); let p = [at(0), at(1), at(2)]; p = V.mad(p, d, -V.dot(p, d)); if (V.len(p) < .01) p = J[s + m + 'p'];
      const l1 = V.len(V.sub(M, S)), l2 = V.len(V.sub(E, M)), r = lift(S, ik(S, E, l1, l2, V.norm(p), .02), q < 2 ? .05 : .06);
      J[s + m] = r.mid; J[s + m + 'p'] = r.pole;
      if (q < 2) J[s + 'fist'] = V.mad(E, V.norm(V.sub(E, J[s + m])), .07); else { J[s + 'thigh'] = V.lerp(S, J[s + m], .62); J[s + 'calf'] = V.lerp(J[s + m], E, .4); }
    });
  }
  function turnLimbs(S, clip, t) { const n = clip.poles[0].length / 12, x = clamp(t / 1000 * HZ, 0, n - 1.001), i = Math.floor(x); settle(S.A, clip.poles[0], i, x - i); settle(S.B, clip.poles[1], i, x - i); }
  const MOVED = [['hip', 'lhip', 'rhip', 'small', 'belly', 'liver'], ['neck', 'ls', 'rs', 'chest', 'back', 'throat', 'nape'], ['head', 'face', 'chin', 'occ', 'earl', 'earr'], ['le'], ['re'], ['lw'], ['rw'], ['lk'], ['rk'], ['la'], ['ra']];
  function shift(J, fix, i, f) { // add the corrections for one moment and rebuild what depends on them
    const M = N * 3, at = m => fix[i * M + m] * (1 - f) + fix[(i + 1) * M + m] * f;
    MOVED.forEach((names, q) => { const x = at(q * 3), y = at(q * 3 + 1), z = at(q * 3 + 2); for (const n of names) J[n] = [J[n][0] + x, J[n][1] + y, J[n][2] + z]; });
    J.up = V.norm(V.sub(J.neck, J.hip)); J.pf = V.ortho(J.pf, J.up); J.pr = V.cross(J.pf, J.up); J.cf = V.ortho(J.cf, J.up); J.cr = V.cross(J.cf, J.up);
    const bend = (r, m, e, old) => { const d = V.norm(V.sub(e, r)), a = V.sub(m, r), p = V.mad(a, d, -V.dot(a, d)); return V.norm(V.mad(p, V.ortho(old, d), .03)); };
    for (const s of ['l', 'r']) {
      J[s + 'ep'] = bend(J[s + 's'], J[s + 'e'], J[s + 'w'], J[s + 'ep']); J[s + 'kp'] = bend(J[s + 'hip'], J[s + 'k'], J[s + 'a'], J[s + 'kp']);
      J[s + 'fist'] = V.mad(J[s + 'w'], V.norm(V.sub(J[s + 'w'], J[s + 'e'])), .07); const toe = J[s + 't'], dip = -(Math.max(J[s + 'a'][1], .075) - .07) / .2; if (toe[1] < dip) { const g = Math.sqrt(1 - dip * dip) / (Math.hypot(toe[0], toe[2]) || 1); J[s + 't'] = [toe[0] * g, dip, toe[2] * g]; }
      J[s + 'ball'] = V.mad(J[s + 'a'], J[s + 't'], .12);
      J[s + 'thigh'] = V.lerp(J[s + 'hip'], J[s + 'k'], .62); J[s + 'calf'] = V.lerp(J[s + 'k'], J[s + 'a'], .4);
    }
  }
  const UNIT = new Set(['up', 'pf', 'pr', 'cf', 'cr', 'hu', 'hf', 'lep', 'rep', 'lkp', 'rkp', 'lt', 'rt', 'lsole', 'rsole']), PLANTED = /^[lr](a|ball|t|sole)$/;
  // how free each moment is for small idle movement: 1 while both hold still, 0 while anyone moves fast or a blow lands
  function calmness(clip) {
    const film = clip.film; if (film.calm) return film.calm; const { n, names, F } = film, C = new Float32Array(n), look = ['hip', 'neck', 'lw', 'rw', 'la', 'ra'].map(k => names.indexOf(k) * 3);
    for (let i = 0; i < n; i++) { const p = Math.max(0, i - 3) * F, q = Math.min(n - 1, i + 3) * F, dt = (q - p) / F / HZ || 1; let v = 0; for (const X of [film.A, film.B]) for (const a of look) v = Math.max(v, Math.hypot(X[q + a] - X[p + a], X[q + a + 1] - X[p + a + 1], X[q + a + 2] - X[p + a + 2]) / dt); C[i] = 1 - clamp((v - .12) / .5, 0, 1); }
    if (clip.p !== 'submission') clip.keys.forEach((k, q) => { if (k.hit) for (let i = Math.max(0, Math.floor((clip.marks[q].b - 200) / 1000 * HZ)), e = Math.min(n, (clip.marks[q].b + 200) / 1000 * HZ); i < e; i++) C[i] = 0; });
    const low = C.map((_, i) => { let m = 1; for (let q = Math.max(0, i - 14); q <= Math.min(n - 1, i + 14); q++) m = Math.min(m, C[q]); return m; }); // ease in and out of it
    return film.calm = low.map((_, i) => { let m = 0, c = 0; for (let q = Math.max(0, i - 14); q <= Math.min(n - 1, i + 14); q++) { m += low[q]; c++; } return m / c; });
  }
  /* A living body never stands still: weight drifts from foot to foot, the knees give a little and the guard floats.
     The drift depends on height alone and two fighters in a clinch share it, so whatever touches stays touching. */
  const HOLDS = ['head', 'neck', 'ls', 'rs', 'le', 're', 'lw', 'rw', 'hip', 'lk', 'rk', 'la', 'ra'];
  function alive(A, B, clock, calm) {
    [[A, 0], [B, 2.4]].forEach(([J, ph]) => { J.breath = .5 + .5 * Math.sin(clock * 3 + ph); }); // 0 empty, 1 full: close to 29 breaths a minute, a working pace
    if (!calm) return;
    let touch = 9; for (const [X, Y] of [[A, B], [B, A]]) for (const h of ['lw', 'rw']) for (const k of HOLDS) touch = Math.min(touch, V.len(V.sub(X[h], Y[k])));
    const tied = Math.max(clamp((1.05 - Math.hypot(A.hip[0] - B.hip[0], A.hip[2] - B.hip[2])) / .25, 0, 1), clamp((.36 - touch) / .14, 0, 1)), wave = ph => [Math.sin(clock * 1.9 + ph) + .5 * Math.sin(clock * 3.1 + ph * 2), Math.cos(clock * 3.7 + ph) - 1, Math.sin(clock * 1.5 + ph * 1.3 + 1) + .5 * Math.sin(clock * 2.7 + ph)], both = wave(.6), up = J => clamp((J.neck[1] - .8) / .4, 0, 1), level = (up(A) + up(B)) / 2;
    [[A, 0], [B, 2.4]].forEach(([J, ph]) => {
      const own = wave(ph), tall = up(J) * (1 - tied) + level * tied, d = [.0095, .0075 * tall, .0085].map((k, c) => k * (1.75 - .75 * tall) * calm * (own[c] * (1 - tied) + both[c] * tied * .8)), at = p => { const u = clamp((p[1] - .08) / .62, 0, 1), w = u * u * (3 - 2 * u); return [p[0] + d[0] * w, p[1] + d[1] * w, p[2] + d[2] * w]; };
      const size = (a, b) => V.len(V.sub(J[a], J[b])), L = {}; for (const s of ['l', 'r']) L[s] = [size(s + 'hip', s + 'k'), size(s + 'k', s + 'a'), size(s + 's', s + 'e'), size(s + 'e', s + 'w')];
      const free = calm * (1 - tied) * tall;
      for (const k in J) if (Array.isArray(J[k]) && !UNIT.has(k) && !PLANTED.test(k)) J[k] = at(J[k]);
      for (const s of ['l', 'r']) {
        const g = clock * 2.6 + ph + (s === 'l' ? 0 : 1.4); if (J[s + 'w'][1] > 1) J[s + 'w'] = V.add(J[s + 'w'], V.mul([Math.sin(g), Math.cos(g * 1.3), Math.sin(g * .7)], .007 * free));
        const leg = ik(J[s + 'hip'], J[s + 'a'], L[s][0], L[s][1], J[s + 'kp'], .02), arm = ik(J[s + 's'], J[s + 'w'], L[s][2], L[s][3], J[s + 'ep'], .02);
        leg.mid[1] = Math.max(leg.mid[1], Math.min(J[s + 'k'][1], .07)); J[s + 'k'] = leg.mid; J[s + 'kp'] = leg.pole; J[s + 'e'] = V.lerp(J[s + 'e'], arm.mid, 1 - .5 * tied); J[s + 'w'] = arm.end; // an almost straight arm would throw its elbow about if it were solved exactly
        J[s + 'fist'] = V.mad(J[s + 'w'], V.norm(V.sub(J[s + 'w'], J[s + 'e'])), .07); J[s + 'thigh'] = V.lerp(J[s + 'hip'], J[s + 'k'], .62); J[s + 'calf'] = V.lerp(J[s + 'k'], J[s + 'a'], .4);
      }
    });
  }
  function state(clip, t, clock = 0) {
    prepare(clip); const { n, names, F, A, B } = clip.film, x = clamp(t / 1000 * HZ, 0, n - 1.001), i = Math.floor(x), f = x - i;
    const read = from => { const J = {}; names.forEach((k, q) => { const a = i * F + q * 3, b = a + F, v = [0, 1, 2].map(c => from[a + c] * (1 - f) + from[b + c] * f); J[k] = UNIT.has(k) ? V.norm(v) : v; }); J.breath = 0; return J; };
    const out = { A: read(A), B: read(B), s: sample(clip, t) }; if (clock) { const C = calmness(clip); alive(out.A, out.B, clock, C[i] * (1 - f) + C[i + 1] * f); } return out;
  }

  // Camera target and distance that keep every keyframe of a clip in view
  const frames = new Map();
  function frame(clip, az, el, asp) {
    const id = [clip.id || clip.keys.length, az, el, asp.toFixed(2)].join(); if (clip.id && frames.has(id)) return frames.get(id);
    const pts = [];
    clip.keys.forEach((k, i) => { const { A, B } = posed(clip, clip.marks[i].b + .01); for (const J of [A, B]) for (const n of ['head', 'hip', 'neck', 'lk', 'rk', 'lball', 'rball', 'la', 'ra', 'le', 're', 'lfist', 'rfist']) pts.push(J[n]); });
    const a = az * Math.PI / 180, e = el * Math.PI / 180, R = [Math.cos(a), 0, -Math.sin(a)], F = [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)], U = V.cross(F, R);
    let c = [0, .6, 0], d = 3; const tan = Math.tan(13 * Math.PI / 180), pad = .15;
    for (let it = 0; it < 3; it++) {
      let x0 = 9, x1 = -9, y0 = 9, y1 = -9; const q = pts.map(p => { const v = V.sub(p, c); return [V.dot(v, R), V.dot(v, U), V.dot(v, F)]; });
      for (const [x, y, z] of q) { const s = d / (d - z); x0 = Math.min(x0, (x - pad) * s); x1 = Math.max(x1, (x + pad) * s); y0 = Math.min(y0, (y - pad) * s); y1 = Math.max(y1, (y + pad) * s); }
      c = V.mad(V.mad(c, R, (x0 + x1) / 2), U, (y0 + y1) / 2);
      d = Math.max((x1 - x0) / 2 / (tan * asp), (y1 - y0) / 2 / tan) * 1.04;
    }
    const f = { c, d: Math.max(d, 2.6) }; if (clip.id) frames.set(id, f); return f;
  }

  // Draw one view into a 2D canvas. view: {clip, t, clock, az, el, zoom, solo, mirror, floor, shift, alpha}
  function draw(cv, view) {
    if ((lost || !set) && !init()) return had && 'later'; if (!ok) return false;
    if (renderer.getContext().isContextLost()) { lost = true; retry = performance.now() + 300; return 'later'; }
    const w = cv.width, h = cv.height; if (!w || !h) return true;
    const cur = renderer.getSize(new T.Vector2()); if (cur.x !== w || cur.y !== h) renderer.setSize(w, h, false);
    const { A, B, s } = (view.clip.fix ? state : posed)(view.clip, view.t, view.clock || 0);
    // eyes blink every few seconds and squeeze shut when the head is hit or a hold bites; the mouth opens with it
    [[A, 'a', 0], [B, 'b', 2.3]].forEach(([J, me, ph]) => {
      const c = (view.clock || 0) + ph, beat = (c + .9 * Math.sin(c * .37)) % 3.7, blink = view.clock ? clamp(1 - Math.abs(beat - .09) / .09, 0, 1) : 0, k = s.blow, hold = view.clip.p === 'submission', mine = k.hit && k.hit[0] === me, on = clamp((k.since + 50) / 70, 0, 1);
      const pain = !mine ? 0 : hold ? on * .85 * (view.clip.tap ? clamp((TAP.free + 300 - k.since) / 300, 0, 1) : 1) : on * clamp((420 - k.since) / 160, 0, 1) * (/face|chin|ear|head|throat/.test(k.hit) ? 1 : .55);
      J.shut = Math.max(blink, pain); J.gasp = Math.max(pain * .9, k.hit && !mine && !hold ? on * clamp((300 - k.since) / 150, 0, 1) * .4 : 0); // the one who strikes breathes out
    });
    // hands open to hold something or to post on the mat, and close to guard and to strike
    [[A, 'a'], [B, 'b']].forEach(([J, me]) => ['l', 'r'].forEach(q => {
      const f = q + 'h', target = k => typeof k[me][f] === 'string' ? k[me][f] : k[me][f][0], blow = k => k.hit && view.clip.p !== 'submission' && k.hit[0] !== me && String(target(k)).slice(2) === k.hit.slice(2);
      const holds = k => grips(k[me], f) && !blow(k) ? 1 : 0, e = s.e; J[q + 'open'] = Math.max(holds(s.p) * (1 - e) + holds(s.k) * e, blow(s.k) || blow(s.p) ? 0 : clamp((.2 - J[q + 'w'][1]) / .08, 0, 1)); }));
    if (view.clip.tap && s.i === view.clip.keys.length - 1) { const q = view.clip.tap[0] + 'open'; B[q] = Math.max(B[q], clamp((s.since - TAP.from) / 120, 0, 1)); } // a flat hand
    figs.a.pose(A, view, h, view.solo ? null : B); figs.b.pose(B, view, h, A);
    figs.b.root.visible = !view.solo; mat.visible = view.floor !== false;
    fence.visible = view.clip.fence !== undefined; if (fence.visible) fence.position.set(view.clip.fence, 0, 0);
    const az = view.az * Math.PI / 180, el = view.el * Math.PI / 180, asp = w / h;
    if (!view.clip.marks) timing(view.clip);
    const f = frame(view.clip, view.clip.cam[0], view.clip.cam[1], asp), d = (view.dist || f.d) * (view.zoom || 1), c = view.focus || f.c;
    camera.position.set(c[0] + Math.sin(az) * Math.cos(el) * d, Math.max(.05, c[1] + Math.sin(el) * d), c[2] + Math.cos(az) * Math.cos(el) * d);
    camera.up.set(0, 1, 0); camera.lookAt(c[0], c[1], c[2]); camera.aspect = asp;
    if (view.shift) camera.setViewOffset(w, h, -view.shift[0] * w, -view.shift[1] * h, w, h); else camera.clearViewOffset();
    camera.updateProjectionMatrix();
    star.visible = false;
    const slap = view.clip.tap && s.i === view.clip.keys.length - 1 ? TAP.at.filter(t => s.since >= t - 15 && s.since < t + 170).pop() : undefined;
    if (slap !== undefined) { // a small mark at each tap, seen even when a body hides the hand
      star.visible = !view.solo; star.position.set(...state(view.clip, s.blow.at + slap).B[view.clip.tap[0] + 'fist']); star.quaternion.copy(camera.quaternion); star.scale.setScalar(.34); star.children.forEach(o => { o.material.opacity = clamp((slap + 170 - s.since) / 90, 0, 1); });
    } else if (s.blow.hit && s.blow.since > -40 && s.blow.since < 320) {
      const [who, j] = s.blow.hit.split('.'), S = view.clip.fix && s.blow.since > 0 ? state(view.clip, s.blow.at) : { A, B }, p = S[who === 'a' ? 'A' : 'B'][j]; // the mark stays where the blow landed
      star.visible = !view.solo; star.position.set(p[0], p[1], p[2]); star.quaternion.copy(camera.quaternion); star.rotateZ(.3);
      star.scale.setScalar((view.clip.p === 'submission' ? .45 : 1) * (.7 + .4 * EASE.out(clamp((s.blow.since + 40) / 200, 0, 1)))); star.children.forEach(o => { o.material.opacity = clamp((320 - s.blow.since) / 160, 0, 1); });
    }
    renderer.setClearColor(0, 0); renderer.render(scene, camera);
    { // what was drawn and how to find any point of it on the canvas, for the measurements js/physics.js draws on top
      const m = new T.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).elements;
      view.S = { A, B, s }; view.project = p => { const q = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15], x = ((m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / q * .5 + .5) * w; return [view.mirror ? w - x : x, (.5 - (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / q * .5) * h]; };
    }
    const g = cv.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h);
    if (view.mirror) { g.translate(w, 0); g.scale(-1, 1); }
    g.globalAlpha = view.alpha === undefined ? 1 : view.alpha; g.drawImage(renderer.domElement, 0, 0, w, h); g.globalAlpha = 1;
    return true;
  }
  return { draw, BUILD, warm, frame, state, posed, overlap, selfOverlap, prepare, sample, timing, join, TAP, V, ready: () => ok };
})();
