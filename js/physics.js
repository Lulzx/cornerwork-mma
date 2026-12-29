/* Reads quantities off the moving figures and draws them over the picture. No drawing library, no page: tools/book.js uses it too.
   Two kinds are kept apart everywhere:
     measured   read straight from the joints of the animation: angles, paths, speeds, turning
     model      needs an assumption about real bodies: segment masses, where the floor can hold you, what an arm can block or reach
   "Measured" means measured on this animation. None of it is motion capture of a real fighter. */
const Phys = (() => {
  const V = Rig.V, G = 9.81, MASS = 77, DEG = 180 / Math.PI, HZ = 60, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), UP = [0, 1, 0];

  /* ---------- the body as weights ----------
     Share of body mass, and how far along the segment its centre sits, from de Leva 1996 (men). [from, to, along, share] */
  const both = f => ['l', 'r'].flatMap(f);
  const SEG = [['head', 'head', 0, .0694], ['neck', 'hip', .4486, .4346], ...both(s => [[s + 's', s + 'e', .5772, .0271], [s + 'e', s + 'w', .4574, .0162], [s + 'w', s + 'fist', 1, .0061], [s + 'hip', s + 'k', .4095, .1416], [s + 'k', s + 'a', .4459, .0433], [s + 'a', s + 'ball', .5, .0137]])];
  const com = J => SEG.reduce((c, [a, b, k, m]) => V.mad(c, V.lerp(J[a], J[b], k), m), [0, 0, 0]);

  /* ---------- where the body meets the floor ---------- */
  function contacts(J) {
    const out = [], ring = (p, r) => { for (let i = 0; i < 6; i++) out.push([p[0] + r * Math.cos(i * Math.PI / 3), p[2] + r * Math.sin(i * Math.PI / 3)]); };
    for (const s of ['l', 'r']) {
      const a = J[s + 'a'], b = J[s + 'ball'], t = V.norm([J[s + 't'][0], 0, J[s + 't'][2]]), side = [t[2], 0, -t[0]], put = (p, w) => out.push([p[0] + side[0] * w, p[2] + side[2] * w], [p[0] - side[0] * w, p[2] - side[2] * w]);
      if (b[1] < .125) { put(b, .045); put(V.mad(b, t, .07), .035); if (a[1] < .1) put(V.mad(a, t, -.06), .03); }
      if (J[s + 'k'][1] < .11) ring(J[s + 'k'], .05); if (J[s + 'e'][1] < .09) ring(J[s + 'e'], .04); if (J[s + 'w'][1] < .11) ring(J[s + 'fist'], .05);
      if (J[s + 'hip'][1] < .2) ring(J[s + 'hip'], .08); if (J[s + 's'][1] < .17) ring(J[s + 's'], .06);
    }
    return out;
  }
  function hull(pts) {
    const P = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]); if (P.length < 3) return P;
    const turn = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), half = L => { const h = []; for (const p of L) { while (h.length > 1 && turn(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop(); h.push(p); } h.pop(); return h; };
    return [...half(P), ...half(P.reverse())];
  }
  const base = J => hull(contacts(J));
  // metres from the point to the nearest edge of the base: positive inside, negative outside
  function margin(c, H) {
    if (!H.length) return null; let inside = H.length > 2, near = Infinity;
    H.forEach((a, i) => { const b = H[(i + 1) % H.length], dx = b[0] - a[0], dz = b[1] - a[1], l = dx * dx + dz * dz, k = l ? clamp(((c[0] - a[0]) * dx + (c[2] - a[1]) * dz) / l, 0, 1) : 0; near = Math.min(near, Math.hypot(c[0] - a[0] - dx * k, c[2] - a[1] - dz * k)); if (dx * (c[2] - a[1]) - dz * (c[0] - a[0]) < 0) inside = false; });
    return inside ? near : -near;
  }
  // from the point to the edge of the base, going one way across the floor; 0 if it is already outside
  function runway(c, H, d) {
    if (H.length < 3 || margin(c, H) < 0) return 0; let far = Infinity;
    H.forEach((a, i) => { const b = H[(i + 1) % H.length], n = [b[1] - a[1], a[0] - b[0]], v = n[0] * d[0] + n[1] * d[1], g = n[0] * (a[0] - c[0]) + n[1] * (a[1] - c[2]); if (v > 1e-9) far = Math.min(far, g / v); });
    return far === Infinity ? 0 : far;
  }
  const bend = (a, m, b) => Math.acos(clamp(V.dot(V.norm(V.sub(a, m)), V.norm(V.sub(b, m))), -1, 1)) * DEG; // 180 is a straight limb
  const JOINTS = both(s => [[s + 's', s + 'e', s + 'w'], [s + 'hip', s + 'k', s + 'a']]);

  /* ---------- the finished film: 60 poses a second ---------- */
  const at = (clip, who, j, i) => { const { names, F, n } = clip.film, o = clamp(Math.round(i), 0, n - 1) * F + names.indexOf(j) * 3, X = clip.film[who]; return [X[o], X[o + 1], X[o + 2]]; };
  const velocity = (clip, who, j, t) => { const i = t / 1000 * HZ, f = Math.floor(i), k = i - f, d = q => V.mul(V.sub(at(clip, who, j, q + 1), at(clip, who, j, q - 1)), HZ / 2); return V.lerp(d(f), d(f + 1), k); };
  // turning of the pelvis or the chest, as an axis whose length is radians a second
  function turning(clip, who, part, t) {
    const i = Math.round(t / 1000 * HZ), f = part === 'chest' ? 'cf' : 'pf', r = part === 'chest' ? 'cr' : 'pr'; let w = [0, 0, 0];
    for (const c of [f, r, 'up']) w = V.mad(w, V.cross(at(clip, who, c, i), V.mul(V.sub(at(clip, who, c, i + 1), at(clip, who, c, i - 1)), HZ / 2)), .5);
    return w;
  }
  // which part does the hitting: the one nearest the place that is struck
  function weapon(clip) {
    const i = clip.keys.findIndex(k => k.hit); if (i < 0 || clip.p === 'submission') return null;
    const k = clip.keys[i], t = clip.marks[i].b, foe = k.hit[0] === 'a' ? 'A' : 'B', who = foe === 'A' ? 'B' : 'A', p = at(clip, foe, k.hit.slice(2), t / 1000 * HZ);
    const best = both(s => [['fist', 'fist'], ['e', 'e'], ['k', 'k'], ['a', 'a'], ['calf', 'a'], ['ball', 'a']].map(([j, use]) => [V.len(V.sub(at(clip, who, s + j, t / 1000 * HZ), p)), s + use])).sort((a, b) => a[0] - b[0])[0];
    return { who, foe, j: best[1], t, i };
  }
  const NAMES = { fist: 'fist', e: 'elbow', k: 'knee', a: 'foot' }, SIDE = { l: 'left', r: 'right' }, called = j => `${SIDE[j[0]]} ${NAMES[j.slice(1)]}`;

  /* ---------- what is covered ----------
     A target counts as covered when an arm, or the point of a shoulder, lies in the half metre in front of it. */
  const TARGETS = [['Face', 'face', J => J.hf], ['Left jaw', 'earl', J => V.mul(V.cross(J.hf, J.hu), -1)], ['Right jaw', 'earr', J => V.cross(J.hf, J.hu)], ['Throat', 'throat', J => J.hf], ['Belly', 'belly', J => J.cf], ['Liver', 'liver', J => V.norm(V.add(J.cr, V.mul(J.cf, .6)))], ['Left ribs', null, J => V.norm(V.add(V.mul(J.cr, -1), V.mul(J.cf, .6)))]];
  function gap(a, b, c, d) { // shortest distance between two segments
    const u = V.sub(b, a), v = V.sub(d, c), w = V.sub(a, c), A = V.dot(u, u), E = V.dot(v, v) || 1e-9, f = V.dot(v, w), g = V.dot(u, w), B = V.dot(u, v), k = A * E - B * B;
    let s = k > 1e-9 ? clamp((B * f - g * E) / k, 0, 1) : 0, t = (B * s + f) / E; if (t < 0) { t = 0; s = clamp(-g / A, 0, 1); } else if (t > 1) { t = 1; s = clamp((B - g) / A, 0, 1); }
    return V.len(V.sub(V.mad(a, u, s), V.mad(c, v, t)));
  }
  const cover = J => TARGETS.map(([n, j, dir]) => { const p = j ? J[j] : V.mad(V.mad(V.mad(J.hip, J.up, .2), J.cr, -.16), J.cf, .05), d = dir(J), a = V.mad(p, d, .05), b = V.mad(p, d, .5); return { n, p, open: !both(s => [[s + 's', s + 'e'], [s + 'e', s + 'w'], [s + 'w', s + 'fist'], [s + 's', s + 's']]).some(([x, y]) => gap(a, b, J[x], J[y]) < .14) }; });

  /* ---------- layers ---------- */
  const LAYERS = [
    ['bones', 'Skeleton', 'measured', 'The joints the animation is built on, joined by straight lines.'],
    ['angles', 'Joint angles', 'measured', 'The bend of each elbow and knee. 180° is a straight limb.'],
    ['paths', 'Paths', 'measured', 'Where the striking part, the hips and the head travel through the whole move.'],
    ['speed', 'Velocity', 'measured', 'Arrows point where each part is going. A longer arrow is a faster part. The number is metres a second in this animation; trained fighters are often faster.'],
    ['axis', 'Turning', 'measured', 'The line the hips and the chest are turning about, and how fast.'],
    ['com', 'Centre of mass', 'model', 'The balance point of the whole body, from average masses for each limb (de Leva, 1996). The dashed line drops it to the floor.'],
    ['base', 'Base of support', 'model', 'The area between everything touching the floor. While the balance point is over it you can stand still; once outside, you must step or fall. Leaning on the other person is not counted.'],
    ['cover', 'Open targets', 'model', 'A filled mark has an arm or shoulder in front of it. A ring is open. It does not know how fast the arm could get there.'],
    ['reach', 'Reach', 'model', 'How far each hand and foot could go from where the shoulder and hip are now, without stepping or turning.']];
  const INK = '#1b1512', RED = '#c9210f', BLUE = '#1f4fb8';
  // v: a view just drawn by Rig.draw; on: a set of layer names; who: 'A', 'B' or 'AB'
  function paint(v, on, who = 'A') {
    if (!on.size || !v.project) return; const g = v.cv.getContext('2d'), u = v.cv.width / (v.cv.clientWidth || v.cv.width), P = v.project, film = v.clip.film;
    g.setTransform(1, 0, 0, 1, 0, 0); g.lineCap = g.lineJoin = 'round'; g.globalAlpha = v.alpha ?? 1;
    const line = (pts, color, w, halo = 0, dash = []) => { if (pts.length < 2) return; g.beginPath(); pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...P(p))); g.setLineDash([]); if (halo) { g.strokeStyle = '#fff'; g.lineWidth = (w + halo) * u; g.stroke(); } g.setLineDash(dash.map(d => d * u)); g.strokeStyle = color; g.lineWidth = w * u; g.stroke(); g.setLineDash([]); };
    const dot = (p, r, fill, edge = '#fff', w = 1.5) => { const [x, y] = P(p); g.beginPath(); g.arc(x, y, r * u, 0, 7); if (fill) { g.fillStyle = fill; g.fill(); } g.strokeStyle = edge; g.lineWidth = w * u; g.stroke(); };
    const label = (p, t, dx = 0, dy = 0, color = INK) => { const [x, y] = P(p); g.font = `800 ${12.5 * u}px "Libre Franklin",system-ui,sans-serif`; const w = g.measureText(t).width + 8 * u, X = clamp(x + dx * u - w / 2, 2 * u, v.cv.width - w - 2 * u), Y = clamp(y + dy * u, 10 * u, v.cv.height - 10 * u); g.fillStyle = color; g.fillRect(X, Y - 9 * u, w, 18 * u); g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.fillText(t, X + 4 * u, Y + .5 * u); };
    const arrow = (a, b, color, w = 3) => { line([a, b], color, w, 2.5); const [x, y] = P(a), [X, Y] = P(b), l = Math.hypot(X - x, Y - y); if (l < 5 * u) return; const c = (X - x) / l, s = (Y - y) / l, k = 9 * u; g.beginPath(); g.moveTo(X + c * k * .6, Y + s * k * .6); g.lineTo(X - c * k - s * k * .65, Y - s * k + c * k * .65); g.lineTo(X - c * k + s * k * .65, Y - s * k - c * k * .65); g.closePath(); g.fillStyle = color; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = u; g.stroke(); };
    for (const w of who) {
      const J = v.S[w], own = w === 'A' ? RED : BLUE;
      if (on.has('base')) { const H = base(J), c = com(J), ok = margin(c, H) > 0; if (H.length > 2) { g.beginPath(); H.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...P([p[0], 0, p[1]]))); g.closePath(); g.fillStyle = ok ? '#ffffffa8' : '#c9210f66'; g.fill(); g.strokeStyle = ok ? INK : RED; g.lineWidth = 2.5 * u; g.stroke(); } }
      if (on.has('reach')) for (const s of ['l', 'r']) for (const [root, bones, tip, face, color] of [[s + 's', [s + 'e', s + 'w'], .13, J.cf, own], [s + 'hip', [s + 'k', s + 'a'], .12, J.pf, INK]]) {
        const o = J[root], r = V.len(V.sub(J[bones[0]], o)) + V.len(V.sub(J[bones[1]], J[bones[0]])) + tip, f = V.ortho(face, UP), side = V.cross(f, UP), pts = []; for (let i = -20; i <= 20; i++) { const a = i / 20 * 1.75; pts.push(V.mad(V.mad(o, f, Math.cos(a) * r), side, Math.sin(a) * r)); }
        g.beginPath(); g.moveTo(...P(o)); pts.forEach(p => g.lineTo(...P(p))); g.closePath(); g.globalAlpha *= .13; g.fillStyle = color; g.fill(); g.globalAlpha /= .13; line(pts, color, 2, 1.5, root.endsWith('s') ? [] : [6, 6]); }
      if (on.has('paths') && film) { const wp = weapon(v.clip), list = [['hip', INK], ['head', own === RED ? '#8a4b00' : '#0a6e8a']]; if (wp && wp.who === w) list.unshift([wp.j, own]); const now = v.t / 1000 * HZ, end = Math.min(film.n - 1, v.clip.total / 1000 * HZ); for (const [j, color] of list) { const all = []; for (let i = 0; i <= end; i += 1) all.push(at(v.clip, w, j, i)); g.globalAlpha *= .4; line(all, color, 2); g.globalAlpha /= .4; line(all.slice(0, Math.max(1, Math.round(now) + 1)), color, 3.5, 2); dot(J[j], 5, color); } }
      if (on.has('bones')) { for (const L of [['head', 'neck', 'hip'], ['le', 'ls', 'neck', 'rs', 're'], ['lk', 'lhip', 'hip', 'rhip', 'rk'], ['lfist', 'lw', 'le'], ['rfist', 'rw', 're'], ['lball', 'la', 'lk'], ['rball', 'ra', 'rk']]) line(L.map(j => J[j]), own, 3.5, 3); for (const j of ['neck', 'hip', ...both(s => ['s', 'e', 'w', 'hip', 'k', 'a'].map(x => s + x))]) dot(J[j], 3.5, '#fff', own, 2); dot(J.head, 9, null, own, 3); }
      if (on.has('angles')) for (const [a, m, b] of JOINTS) { const p = V.norm(V.sub(J[a], J[m])), q = V.norm(V.sub(J[b], J[m])), arc = []; for (let i = 0; i <= 12; i++) arc.push(V.mad(J[m], V.norm(V.add(V.lerp(p, q, i / 12), [1e-6, 0, 0])), .1)); line([J[a], J[m], J[b]], own, 2, 2); line(arc, INK, 2.5, 2); label(J[m], Math.round(bend(J[a], J[m], J[b])) + '°', a[0] === 'l' ? -24 : 24, m[1] === 'e' ? 6 : -2); }
      if (on.has('axis') && film) for (const [part, o, h] of [['chest', 'neck', .3], ['pelvis', 'hip', .3]]) { const q = turning(v.clip, w, part, v.t), l = V.len(q); if (l < .6) continue; const n = V.mul(q, 1 / l), c = J[o]; line([V.mad(c, n, -h), V.mad(c, n, h)], BLUE, 2.5, 2, [7, 5]); const s0 = V.ortho([.3, .1, 1], n), s1 = V.cross(n, s0), arc = [], span = clamp(l / 8, .5, 5); for (let i = 0; i <= 24; i++) { const a = i / 24 * span; arc.push(V.mad(V.mad(c, s0, Math.cos(a) * .2), s1, Math.sin(a) * .2)); } line(arc, BLUE, 3, 2); arrow(arc[21], arc[24], BLUE); label(V.mad(c, n, h), `${Math.round(l * DEG / 10) * 10}°/s`, 0, -12, BLUE); }
      if (on.has('speed') && film) { let top = null; for (const j of ['lfist', 'rfist', 'la', 'ra', 'lk', 'rk', 'hip', 'head']) { const q = velocity(v.clip, w, j, v.t), l = V.len(q); if (l < .35) continue; arrow(J[j], V.mad(J[j], q, .09), j === 'hip' || j === 'head' ? INK : own); if (!top || l > top[0]) top = [l, V.mad(J[j], q, .09)]; } if (top) label(top[1], top[0].toFixed(1) + ' m/s', 0, -16, own); }
      if (on.has('cover')) for (const { p, open } of cover(J)) { if (open) { dot(p, 8, null, '#fff', 5.5); dot(p, 8, null, RED, 3); } else dot(p, 6, BLUE); }
      if (on.has('com')) { const c = com(J), f = [c[0], 0, c[2]], [x, y] = P(c), r = 9 * u; line([c, f], INK, 2, 1.5, [5, 5]); g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = '#fff'; g.fill(); g.fillStyle = INK; for (const a of [0, Math.PI]) { g.beginPath(); g.moveTo(x, y); g.arc(x, y, r, a, a + Math.PI / 2); g.fill(); } g.beginPath(); g.arc(x, y, r, 0, 7); g.strokeStyle = INK; g.lineWidth = 2.5 * u; g.stroke(); dot(f, 4.5, on.has('base') && margin(c, base(J)) < 0 ? RED : INK); }
    }
    g.globalAlpha = 1;
  }

  /* ---------- curves through a whole move ---------- */
  function curves(clip) {
    if (clip.curves) return clip.curves; const n = Math.min(clip.film.n, Math.floor(clip.total / 1000 * HZ) + 1), wp = clip.p === 'strike' || clip.p === 'defence' ? weapon(clip) : null, over = f => Array.from({ length: n }, (_, i) => f(i * 1000 / HZ, i));
    const soft = L => L.map((_, i) => [-2, -1, 0, 1, 2].reduce((s, d, q) => s + L[clamp(i + d, 0, n - 1)] * [.1, .2, .4, .2, .1][q], 0));
    const pose = (w, i) => { const J = {}; for (const j of clip.film.names) J[j] = at(clip, w, j, i); return J; }, bal = w => soft(over((t, i) => { const J = pose(w, i), m = margin(com(J), base(J)); return m === null ? -30 : clamp(m * 100, -40, 40); })), tall = w => over((t, i) => com(pose(w, i))[1] * 100);
    const out = wp ? [
      ['Hips turning', '°/s', soft(over(t => V.len(turning(clip, wp.who, 'pelvis', t)) * DEG)), 'measured'], ['Chest turning', '°/s', soft(over(t => V.len(turning(clip, wp.who, 'chest', t)) * DEG)), 'measured'],
      [`Speed of the ${called(wp.j)}`, 'm/s', soft(over(t => V.len(velocity(clip, wp.who, wp.j, t)))), 'measured'], [`${wp.who === 'A' ? 'Red' : 'Blue'}’s margin of balance`, 'cm', bal(wp.who), 'model']]
      : [['Height of red’s centre of mass', 'cm', tall('A'), 'model'], ['Height of blue’s centre of mass', 'cm', tall('B'), 'model'], ['Red’s margin of balance', 'cm', bal('A'), 'model'], ['Blue’s margin of balance', 'cm', bal('B'), 'model']];
    return clip.curves = { rows: out.map(([n, unit, y, kind]) => ({ n, unit, y, kind })), wp, n };
  }

  return { com, base, margin, runway, bend, contacts, cover, weapon, called, velocity, turning, at, curves, paint, LAYERS, MASS, G, HZ, INK, RED, BLUE, SEG };
})();
