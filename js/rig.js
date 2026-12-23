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
  const POINTS = ['hip', 'neck', 'lh', 'rh', 'lf', 'rf'];
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

  function ik(root, target, l1, l2, pole) {
    let d = V.sub(target, root), dist = V.len(d);
    const dir = dist > 1e-4 ? V.mul(d, 1 / dist) : [0, -1, 0];
    dist = clamp(dist, Math.abs(l1 - l2) + 0.06, (l1 + l2) * 0.998);
    const a = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist);
    const h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
    const p = V.ortho(pole, dir);
    return { mid: V.add(V.mad(root, dir, a), V.mul(p, h)), end: V.mad(root, dir, dist), pole: p };
  }

  // k0, k1: poses; e: blend; opp: the opponent's joints; self: own joints from the previous pass
  function solve(k0, k1, e, opp, self, wob) {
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
    for (const f of POINTS) P[f] = V.lerp(point(k0, f), point(k1, f), e);
    const dir = (f, def) => V.norm(V.lerp(k0[f] || def, k1[f] || def, e));
    const J = {};
    J.hip = [P.hip[0], Math.max(0.12, P.hip[1] + wob * 0.5), P.hip[2]];
    let sp = V.sub(P.neck, P.hip), sl = V.len(sp);
    const up = V.norm(sp), len = clamp(sl, 0.36, L.spine);
    J.neck = V.mad(J.hip, up, len);
    J.neck[1] = Math.max(0.13, J.neck[1] + wob * 0.5);
    const pf = V.ortho(dir('pf', [1, 0, 0]), up), pr = V.cross(pf, up);
    const cf = V.ortho(dir('cf', pf), up), cr = V.cross(cf, up);
    Object.assign(J, { up, pf, pr, cf, cr });
    const look = dir('look', cf);
    const hu = V.norm(V.add(V.mul(up, 1), V.mul(dir('hu', V.norm(V.mad(up, look, 0.35))), 1)));
    const hf = V.ortho(look, hu);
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
    J.ls = reach(ls, P.lh); J.rs = reach(rs, P.rh);
    J.lhip = V.mad(V.mad(J.hip, pr, -0.095), up, -0.03); J.rhip = V.mad(V.mad(J.hip, pr, 0.095), up, -0.03);
    const floor = (p, m) => p[1] < m ? [p[0], m, p[2]] : p;
    const eDef = s => V.norm(V.add(V.add(V.mul(up, -0.8), V.mul(cr, 0.5 * s)), V.mul(cf, -0.25)));
    const kDef = s => V.norm(V.mad(pf, pr, 0.28 * s));
    const arm = (s, side, root, tgt) => {
      const r = ik(root, floor(tgt, 0.05), L.ua, L.fa, dir(side + 'e', eDef(s)));
      J[side + 'e'] = floor(r.mid, 0.05); J[side + 'w'] = r.end; J[side + 'ep'] = r.pole;
      const d = V.norm(V.sub(r.end, r.mid)); J[side + 'fist'] = V.mad(r.end, d, 0.07);
    };
    arm(-1, 'l', J.ls, P.lh); arm(1, 'r', J.rs, P.rh);
    const leg = (s, side, root, tgt) => {
      const r = ik(root, floor(tgt, 0.075), L.th, L.sh, dir(side + 'k', kDef(s)));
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
  const T = window.THREE;
  const INK = 0x1b1512;
  let ok = !!T, renderer, scene, camera, figs, star, fence, mat;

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

  function init() {
    if (!ok) return false;
    try { renderer = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: false }); } catch (e) { ok = false; return false; }
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; renderer.setPixelRatio(1);
    const real = !/figures=simple/.test(location.search) && window.FIGURE !== 'mannequin' && typeof Body !== 'undefined' && !!Body, tone = h => { const c = new T.Color(h); return real ? c.convertSRGBToLinear() : c; };
    if (real) { renderer.outputEncoding = T.sRGBEncoding; renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = .95; }
    scene = new T.Scene(); camera = new T.PerspectiveCamera(26, 1, .4, 30);
    scene.add(real ? new T.HemisphereLight(0xe8f0ff, 0xc98a3a, .16) : new T.HemisphereLight(0xffffff, 0xffe9c4, .5));
    if (real) { const rim = new T.DirectionalLight(0xcfe0ff, .9); rim.position.set(2.6, 2.4, -3); scene.add(rim); }
    const sun = new T.DirectionalLight(real ? 0xfff0dc : 0xffffff, real ? 1.75 : .62); sun.position.set(-1.6, 4.2, 2.6); sun.castShadow = true;
    Object.assign(sun.shadow.camera, { left: -2.2, right: 2.2, top: 2.2, bottom: -2.2, near: .5, far: 9 });
    sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0012; sun.shadow.normalBias = .02; scene.add(sun);
    mat = new T.Group(); mat.position.y = -.01; scene.add(mat);
    const disc = (r0, r1, c, y) => { const m = new T.Mesh(r0 ? new T.RingGeometry(r0, r1, 72) : new T.CircleGeometry(r1, 72), new T.MeshBasicMaterial({ color: tone(c), toneMapped: false })); m.rotation.x = -Math.PI / 2; m.position.y = y; mat.add(m); };
    disc(0, 1.75, 0xffd75e, -.012); disc(1.6, 1.68, 0xffffff, -.008);
    const sm = new T.Mesh(new T.CircleGeometry(1.75, 72), new T.ShadowMaterial({ opacity: .3, color: 0x5a2b00 })); sm.rotation.x = -Math.PI / 2; sm.receiveShadow = true; mat.add(sm);
    const look = {
      a: { skin: 0xc98d68, kit: 0xe0301e, dark: 0x8f1410, hair: 0x1f1612, lip: 0xa8655a, iris: 0x5a3820, beard: 1.5, nose: .16, jaw: .05, crop: true, ears: 1, stern: 1, bare: true, band: 0x1b1512 },
      b: { skin: 0xdda584, kit: 0x2a5fd0, dark: 0x163a8c, hair: 0x4a2a18, beardColor: 0x6e3d20, lip: 0xb87468, iris: 0x7f9fa6, beard: 1.1, nose: .04, jaw: .02, ears: .7, quiff: 1, stern: .4, bare: true, tattoos: true, band: 0xffffff }
    };
    // two builds of the fighters: 'real' (scanned-body mesh) and 'mannequin' (built from simple shapes)
    if (real) {
      const room = new T.Scene(), glow = (x, y, z, w, h, d, c, e) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(e), side: T.DoubleSide })); m.position.set(x, y, z); room.add(m); }; // a studio for the skin to reflect
      glow(0, 0, 0, 20, 12, 20, 0x8a7a66, .42); glow(0, -5.8, 0, 19, .2, 19, 0xffc060, .5); glow(-4, 5.5, 4, 6, .2, 5, 0xffffff, 7); glow(8, 2, -5, .2, 5, 4, 0xbcd4ff, 5); glow(-9, 1, -4, .2, 4, 3, 0xffffff, 3);
      const pm = new T.PMREMGenerator(renderer), env = pm.fromScene(room, .04).texture;
      figs = { a: Body.make(T, scene, look.a, env), b: Body.make(T, scene, look.b, env) };
    } else figs = { a: makeFigure(look.a), b: makeFigure(look.b) };
    const sp = new T.Shape(); for (let i = 0; i < 18; i++) { const r = i % 2 ? .1 : .21, a = i / 18 * Math.PI * 2; sp[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
    star = new T.Group();
    const s1 = new T.Mesh(new T.ShapeGeometry(sp), new T.MeshBasicMaterial({ color: tone(INK), toneMapped: false, depthTest: false, transparent: true })); s1.scale.setScalar(1.14); s1.renderOrder = 8;
    const s2 = new T.Mesh(new T.ShapeGeometry(sp), new T.MeshBasicMaterial({ color: 0xffffff, toneMapped: false, depthTest: false, transparent: true })); s2.renderOrder = 9;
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
  const EASE = { smooth: t => t * t * (3 - 2 * t), snap: t => t * t * (1.6 - .6 * t), out: t => 1 - (1 - t) ** 2.2, fall: t => t ** 1.7 };
  function timing(clip) { // [{t0 arrive start, t1 arrive end, t2 hold end}]
    let t = 0; clip.marks = clip.keys.map((k, i) => { const a = t, b = a + (i ? k.d : 0); t = b + k.h; return { a, b, c: t }; }); clip.total = t; return clip;
  }
  function sample(clip, t) {
    if (!clip.marks) timing(clip);
    t = clamp(t, 0, clip.total); const n = clip.keys.length; let i = 0;
    while (i < n - 1 && t >= clip.marks[i].c) i++;
    const m = clip.marks[i], k = clip.keys[i], p = clip.keys[Math.max(0, i - 1)];
    const e = t >= m.b || m.b === m.a ? 1 : (EASE[k.e] || EASE.smooth)((t - m.a) / (m.b - m.a));
    return { i, p, k, e, since: t - m.b };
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
    for (let q = 0; q < 6; q++) { const a = solve(k.a, k.a, 1, B, A, 0), b = solve(k.b, k.b, 1, a, B, 0); A = a; B = b; }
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
    let A = null, B = null;
    for (let q = 0; q < 5; q++) { const a = solve(s.p.a, s.k.a, s.e, B, A, w), b = solve(s.p.b, s.k.b, s.e, a, B, w2); A = a; B = b; }
    const f0 = feetAt(s.p), f1 = feetAt(s.k); plant(A, f0[0], f1[0], s.e); plant(B, f0[1], f1[1], s.e);
    return { A, B, s };
  }

  /* ---------- contact: keep the two bodies from passing through each other ----------
     Each fighter is a set of capsules. Overlaps are pushed apart, limb lengths restored, and the result kept as
     small corrections per joint, worked out once per clip in time order so contact stays steady from frame to frame. */
  const PTS = ['hip', 'neck', 'head', 'le', 're', 'lw', 'rw', 'lk', 'rk', 'la', 'ra'], N = PTS.length, HZ = 30;
  // a capsule end is a moving point plus a fixed offset: [point index, joint name]
  const CAPS = [['hip', 'neck', 0, 1, .115], ['ls', 'rs', 1, 1, .08], ['lhip', 'rhip', 0, 0, .11], ['neck', 'head', 1, 2, .06], ['head', 'head', 2, 2, .1],
    ['ls', 'le', 1, 3, .05], ['rs', 're', 1, 4, .05], ['le', 'lw', 3, 5, .042], ['re', 'rw', 4, 6, .042], ['lw', 'lfist', 5, 5, .042], ['rw', 'rfist', 6, 6, .042],
    ['lhip', 'lk', 0, 7, .075], ['rhip', 'rk', 0, 8, .075], ['lk', 'la', 7, 9, .05], ['rk', 'ra', 8, 10, .05], ['la', 'lball', 9, 9, .035], ['ra', 'rball', 10, 10, .035]];
  const BONES = [[0, 1], [1, 2], [3, 5], [4, 6], [7, 9], [8, 10]], ROOTED = [['ls', 1, 3], ['rs', 1, 4], ['lhip', 0, 7], ['rhip', 0, 8]];
  const GIVE = [.3, .3, .5, 1, 1, 1, 1, .9, .9, 1, 1], SOFT = .012;
  const body = (J, c) => { // flat copy: points then capsule ends relative to their point
    const p = new Float64Array(N * 3), ends = new Float64Array(CAPS.length * 6), root = new Float64Array(12), len = [];
    PTS.forEach((n, i) => { for (let k = 0; k < 3; k++) p[i * 3 + k] = J[n][k]; });
    CAPS.forEach(([a, b, i, j], q) => { for (let k = 0; k < 3; k++) { ends[q * 6 + k] = J[a][k] - p[i * 3 + k]; ends[q * 6 + 3 + k] = J[b][k] - p[j * 3 + k]; } });
    ROOTED.forEach(([n, i, j], q) => { for (let k = 0; k < 3; k++) root[q * 3 + k] = J[n][k] - p[i * 3 + k]; len.push(V.len(V.sub(J[PTS[j]], J[n]))); });
    const bl = BONES.map(([i, j]) => V.len(V.sub(J[PTS[i]], J[PTS[j]]))), w = GIVE.slice();
    if (J.la[1] < .13) w[9] = .2; if (J.ra[1] < .13) w[10] = .2;
    if (c) for (let i = 0; i < p.length; i++) p[i] += c[i];
    return { p, ends, root, len, bl, w };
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
  function overlap(S) { let worst = 0, sum = 0, who = ''; contacts(body(S.A), body(S.B), (i, j, d) => { sum += d; if (d > worst) { worst = d; who = CAPS[i][0] + '-' + CAPS[i][1] + ' x ' + CAPS[j][0] + '-' + CAPS[j][1]; } }); return { worst, sum, who }; }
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
        for (let r = 0; r < 2; r++) { BONES.forEach(([i, j], q) => rod(F, i, j, F.bl[q])); ROOTED.forEach(([, i, j], q) => rod(F, i, j, F.len[q], q)); }
        for (let i = 0; i < N; i++) { const m = i === 0 ? .12 : i === 1 ? .13 : i === 2 ? .11 : i < 9 ? .05 : .075; if (F.p[i * 3 + 1] < m) F.p[i * 3 + 1] = m; }
      }
      if (!any) break;
    }
  }
  // Work out a clip's corrections a slice at a time; true once finished
  function prepare(clip, budget = Infinity) {
    if (clip.fix) return true; if (!clip.marks) timing(clip);
    const M = N * 3, w = clip.work || (clip.work = { i: 0, n: Math.ceil(clip.total / 1000 * HZ) + 2, a: [], b: [] }), t0 = performance.now();
    while (w.i < w.n) {
      const S = posed(clip, w.i * 1000 / HZ, 0), pa = w.a[w.i - 1], pb = w.b[w.i - 1], A0 = body(S.A), B0 = body(S.B), start = c => c && c.map(v => v * .9);
      const A = body(S.A, start(pa)), B = body(S.B, start(pb)); A.free = S.s.k.free; separate(A, B); if (!w.i) for (let q = 0; q < 3; q++) separate(A, B);
      w.a.push(A.p.map((v, i) => v - A0.p[i])); w.b.push(B.p.map((v, i) => v - B0.p[i])); w.i++;
      if (performance.now() - t0 > budget && w.i < w.n) return false;
    }
    const smooth = L => { const out = new Float32Array(w.n * M), K = [.07, .24, .38, .24, .07]; for (let i = 0; i < w.n; i++) for (let q = 0; q < 5; q++) { const s = L[clamp(i + q - 2, 0, w.n - 1)]; for (let m = 0; m < M; m++) out[i * M + m] += s[m] * K[q]; } return out; };
    clip.fix = { a: smooth(w.a), b: smooth(w.b), n: w.n }; clip.work = null; return true;
  }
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
  function state(clip, t, clock = 0) {
    prepare(clip); const S = posed(clip, t, clock), x = clamp(t / 1000 * HZ, 0, clip.fix.n - 1.001), i = Math.floor(x);
    shift(S.A, clip.fix.a, i, x - i); shift(S.B, clip.fix.b, i, x - i); return S;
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
    if (!renderer && !init()) return false;
    const w = cv.width, h = cv.height; if (!w || !h) return true;
    const cur = renderer.getSize(new T.Vector2()); if (cur.x !== w || cur.y !== h) renderer.setSize(w, h, false);
    const { A, B, s } = (view.clip.fix ? state : posed)(view.clip, view.t, view.clock || 0);
    figs.a.pose(A, view, h); figs.b.pose(B, view, h);
    figs.b.root.visible = !view.solo; mat.visible = view.floor !== false;
    fence.visible = view.clip.fence !== undefined; if (fence.visible) fence.position.set(view.clip.fence, 0, 0);
    const az = view.az * Math.PI / 180, el = view.el * Math.PI / 180, asp = w / h;
    if (!view.clip.marks) timing(view.clip);
    const f = frame(view.clip, view.clip.cam[0], view.clip.cam[1], asp), d = f.d * (view.zoom || 1), c = view.focus || f.c;
    camera.position.set(c[0] + Math.sin(az) * Math.cos(el) * d, Math.max(.05, c[1] + Math.sin(el) * d), c[2] + Math.cos(az) * Math.cos(el) * d);
    camera.up.set(0, 1, 0); camera.lookAt(c[0], c[1], c[2]); camera.aspect = asp;
    if (view.shift) camera.setViewOffset(w, h, -view.shift[0] * w, -view.shift[1] * h, w, h); else camera.clearViewOffset();
    camera.updateProjectionMatrix();
    star.visible = false;
    if (s.k.hit && s.since > -40 && s.since < 320) {
      const [who, j] = s.k.hit.split('.'), J = who === 'a' ? A : B, p = J[j];
      star.visible = !view.solo; star.position.set(p[0], p[1], p[2]); star.quaternion.copy(camera.quaternion); star.rotateZ(.3);
      star.scale.setScalar((view.clip.p === 'submission' ? .4 : 1) * (.4 + .45 * EASE.out(clamp((s.since + 40) / 200, 0, 1))));
    }
    renderer.setClearColor(0, 0); renderer.render(scene, camera);
    const g = cv.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h);
    if (view.mirror) { g.translate(w, 0); g.scale(-1, 1); }
    g.globalAlpha = view.alpha === undefined ? 1 : view.alpha; g.drawImage(renderer.domElement, 0, 0, w, h); g.globalAlpha = 1;
    return true;
  }
  return { draw, frame, state, posed, overlap, prepare, sample, timing, V, ready: () => ok };
})();
