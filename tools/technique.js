/* What makes each technique the technique, written as geometry and measured on the finished motion.
   A blow has a weapon, a target and the face of the target it must arrive on (a low kick lands on the outside of the thigh).
   A hold is a loop: the neck, arm or leg it traps must really pass through it.
   Every claim gives a number and the range it has to be in. Used by tools/check.js and tools/tune.js.
   Red is A and starts facing +x, blue is B. l and r are the fighter's own left and right. */
module.exports = Rig => {
  const V = Rig.V, DEG = 180 / Math.PI, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), HZ = 60;
  const PART = { // two joints and a radius
    trunk: ['hip', 'neck', .115], head: ['head', 'head', .1], jaw: ['face', 'chin', .015], neck: ['neck', 'head', .06], pelvis: ['lhip', 'rhip', .122], shoulders: ['ls', 'rs', .08],
    ...Object.fromEntries(['l', 'r'].flatMap(s => [[s + 'upper', [s + 's', s + 'e', .05]], [s + 'fore', [s + 'e', s + 'w', .042]], [s + 'fist', [s + 'w', s + 'fist', .05]], [s + 'thigh', [s + 'hip', s + 'k', .09]], [s + 'shin', [s + 'k', s + 'a', .055]], [s + 'foot', [s + 'a', s + 'ball', .035]], [s + 'knee', [s + 'k', s + 'k', .055]]])) };
  const seg = (J, p) => [J[PART[p][0]], J[PART[p][1]], PART[p][2]];
  // nearest points of two body parts: gap between the skins, places along each (0 to 1), direction from the second to the first
  function meet(X, p, Y, q) {
    const [a, b, r] = seg(X, p), [c, d, R] = seg(Y, q), u = V.sub(b, a), v = V.sub(d, c), w = V.sub(a, c), A = V.dot(u, u), E = V.dot(v, v), f = V.dot(v, w), g = V.dot(u, w), B = V.dot(u, v), k = A * E - B * B; let s = 0, t = 0;
    if (A < 1e-9) t = E < 1e-9 ? 0 : clamp(f / E, 0, 1); else if (E < 1e-9) s = clamp(-g / A, 0, 1);
    else { s = k > 1e-9 ? clamp((B * f - g * E) / k, 0, 1) : .5; t = (B * s + f) / E; if (t < 0) { t = 0; s = clamp(-g / A, 0, 1); } else if (t > 1) { t = 1; s = clamp((B - g) / A, 0, 1); } }
    const P = V.mad(a, u, s), Q = V.mad(c, v, t), n = V.sub(P, Q), l = V.len(n); return { gap: l - r - R, s, t, n: V.mul(n, 1 / (l || 1)), P, Q };
  }
  const gap = (X, ps, Y, qs) => Math.min(...[].concat(ps).flatMap(p => [].concat(qs).map(q => meet(X, p, Y, q).gap)));
  // the faces of a body part, in the body's own terms
  function faces(J, part) {
    if (part === 'head' || part === 'neck' || part === 'jaw') { const r = V.cross(J.hf, J.hu); return { front: J.hf, back: V.mul(J.hf, -1), right: r, left: V.mul(r, -1), top: J.hu, below: V.mul(J.hu, -1) }; }
    if (/thigh|shin/.test(part)) { // outside is judged by the leg itself and by the hips it hangs from, so a twisted knee cannot hide a wrong side
      const s = part[0], [a, b] = seg(J, part), d = V.norm(V.sub(b, a)), g = s === 'l' ? -1 : 1, front = V.ortho(J[s + 'kp'], d), own = V.mul(V.cross(front, V.mul(d, -1)), g), out = V.norm(V.add(own, V.ortho(V.mul(J.pr, g), d)));
      return { front, back: V.mul(front, -1), out, in: V.mul(out, -1) };
    }
    return { front: J.cf, back: V.mul(J.cf, -1), right: J.cr, left: V.mul(J.cr, -1), top: J.up, below: V.mul(J.up, -1) };
  }
  // does a chain of joints pass through a closed loop of points? The loop is filled with triangles from its middle.
  function through(loop, chain) {
    const c = V.mul(loop.reduce(V.add), 1 / loop.length); let n = 0;
    for (let i = 0; i < loop.length; i++) { const a = V.sub(loop[i], c), b = V.sub(loop[(i + 1) % loop.length], c), N = V.cross(a, b);
      for (let j = 1; j < chain.length; j++) { const p = V.sub(chain[j - 1], c), q = V.sub(chain[j], c), x = V.dot(p, N), y = V.dot(q, N); if (x * y >= 0) continue; const h = V.lerp(p, q, x / (x - y)), l = V.dot(N, N), u = V.dot(V.cross(h, b), N) / l, v = V.dot(V.cross(a, h), N) / l; if (u >= 0 && v >= 0 && u + v <= 1) n += Math.sign(y - x); } }
    if (n) return Math.abs(n); let far = 9; for (let j = 1; j < chain.length; j++) { const a = chain[j - 1], d = V.sub(chain[j], a), t = clamp(V.dot(V.sub(c, a), d) / (V.dot(d, d) || 1), 0, 1); far = Math.min(far, V.len(V.sub(c, V.mad(a, d, t)))); }
    return -far; // not through: how far it is from the middle, so tools/tune.js can feel its way in
  }
  const pts = (J, names) => names.split(' ').map(n => J[n]), arms = J => pts(J, 'ls le lw rw re rs'), legs = J => pts(J, 'lhip lk la ra rk rhip');
  const throat = J => [V.mad(J.neck, J.up, -.12), J.neck, V.mad(J.head, J.hu, .15)];
  const trunk = J => [V.mad(J.hip, J.up, -.1), J.neck, V.mad(J.head, J.hu, .12)], armOf = (J, s) => pts(J, `${s}s ${s}e ${s}w ${s}fist`), legOf = (J, s) => pts(J, `${s}hip ${s}k ${s}a ${s}ball`);
  const bend = (J, s, a, m, e) => Math.acos(clamp(V.dot(V.norm(V.sub(J[s + a], J[s + m])), V.norm(V.sub(J[s + e], J[s + m]))), -1, 1)) * DEG; // 180 is straight
  const elbow = (J, s) => bend(J, s, 's', 'e', 'w'), knee = (J, s) => bend(J, s, 'hip', 'k', 'a'), off = (p, q, dir) => V.dot(V.sub(p, q), dir), dist = (p, q) => V.len(V.sub(p, q)), hands = J => dist(J.lw, J.rw);
  // is limb X between the two thighs of Y? the smaller of the two sides, in metres
  const between = (X, part, Y) => Math.min(...['l', 'r'].map(s => { const m = meet(X, part, Y, s + 'thigh'); return off(m.P, m.Q, V.mul(Y.pr, s === 'l' ? 1 : -1)); }));
  const inner = (X, joint, Y, s) => { const a = Y[s + 'hip'], d = V.sub(Y[s + 'k'], a), q = V.mad(a, d, clamp(V.dot(V.sub(X[joint], a), d) / V.dot(d, d), 0, 1)); return off(X[joint], q, V.ortho(V.mul(Y.pr, s === 'l' ? 1 : -1), V.norm(d))); };
  // how far X's arm lies below Y's upper arm where they meet: positive for an underhook, negative for an overhook
  const under = (X, s, Y, t) => { const m = ['upper', 'fore'].map(p => meet(X, s + p, Y, t + 'upper')).sort((a, b) => a.gap - b.gap)[0]; return -off(m.P, m.Q, Y.up); };

  const body = J => J.neck[1] * .7 + J.hip[1] * .3; // height of the chest
  const LOW = .02, NO = 999, C = (name, at, fn, lo, hi = NO) => ({ name, at: [].concat(at), fn, lo, hi });
  /* ---------- positions, said once and used wherever a move ends in one ---------- */
  const is = {
    stance: (at, w = 'AB') => [...w].flatMap(q => { const J = (A, B) => q === 'A' ? A : B; return [
      C(q + ' feet apart, one ahead', at, (A, B) => { const X = J(A, B); return Math.abs(off(X.la, X.ra, V.norm([X.cf[0], 0, X.cf[2]]))); }, .15), C(q + ' feet not on one line', at, (A, B) => Math.abs(J(A, B).la[2] - J(A, B).ra[2]), .12),
      C(q + ' hands guard the head', at, (A, B) => Math.min(J(A, B).lw[1], J(A, B).rw[1]) - J(A, B).neck[1], -.2)]; }),
    clinch: at => [C('hands reach behind the head', at, (A, B) => Math.min(...['lfist', 'rfist'].map(h => off(A[h], B.head, V.norm([B.hip[0] - A.hip[0], 0, B.hip[2] - A.hip[2]])))), -.03), C('hands on the head', at, (A, B) => Math.max(gap(A, 'lfist', B, ['head', 'neck']), gap(A, 'rfist', B, ['head', 'neck'])), -.1, .06), C('elbows in tight', at, A => dist(A.le, A.re), 0, .42)],
    overunder: at => [C('red right arm is under', at, (A, B) => under(A, 'r', B, 'l'), LOW), C('blue right arm is under', at, (A, B) => under(B, 'r', A, 'l'), LOW), C('underhook hands on the back', at, (A, B) => Math.min(off(A.rfist, B.neck, V.mul(B.cf, -1)), off(B.rfist, A.neck, V.mul(A.cf, -1))), 0), C('chest to chest', at, (A, B) => gap(A, 'trunk', B, 'trunk'), -.1, .15)],
    headlock: at => [C('chest over the back of the head', at, (A, B) => body(A) - B.head[1], .02), C('chest on them', at, (A, B) => gap(A, ['trunk', 'shoulders'], B, ['head', 'neck', 'shoulders']), -.12, .06), C('arm under the chin', at, (A, B) => { const m = meet(A, 'rfore', B, 'neck'); return V.dot(m.n, B.hf); }, .1), C('hips away', at, (A, B) => Math.hypot(A.hip[0] - B.head[0], A.hip[2] - B.head[2]), .25)],
    guard: (at, T = 'B') => { const F = (A, B) => T === 'B' ? [A, B] : [B, A]; return [C('legs closed round the waist', at, (A, B) => { const [X, Y] = F(A, B); return through(legs(X), trunk(Y)); }, 1), C('feet behind their back', at, (A, B) => { const [X, Y] = F(A, B); return Math.min(off(X.la, Y.hip, V.mul(Y.pf, -1)), off(X.ra, Y.hip, V.mul(Y.pf, -1))); }, 0), C('ankles together', at, (A, B) => { const [X] = F(A, B); return dist(X.la, X.ra); }, 0, .22)]; },
    between: (at, T = 'B') => [C('landed between their legs', at, (A, B) => T === 'B' ? between(A, 'trunk', B) : between(B, 'trunk', A), .02), C('their back is on the mat', at, (A, B) => (T === 'B' ? B : A).cf[1], .6)],
    side: at => [C('chest over chest', at, (A, B) => body(A) - body(B), .08), C('chest on chest', at, (A, B) => gap(A, ['trunk', 'shoulders'], B, ['trunk', 'shoulders']), -.12, .05), C('bodies cross', at, (A, B) => Math.abs(V.dot(A.up, B.up)), 0, .6), C('hips beside them', at, (A, B) => Math.abs(off(A.hip, B.hip, B.pr)), .25), C('past the legs', at, (A, B) => Math.max(...['l', 'r'].map(s => between(A, s + 'shin', B))), -9, .02), C('their back is on the mat', at, (A, B) => B.cf[1], .6)],
    mount: (at, top = 'A') => ((() => [C('astride the body', at, (A, B) => between(B, 'trunk', A), .05), C('sits on top', at, (A, B) => A.hip[1] - B.hip[1], .15), C('sits on them', at, (A, B) => gap(A, ['pelvis', 'lthigh', 'rthigh'], B, ['trunk', 'pelvis']), -.12, .05), C('faces their head', at, (A, B) => V.dot(A.pf, B.up), .3), C('knees on the mat', at, A => Math.max(A.lk[1], A.rk[1]), 0, .22), C('their back is on the mat', at, (A, B) => B.cf[1], .6)])()).map(c => top === 'A' ? c : { ...c, fn: (A, B) => c.fn(B, A) }),
    behind: at => [C('chest behind their back', at, (A, B) => off(A.neck, B.neck, V.mul(B.cf, -1)), .1), C('left hook inside the thigh', at, (A, B) => inner(A, 'la', B, 'l'), 0), C('right hook inside the thigh', at, (A, B) => inner(A, 'ra', B, 'r'), 0)],
    choke: (at, s) => [C('neck is inside the arms', at, (A, B) => Math.max(through(arms(A), throat(B)), through([A[s + 's'], A[s + 'e'], A[s + 'w'], A.chest], throat(B))), 1), C('forearm crosses the front of the neck', at, (A, B) => V.dot(meet(A, s + 'fore', B, 'neck').n, B.hf), .1), C('forearm is on the neck', at, (A, B) => gap(A, [s + 'fore', s + 'upper'], B, 'neck'), -.09, .03)]
  };
  /* A shot, against what was measured on 20 wrestlers in Yamashita et al. 2020, doi 10.3389/fspor.2020.00058. Nobody is holding you yet, so you can fall no faster than gravity
     (the floor would have to pull), and the back leg pushed up with 1.27 times body weight, give or take .24; both feet together get a little more. Their weight met the legs .55 m up, give or take .05, and .48 for the less skilled. */
  const mass = J => { let c = V.add(V.mul(V.lerp(J.hip, J.neck, .45), .435), V.mul(J.head, .069)); for (const s of ['l', 'r']) for (const [a, b, k, u] of [['s', 'w', .049, .55], ['hip', 'k', .142, .41], ['k', 'a', .057, .6]]) c = V.mad(c, V.lerp(J[s + a], J[s + b], u), k); return c; };
  const shot = (who, from, to) => { const see = (m, t) => mass((m.film ? Rig.state : Rig.posed)(m, t)[who]), push = m => { const g = 50, L = []; for (let t = m.marks[from].a; t <= m.marks[to].b; t += 1000 / HZ) L.push(1 + (see(m, t - g)[1] - 2 * see(m, t)[1] + see(m, t + g)[1]) / (g * g * 1e-6) / 9.81); return L; };
    return [C('falls no faster than gravity', to, (A, B, m) => Math.min(...push(m)), .05), C('legs catch the drop', to, (A, B, m) => Math.max(...push(m)), 1, 1.9), C('weight arrives at the height of their legs', to, (A, B, m) => see(m, m.marks[to].b)[1], .48, .65)]; };
  /* ---------- blows: [move, keyframe, striker, weapon parts, target part, face it lands on, extra] ----------
     s: where along the weapon; t: where along the target; sole: hits with the bottom of the foot; shin: hits with the front of the shin */
  const BLOWS = [
    ['jab', 1, 'A', 'lfist', 'head jaw', 'front'], ['cross', 1, 'A', 'rfist', 'head jaw', 'front'], ['hook', 2, 'A', 'lfist', 'head jaw', 'right'], ['uppercut', 2, 'A', 'rfist', 'head jaw', 'below'], ['overhand', 3, 'A', 'rfist', 'head jaw', 'left'],
    ['bodyhook', 2, 'A', 'lfist', 'trunk', 'right', { t: [.2, .7] }], ['slip', 2, 'A', 'rfist', 'head jaw', 'front'], ['check', 3, 'A', 'rfist', 'head jaw', 'front'], ['backfist', 3, 'A', 'rfist', 'head jaw', 'right'], ['elbow', 2, 'A', 'rfore', 'head jaw', 'front', { s: [0, .4] }],
    ['lowkick', 2, 'A', 'rshin', 'lthigh', 'out', { s: [.45, 1], t: [.45, .97], shin: true }], ['highkick', 2, 'A', 'rshin rfoot', 'head neck', 'left', { shin: true }], ['check', 1, 'B', 'rshin', 'lshin', 'out front', { s: [.4, 1], t: [0, .65], shin: true }],
    ['teep', 2, 'A', 'rfoot', 'trunk', 'front', { t: [.1, .75], sole: true }], ['sidekick', 2, 'A', 'lfoot', 'trunk', 'front', { t: [.1, .75], sole: true }], ['backkick', 3, 'A', 'rfoot', 'trunk', 'front', { t: [.1, .8], sole: true }], ['knee', 2, 'A', 'rknee', 'trunk', 'front', { t: [.05, .75] }],
    ['gnp', 2, 'A', 'rfist', 'head jaw', 'front'], ['gnp', 4, 'A', 'lfist', 'head jaw', 'front'], ['standup', 1, 'A', 'rfoot', 'lthigh lshin', 'front', { sole: true, push: true }]];
  const facing = (J, part, face, n) => { const f = faces(J, part), k = face.split(' '); return k.length > 1 ? Math.hypot(...k.map(x => Math.max(0, V.dot(f[x], n)))) : V.dot(f[k[0]], n); };
  function blows(m, at) {
    const out = [];
    for (const [id, key, who, weapon, target, face, o = {}] of BLOWS) if (id === m.id && m.keys[key]) {
      const T = m.marks[key].b, get = t => { const S = at(t); return who === 'A' ? [S.A, S.B] : [S.B, S.A]; }, best = (X, Y) => weapon.split(' ').flatMap(p => target.split(' ').map(q => { const c = { ...meet(X, p, Y, q), p, q }; if (/head|jaw/.test(q)) c.n = V.norm(V.sub(c.P, Y.head)); return c; })).sort((a, b) => a.gap - b.gap)[0];
      const [X, Y] = get(T), c = best(X, Y), say = (name, v, lo, hi = NO) => out.push({ name: `${weapon.split(' ')[0]} to ${target.split(' ')[0]}: ${name}`, key, t: T, v, lo, hi });
      say('touches', c.gap, -.06, .03); say('lands on the ' + face.replace(' ', ' or '), facing(Y, c.q, face, c.n), .55);
      if (o.s) say('right part of the weapon', c.s, ...o.s); if (o.t) say('right height on the target', c.t, ...o.t);
      if (/fist/.test(weapon) && X.neck[1] > 1) { const q = weapon[0] === 'l' ? 'r' : 'l'; say('other hand guards the head', Math.max(dist(X[q + 'w'], X.chin) - .3, X[q + 'w'][1] - X.head[1] - .1, 0), 0, .05); }
      if (o.sole) say('sole of the foot leads', V.dot(X[c.p[0] + 'sole'], c.n), .5);
      if (o.shin) { const s = weapon[0], sd = V.norm(V.sub(X[s + 'a'], X[s + 'k'])); say('front of the shin leads', -V.dot(V.ortho(X[s + 'kp'], sd), c.n), .15); }
      // how it arrives: the point that touches, over the last 50 ms (the target already gives a little by then)
      const dt = 50, [X0] = get(T - dt), [p0, p1] = seg(X0, c.p), v = V.mul(V.sub(c.P, V.lerp(p0, p1, c.s)), 1000 / dt), sp = V.len(v);
      say('moves into the target', -V.dot(v, c.n) / (sp || 1), .35); say('speed', sp, o.push ? 1 : 2.5);
      // and the way there: once it is close it stays on that side, so it has not come through the target
      let side = 1; for (let t = T - 200; t < T; t += 1000 / HZ) { const [Xt, Yt] = get(t), q = best(Xt, Yt); if (q.gap < .12) side = Math.min(side, facing(Yt, q.q, face, q.n)); } say('comes from that side', side, .1);
    }
    return out;
  }

  // a move that ends back in stance ends upright, square and with the hips where they started
  const upright = at => ['A'].flatMap(q => { const J = (A, B) => q === 'A' ? A : B; return [C(q + ' ends upright', at, (A, B) => Math.acos(clamp(J(A, B).up[1], -1, 1)) * DEG, 0, 14), C(q + ' ends with the chest over the hips', at, (A, B) => Math.acos(clamp(V.dot(J(A, B).pf, J(A, B).cf), -1, 1)) * DEG, 0, 27), C(q + ' ends with the hips level with a stance', at, (A, B) => J(A, B).hip[1], .8, .93)]; });
  const LIST = {
    stance: () => is.stance([0, 1, 3]),
    clinch: () => [...is.clinch([1, 2]), C('posture broken', 2, (A, B) => A.neck[1] - B.neck[1], .12)],
    overunder: () => is.overunder([0, 2]),
    headlock: () => is.headlock([0, 1]),
    guard: () => is.guard([0, 1]),
    half: () => [C('one leg is trapped', [0, 1], (A, B) => Math.min(...['l', 'r'].map(s => { const m = ['thigh', 'shin'].flatMap(p => ['thigh', 'shin'].map(q => meet(A, 'r' + p, B, s + q))).sort((a, b) => a.gap - b.gap)[0]; return off(m.P, m.Q, V.mul(B.pr, s === 'l' ? 1 : -1)); })), .02), C('the other leg is free', [0, 1], (A, B) => between(A, 'lthigh', B), -9, .02), C('chest over chest', [0, 1], (A, B) => body(A) - body(B), .08)],
    side: () => is.side(0), mount: () => is.mount([0, 1]),
    back: () => [...is.behind([0, 1]), C('one arm over the shoulder', [0, 1], (A, B) => A.re[1] - B.rs[1], -.06), C('one arm under the armpit', [0, 1], (A, B) => under(A, 'l', B, 'l'), LOW), C('hands meet on the chest', [0, 1], A => dist(A.lfist, A.rfist), 0, .2)],
    turtle: () => [C('blue faces the mat', 0, (A, B) => -B.cf[1], .7), C('red is on the back', 0, (A, B) => body(A) - body(B), .1), C('chest on the back', 0, (A, B) => gap(A, ['trunk', 'shoulders'], B, ['trunk', 'shoulders', 'pelvis']), -.12, .06), C('left hook inside', 1, (A, B) => inner(A, 'la', B, 'l'), 0), C('right hook inside', 1, (A, B) => inner(A, 'ra', B, 'r'), 0)],
    double: () => [C('hands behind both knees', 2, (A, B) => Math.min(off(A.lfist, B.rk, V.mul(B.pf, -1)), off(A.rfist, B.lk, V.mul(B.pf, -1))), 0), C('hands on the legs', 2, (A, B) => Math.max(gap(A, ['lfist', 'lfore'], B, ['rthigh', 'rshin']), gap(A, ['rfist', 'rfore'], B, ['lthigh', 'lshin'])), -.1, .06), C('shoulder on the hips', 2, (A, B) => gap(A, ['shoulders', 'neck', 'head'], B, ['trunk', 'pelvis', 'lthigh', 'rthigh']), -.1, .06), C('eyes up', 2, A => A.hf[1], -.45), C('feet leave the floor', 3, (A, B) => Math.min(B.la[1], B.ra[1]), .16), ...shot('A', 1, 2), ...is.between(4)],
    single: () => [C('arms closed round the lead leg', [1, 2], (A, B) => through(arms(A), legOf(B, 'l')), 1), C('other leg is outside the arms', [1, 2], (A, B) => through(arms(A), legOf(B, 'r')), -NO, 0), C('head on the inside', 1, (A, B) => off(A.head, B.lhip, B.pr), 0), C('leg held high', 2, (A, B) => B.la[1], .35), ...shot('A', 1, 1), ...is.side(5)],
    sprawl: () => [...shot('B', 1, 1), C('hips low', 2, A => A.hip[1], 0, .5), C('legs shot back', 2, A => Math.min(...['la', 'ra'].map(f => Math.hypot(A[f][0] - A.hip[0], A[f][2] - A.hip[2]))), .45), C('weight on the back', 2, (A, B) => A.neck[1] - B.neck[1], .05), C('chest on the back', 2, (A, B) => gap(A, ['trunk', 'shoulders'], B, ['shoulders', 'trunk', 'neck', 'head']), -.12, .05), ...is.headlock(3)],
    snapdown: () => [...is.clinch(0), ...is.headlock(3)],
    bodylock: () => [C('arms closed round the waist', [1, 2], (A, B) => through(arms(A), trunk(B)), 1), C('hands meet', [1, 2], A => dist(A.lfist, A.rfist), 0, .2), C('hands behind the back', [1, 2], (A, B) => off(V.lerp(A.lw, A.rw, .5), B.hip, V.mul(B.pf, -1)), .05), C('hips lower than theirs', 1, (A, B) => B.hip[1] - A.hip[1], 0), C('foot behind their foot', 2, (A, B) => off(A.lball, B.ra, V.norm([-B.pf[0], 0, -B.pf[2]])), 0), ...is.mount(4)],
    osoto: () => [C('steps outside their leg', 1, (A, B) => off(A.la, B.ra, B.pr), 0), C('reaps from behind the leg', 2, (A, B) => { const m = ['rthigh', 'rshin'].flatMap(p => ['rthigh', 'rshin'].map(q => ({ ...meet(A, p, B, q), q }))).sort((a, b) => a.gap - b.gap)[0]; return V.dot(m.n, faces(B, m.q).back); }, .2), C('leg touches leg', 2, (A, B) => gap(A, ['rthigh', 'rshin'], B, ['rthigh', 'rshin']), -.09, .05), C('stays outside', 2, (A, B) => off(A.hip, B.hip, B.pr), 0), C('they fall backward', 2, (A, B) => off(B.neck, B.hip, V.norm([-B.pf[0], 0, -B.pf[2]])), .1), ...is.side(4)],
    hipthrow: () => [C('back turned to them', 1, (A, B) => V.dot(A.pf, B.pf), .4), C('hips lower than theirs', 1, (A, B) => B.hip[1] - A.hip[1], .05), C('seat against them', 1, (A, B) => gap(A, ['pelvis', 'trunk'], B, ['pelvis', 'trunk', 'lthigh', 'rthigh']), -.12, .06), C('arm round the waist', [1, 2], (A, B) => off(A.rw, B.hip, V.mul(B.pf, -1)), .05), C('feet off the floor', [2, 3], (A, B) => Math.min(B.la[1], B.ra[1]), .3), C('carried on the hips', 2, (A, B) => gap(A, ['pelvis', 'trunk'], B, ['pelvis', 'trunk', 'lthigh', 'rthigh']), -.12, .06), ...is.side(5)],
    ouchi: () => [C('hooks from the inside', 2, (A, B) => { const m = ['thigh', 'shin'].flatMap(p => ['thigh', 'shin'].map(q => meet(A, 'r' + p, B, 'l' + q))).sort((a, b) => a.gap - b.gap)[0]; return off(m.P, m.Q, B.pr); }, .02), C('heel behind their leg', 2, (A, B) => { const m = meet(A, 'rfoot', B, 'lshin'); return off(m.P, m.Q, V.mul(B.pf, -1)); }, 0), C('leg touches leg', 2, (A, B) => gap(A, ['rshin', 'rfoot', 'rthigh'], B, ['lshin', 'lthigh']), -.08, .05), C('they fall backward', 3, (A, B) => off(B.neck, B.hip, V.norm([-B.pf[0], 0, -B.pf[2]])), .1), ...is.between(4)],
    kneeslice: () => [C('starts between the legs', 0, (A, B) => between(A, 'trunk', B), .02), C('shin cuts over the thigh', 1, (A, B) => meet(A, 'rshin', B, 'rthigh').n[1], .2), C('shin on the thigh', 1, (A, B) => gap(A, 'rshin', B, 'rthigh'), -.09, .05), ...is.side(3)],
    rnc: () => [...is.behind([0, 1, 3, 4]), ...is.choke([1, 3, 4], 'r'), C('elbow under the chin', [3, 4], (A, B) => off(A.re, B.neck, B.hf), .05), C('hand on own biceps', [3, 4], A => gap(A, ['rfist', 'rfore'], A, ['lupper', 'lfore']), -.12, .05), C('second hand behind the head', [3, 4], (A, B) => off(A.lfist, B.head, V.mul(B.hf, -1)), .02)],
    armbar: () => [C('arm is between the thighs', [2, 3], (A, B) => between(B, 'rfore', A), .01), C('hips at the shoulder', [2, 3], (A, B) => dist(A.hip, B.rs), 0, .4), C('legs lie across them', [2, 3], (A, B) => Math.min(off(A.la, B.neck, V.mul(B.cr, -1)), off(A.ra, B.neck, V.mul(B.cr, -1))), 0), C('one leg over the face, one over the chest', [2, 3], (A, B) => Math.max(gap(A, ['lshin', 'lfoot', 'lthigh'], B, ['head', 'neck']), gap(A, ['rshin', 'rthigh'], B, ['trunk', 'shoulders'])), -.12, .1), C('hands hold the wrist', [2, 3], (A, B) => Math.max(gap(A, ['lfist', 'lfore'], B, ['rfist', 'rfore']), gap(A, ['rfist', 'rfore'], B, ['rfist', 'rfore'])), -.12, .06), C('elbow is straight', 3, (A, B) => elbow(B, 'r'), 160), C('hips push the back of the elbow', 3, (A, B) => V.dot(V.norm(V.sub(A.hip, B.re)), B.rep), .1), C('thumb points up', 3, (A, B) => -B.rep[1], 0)],
    triangle: () => { const loop = A => [A.rhip, A.rk, A.ra, A.lk, A.lhip]; return [C('neck is inside the legs', [2, 3], (A, B) => through(loop(A), trunk(B)), 1), C('one arm in', [2, 3], (A, B) => through(loop(A), [B.head, B.neck, ...armOf(B, 'r')]), -NO, 0), C('one arm out', [2, 3], (A, B) => through(loop(A), [B.head, B.neck, ...armOf(B, 'l')]), 1), C('calf across the back of the neck', [2, 3], (A, B) => { const m = meet(A, 'rshin', B, 'neck'); return V.dot(m.n, V.mul(B.hf, -1)); }, .1), C('calf on the neck', [2, 3], (A, B) => gap(A, 'rshin', B, ['neck', 'shoulders']), -.12, .06), C('knee closes over the ankle', [2, 3], A => dist(A.lk, A.ra), 0, .18), C('locking knee is bent', [2, 3], A => knee(A, 'l'), 20, 110)]; },
    guillotine: () => [...is.choke([1, 3, 4], 'r'), C('hands locked', [1, 3, 4], A => dist(A.lfist, A.rfist), 0, .2), ...is.guard([3, 4]), C('chest over the head', [1, 3, 4], (A, B) => gap(A, ['trunk', 'shoulders', 'rupper'], B, ['head', 'neck']), -.12, .06)],
    kimura: () => [C('left hand holds their wrist', [1, 2, 3], (A, B) => gap(A, ['lfist'], B, ['rfist', 'rfore']), -.12, .06), C('right hand holds own wrist', [1, 2, 3], A => gap(A, 'rfist', A, ['lfist', 'lfore']), -.12, .05), C('their arm is inside the figure four', [1, 2, 3], (A, B) => through(arms(A), [B.neck, B.rs, B.re, V.lerp(B.re, B.rw, .6)]), 1), C('elbow stays bent', [2, 3], (A, B) => elbow(B, 'r'), 60, 125), C('hand goes behind their back', 3, (A, B) => off(B.rw, B.rs, V.mul(B.cf, -1)), 0)],
    armtriangle: () => [C('neck is inside the arms', [1, 3, 4], (A, B) => through(arms(A), throat(B)), 1), C('their arm is inside too', [1, 3, 4], (A, B) => through(arms(A), armOf(B, 'l')), 1), C('hands locked', [1, 3, 4], A => dist(A.lfist, A.rfist), 0, .2), C('arm crosses their face', [1, 3, 4], (A, B) => off(B.lw, B.ls, B.cr), .05), C('head pins the arm', [1, 3, 4], (A, B) => gap(A, 'head', B, ['lupper', 'lfore']), -.1, .08), C('head outside the arm', [3, 4], (A, B) => { const m = meet(A, 'head', B, 'lupper'); return off(m.P, m.Q, V.mul(B.cr, -1)); }, 0), C('on the arm side', [3, 4], (A, B) => off(A.hip, B.hip, V.mul(B.pr, -1)), .25), C('hips flat', 4, A => A.hip[1], 0, .27)],
    hipbump: () => [...is.guard(0), C('hand posts behind', 1, A => A.lw[1], 0, .15), C('reaches over the shoulder', [1, 2], (A, B) => { const m = ['rfore', 'rupper', 'rfist'].flatMap(p => ['rupper', 'shoulders'].map(q => meet(A, p, B, q))).sort((a, b) => a.gap - b.gap)[0]; return m.n[1]; }, .1), C('arm on that shoulder', [1, 2], (A, B) => gap(A, ['rfore', 'rfist', 'rupper'], B, ['rupper', 'shoulders']), -.12, .08), C('hips lift', 2, A => A.hip[1], .35), ...is.mount(3)],
    upa: () => [C('holds the arm on the left', [1, 2], (A, B) => Math.min(gap(A, 'lfist', B, ['rfist', 'rfore', 'rupper']), gap(A, 'rfist', B, ['rfist', 'rfore', 'rupper'])), -.12, .06), C('foot traps the same side', 1, (A, B) => off(A.la, B.ra, B.pr), 0), C('bridge is high', 2, A => A.hip[1], .33), C('rolls to the trapped side', 3, A => A.pf[2], .3), ...is.guard(4, 'A')],
    elbowescape: () => [...is.mount(0, 'B'), C('on the side', 1, A => Math.abs(A.pf[1]), 0, .75), C('hips slide out', 2, (A, B) => Math.abs(off(A.hip, B.hip, A.pr)) + Math.abs(A.hip[2] - B.hip[2]), .1), ...is.guard(4)],
    anklelock: () => [C('leg is inside the arms', [1, 2], (A, B) => through([A.rs, A.re, A.rw, A.chest], [B.lk, B.la, V.mad(B.la, V.norm(V.sub(B.la, B.lk)), .1)]), 1), C('foot under the armpit', [1, 2], (A, B) => gap(B, ['lfoot', 'lshin'], A, ['rupper', 'trunk', 'shoulders']), -.12, .05), C('forearm on the Achilles', [1, 2], (A, B) => { const m = ['lfore', 'rfore', 'lfist', 'rfist'].map(p => meet(A, p, B, 'lshin')).sort((a, b) => a.gap - b.gap)[0]; return m.t; }, .6), C('forearm behind the ankle', [1, 2], (A, B) => Math.max(...['lfore', 'lfist', 'rfore', 'rfist'].map(p => { const m = meet(A, p, B, 'lshin'); return m.gap < .05 ? V.dot(m.n, faces(B, 'lshin').back) : -1; })), .3), C('knees pinch the leg', [1, 2], (A, B) => Math.max(between(B, 'lthigh', A), between(B, 'lshin', A)), .01)],
    kneebar: () => [C('leg is between the thighs', [1, 2, 3], (A, B) => Math.max(between(B, 'lthigh', A), between(B, 'lshin', A)), .01), C('hips at the knee', [2, 3], (A, B) => dist(A.hip, B.lk), 0, .28), C('hips on the front of the knee', [2, 3], (A, B) => V.dot(V.norm(V.sub(A.hip, B.lk)), B.lkp), .1), C('hugs the foot', [2, 3], (A, B) => Math.max(...['l', 'r'].map(s => gap(A, [s + 'fist', s + 'fore'], B, ['lshin', 'lfoot']))), -.12, .05), C('foot by the head', [2, 3], (A, B) => gap(B, ['lfoot', 'lshin'], A, ['head', 'neck', 'shoulders']), -.12, .12), C('knee is straight', 3, (A, B) => knee(B, 'l'), 160)],
    gnp: () => is.mount([0, 1, 2, 4]),
    standup: () => [C('hand posts behind', [0, 1], A => off(A.rw, A.hip, V.mul(A.pf, -1)), .05), C('hand is on the mat', [0, 1, 2], A => A.rw[1], 0, .14), C('opposite foot planted', [0, 1, 2], A => A.la[1], 0, .14), C('other hand guards', [0, 1, 2], A => A.lw[1] - A.neck[1], -.15), ...is.stance(3)],
    wallwalk: () => [C('back on the fence', [0, 1, 2], (A, B, m) => Math.min(A.back[0], A.small[0], A.neck[0] - .1) - m.fence, -.06, .16), C('right arm is under', [1, 2], (A, B) => under(A, 'r', B, 'l'), LOW), ...is.overunder(3)],
    lowkick: () => [C('standing foot turned out', 2, A => Math.atan2(-A.lt[2], A.lt[0]) * DEG, 40, 140), C('hips turn over', 2, A => -A.pf[2], .6)], highkick: () => [C('standing heel turned to them', 2, A => Math.atan2(-A.lt[2], A.lt[0]) * DEG, 80, 200), C('hips turn over', 2, A => -A.pf[2], .6)],
    check: () => [C('knee turned out', 1, A => off(A.lk, A.lhip, V.mul(A.pr, -1)), .05), C('shin lifted', 1, A => A.la[1], .3)],
    backkick: () => [C('back turned first', 2, A => -A.pf[0], .7)], slip: () => [C('head is outside the jab', 1, (A, B) => meet(B, 'lfist', A, 'head').gap, 0, .2), C('slips outside their arm', 1, (A, B) => A.head[2] - B.lw[2], .02)]
  };
  // the parts that must never pass through one another
  const SOLID = ['trunk', 'neck', 'lupper', 'lfore', 'rupper', 'rfore', 'lthigh', 'lshin', 'rthigh', 'rshin'];
  function crossings(at, times) { // between two frames the line between two limbs turns right round: they have changed sides without going round
    const out = [], last = {}; for (const t of times) { const { A, B } = at(t); const pair = (X, p, Y, q, k) => { const m = meet(X, p, Y, q), o = last[k]; last[k] = m; if (o && V.dot(m.n, o.n) < -.2 && [m.s, m.t, o.s, o.t].every(x => x > .04 && x < .96)) out.push({ k, t }); };
      for (const p of SOLID) for (const q of SOLID) pair(A, p, B, q, `red ${p} through blue ${q}`); for (const [J, n] of [[A, 'red'], [B, 'blue']]) for (const [p, q] of [['lthigh', 'rthigh'], ['lshin', 'rshin'], ['lthigh', 'rshin'], ['lshin', 'rthigh'], ['lfore', 'rfore'], ['lfore', 'rupper'], ['lupper', 'rfore']]) pair(J, p, J, q, `${n} ${p} through own ${q}`); }
    return out;
  }
  // every claim about one move: { name, key, t, v, lo, hi, miss }. miss is how far outside the range it is, 0 when right
  function technique(m, raw, only) { // raw: judge the poses as written, before contact is worked out. Much faster, for a first search. 1: the poses, 2: the way between them too. only: just this keyframe
    if (!raw) Rig.prepare(m); const seen = new Map(), at = t => { t = clamp(t, 0, m.total); if (!seen.has(t)) seen.set(t, (raw ? Rig.posed : Rig.state)(m, t)); return seen.get(t); }, out = only === undefined ? blows(m, at) : [];
    for (const c of [...(LIST[m.id] ? LIST[m.id]() : []), ...(m.to === 'stance' ? upright(m.keys.length - 1) : [])]) for (const i of c.at) { if (only !== undefined && i !== only || !m.keys[i]) continue; const k = m.keys[i], q = m.marks[i], end = m.tap && i === m.keys.length - 1 ? Math.min(q.c, q.b + Rig.TAP.free) : q.c, ts = k.hit && m.p !== 'submission' || raw || end - q.b < 150 ? [q.b] : [q.b + 30, end - 30];
      let worst = null; for (const t of ts) { const S = at(t), v = c.fn(S.A, S.B, m), miss = Math.max(0, c.lo - v, v - c.hi); if (!worst || miss > worst.miss) worst = { name: c.name, key: i, t, v, lo: c.lo, hi: c.hi, miss }; } out.push(worst); }
    const times = raw ? m.marks.flatMap(q => Array.from({ length: Math.ceil((q.b - q.a) / 34) }, (_, i) => q.a + i * 34)) : Array.from({ length: Math.floor(m.total * HZ / 1000) + 1 }, (_, i) => i * 1000 / HZ);
    if (raw !== 1) for (const { k, t } of crossings(at, times)) out.push({ name: k, key: m.marks.findIndex(q => t <= q.c), t, v: 1, lo: 0, hi: 0, miss: 1 });
    return out.map(c => ({ ...c, miss: Math.max(0, c.lo - c.v, c.v - c.hi) }));
  }
  return Object.assign(technique, { crossings, shot });
};;
