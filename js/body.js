/* Realistic body: skins the Momentum Human Rig mesh onto the joints that rig.js solves.
   Skinning runs on the CPU so outlines, shadows and thumbnails all share one geometry. */
const Body = (() => {
  const D = window.BODY, V = Rig.V; if (!D) return null;
  const raw = Uint8Array.from(atob(D.b64), c => c.charCodeAt(0)).buffer, n = D.n; let o = 0;
  const take = (T, k) => { const a = new T(raw, o, k); o += k * T.BYTES_PER_ELEMENT; return a; };
  const pos = [take(Int16Array, n * 3), take(Int16Array, n * 3)], zone = take(Int16Array, n * 6), face = take(Uint16Array, D.f * 3), bi = take(Uint8Array, n * 4), bw = take(Uint8Array, n * 4);
  const R = Object.fromEntries(Object.entries(D.rest).map(([k, p]) => [k, V.mul(p, .01)])), seg = Object.fromEntries(D.seg.map((s, i) => [s, i]));
  // frames are [x, y, z] axis triples: y runs along the bone, z is the front hint
  const frame = (y, z) => { const Y = V.norm(y), Z = V.ortho(z, Y); return [V.cross(Y, Z), Y, Z]; };
  const apply = (P, Q, v) => { // rotate v by the turn that takes frame Q to frame P
    const a = V.dot(v, Q[0]), b = V.dot(v, Q[1]), c = V.dot(v, Q[2]); return V.mad(V.mad(V.mul(P[0], a), P[1], b), P[2], c); };
  const UP = [0, 1, 0], F = [0, 0, 1], sub = V.sub, elbow = {}, rest = {};
  const both = f => { f('l', 'l_'); f('r', 'r_'); };
  const mid = V.lerp(R.l_upleg, R.r_upleg, .5), headC = [0, 1.628, .035];
  both((s, p) => {
    const S = R[p + 'uparm'], E = R[p + 'lowarm'], W = R[p + 'wrist'], d = V.norm(sub(W, S)), e = sub(E, S); elbow[s] = V.norm(V.mad(e, d, -V.dot(e, d)));
    rest[s + 'ua'] = frame(sub(E, S), elbow[s]); rest[s + 'fa'] = frame(sub(W, E), elbow[s]);
    rest[s + 'th'] = frame(sub(R[p + 'lowleg'], R[p + 'upleg']), F); rest[s + 'sh'] = frame(sub(R[p + 'foot'], R[p + 'lowleg']), F);
    const b = sub(R[p + 'ball'], R[p + 'foot']); rest[s + 'ft'] = frame([b[0], 0, b[2]], UP); rest[s + 'cl'] = frame(sub(S, R[p + 'clavicle']), UP);
  });
  const M = new Float32Array(D.seg.length * 12);
  // vertex -> P0 + frameP * diag(k, sy, k) * frameQ^T * (vertex - Q0)
  const put = (name, P, P0, Q, Q0, sy = 1, k = 1) => {
    const m = seg[name] * 12, s = [k, sy, k];
    for (let r = 0; r < 3; r++) { for (let c = 0; c < 3; c++) { let v = 0; for (let a = 0; a < 3; a++) v += P[a][r] * s[a] * Q[a][c]; M[m + r * 4 + c] = v; }
      M[m + r * 4 + 3] = P0[r] - (M[m + r * 4] * Q0[0] + M[m + r * 4 + 1] * Q0[1] + M[m + r * 4 + 2] * Q0[2]); }
  };
  const swing = (P, Q, q, dir) => { // parent-carried frame q, turned the short way so its bone points along dir
    const c = q.map(v => apply(P, Q, v)), a = c[1], ax = V.cross(a, dir), w = 1 + V.dot(a, dir); if (w < .02) return null;
    return c.map(v => V.add(V.add(v, V.cross(ax, v)), V.mul(V.cross(ax, V.cross(ax, v)), 1 / w)));
  };
  const half = (A, B) => { const y = B[1], z = V.add(A[2], B[2]); return V.len(z) < .15 ? frame(y, V.cross(y, B[2])) : frame(y, z); };

  function bones(J) {
    const WORLD = [[1, 0, 0], UP, F], pel = frame(J.up, J.pf), chest = frame(J.up, J.cf), root = V.lerp(J.lhip, J.rhip, .5);
    put('pelvis', pel, root, WORLD, mid);
    const top = R.c_neck[1], bot = mid[1], L = V.len(sub(J.neck, root)), bow = Math.min(.1, Math.max(0, (top - bot - L) * .8));
    const at = t => V.mad(V.lerp(root, J.neck, t), V.ortho(V.lerp(J.pf, J.cf, t), J.up), -bow * Math.sin(Math.PI * t));
    const ribs = (name, j) => { const t = (R[j][1] - bot) / (top - bot), tan = V.norm(sub(at(Math.min(1, t + .12)), at(t - .12))), f = frame(tan, V.lerp(J.pf, J.cf, t)); put(name, f, at(t), WORLD, [0, R[j][1], 0], 1); return f; };
    ribs('spine1', 'c_spine1'); ribs('spine2', 'c_spine2'); const rib = ribs('chest', 'c_spine3');
    const hd = frame(J.hu, J.hf); put('head', hd, J.head, WORLD, headC); put('neck', half(chest, hd), V.mad(J.neck, J.cf, .0), WORLD, [0, top, 0]);
    both((s, p) => {
      const S = J[s + 's'], E = J[s + 'e'], W = J[s + 'w'], H = J[s + 'hip'], K = J[s + 'k'], A = J[s + 'a'];
      const t3 = (R.c_spine3[1] - bot) / (top - bot), cl0 = V.add(at(t3), apply(rib, WORLD, sub(R[p + 'clavicle'], [0, R.c_spine3[1], 0])));
      put(s + 'clav', frame(sub(S, cl0), rib[1]), cl0, rest[s + 'cl'], R[p + 'clavicle'], V.len(sub(S, cl0)) / V.len(sub(R[p + 'uparm'], R[p + 'clavicle'])));
      const limb = (name, par, q, a, b, ra, rb, hint) => { const d = sub(b, a), y = V.len(d) / V.len(sub(rb, ra)), full = frame(d, hint), sw = swing(par, WORLD, q, V.norm(d)) || full; put(s + name + '0', sw, a, q, ra, y); put(s + name + '1', half(sw, full), a, q, ra, y); put(s + name + '2', full, a, q, ra, y); return full; };
      limb('ua', chest, rest[s + 'ua'], S, E, R[p + 'uparm'], R[p + 'lowarm'], J[s + 'ep']);
      const fa = frame(sub(W, E), J[s + 'ep']); put(s + 'fa', fa, E, rest[s + 'fa'], R[p + 'lowarm'], V.len(sub(W, E)) / V.len(sub(R[p + 'wrist'], R[p + 'lowarm']))); put(s + 'hand', fa, W, rest[s + 'fa'], R[p + 'wrist']);
      limb('th', pel, rest[s + 'th'], H, K, R[p + 'upleg'], R[p + 'lowleg'], J[s + 'kp']);
      put(s + 'sh', frame(sub(A, K), J[s + 'kp']), K, rest[s + 'sh'], R[p + 'lowleg'], V.len(sub(A, K)) / V.len(sub(R[p + 'foot'], R[p + 'lowleg'])));
      put(s + 'foot', frame(J[s + 't'], J[s + 'sole']), A, rest[s + 'ft'], R[p + 'foot']);
    });
  }

  function make(T, scene, c, which, ramp, line) {
    const g = new T.BufferGeometry(), base = Float32Array.from(pos[which], v => v / 10000), P = new Float32Array(n * 3), Nn = new Float32Array(n * 3);
    g.setIndex(new T.BufferAttribute(face, 1)); g.setAttribute('position', new T.BufferAttribute(base.slice(), 3)); g.computeVertexNormals(); const bn = g.attributes.normal.array.slice();
    g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(Nn, 3)); g.setAttribute('rest', new T.BufferAttribute(base, 3));
    const za = new Float32Array(n * 3), zb = new Float32Array(n * 2); for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) za[i * 3 + k] = zone[i * 6 + k] / 100; zb[i * 2] = zone[i * 6 + 3] / 100; zb[i * 2 + 1] = zone[i * 6 + 4] / 1000; }
    g.setAttribute('za', new T.BufferAttribute(za, 3)); g.setAttribute('zb', new T.BufferAttribute(zb, 2));
    const m = new T.MeshToonMaterial({ color: 0xffffff, gradientMap: ramp }), col = h => ({ value: new T.Color(h) });
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, { uSkin: col(c.skin), uKit: col(c.kit), uDark: col(c.dark), uHair: col(c.hair), uLip: col(c.lip), uBeard: { value: c.beard ? 1 : 0 } });
      s.vertexShader = 'attribute vec3 rest,za;attribute vec2 zb;varying vec3 vR,vA;varying vec2 vB;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvR=rest*100.;vA=za;vB=zb;');
      s.fragmentShader = 'uniform vec3 uSkin,uKit,uDark,uHair,uLip;uniform float uBeard;varying vec3 vR,vA;varying vec2 vB;\nfloat on(float v){float w=fwidth(v)*.7+1e-4;return smoothstep(-w,w,v);}\n' + s.fragmentShader.replace('vec4 diffuseColor = vec4( diffuse, opacity );', `
        vec3 q=vR,k=uSkin; float ax=abs(q.x), isHead=step(148.,q.y)*step(ax,12.);
        float lips=1.-length(vec2(q.x/2.5,(q.y-156.1)/.75)); k=mix(k,uLip,isHead*on(lips)*step(9.,q.z));
        float beard=min(min(156.6+clamp(ax-2.6,0.,2.2)*.75-q.y,q.z-2.),q.y-149.5); // jaw and moustache line
        beard=min(beard,-lips*2.);
        k=mix(k,uHair,uBeard*isHead*on(beard));
        k=mix(k,uHair,on(vB.x));
        float by=q.y-(165.1+.35*(1.-pow((ax-3.6)/2.2,2.))); k=mix(k,uHair*.6,isHead*on(.42-abs(by))*on(2.1-abs(ax-3.6))*step(6.,q.z));
        float ex=ax-3.25, ey=q.y-162.45, lid=.78*(1.-pow(ex/1.65,2.)), inEye=isHead*step(5.,q.z)*on(1.6-abs(ex)); // eyes are drawn on, as in a cartoon
        k=mix(k,vec3(.1,.07,.06),inEye*on(lid+.22-abs(ey-.08))); vec3 ball=mix(vec3(.97),vec3(.12,.07,.05),on(.62-length(vec2(ex,ey)))); k=mix(k,ball,inEye*on(lid-abs(ey)));
        k=mix(k,uKit,on(vA.x)); float sh=on(vA.y); k=mix(k,uKit,sh); k=mix(k,vec3(1.),sh*on(q.y-97.6));
        k=mix(k,vec3(.106,.082,.07),sh*on(.35-abs(q.y-97.4))); k=mix(k,uDark,on(vA.z));
        vec4 diffuseColor=vec4(k,opacity);`);
    };
    m.extensions = { derivatives: true };
    const root = new T.Group(), mesh = new T.Mesh(g, m); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; const ink = new T.Mesh(g, line); ink.frustumCulled = false; mesh.add(ink); root.add(mesh);
    let bun; if (c.bun) { const bg = new T.SphereGeometry(.042, 16, 12); bun = new T.Mesh(bg, new T.MeshToonMaterial({ color: c.hair, gradientMap: ramp })); bun.castShadow = true; bun.add(new T.Mesh(bg, line)); root.add(bun); }
    scene.add(root);
    return { root, pose(J) {
      bones(J);
      for (let i = 0; i < n; i++) {
        const a = i * 3, w = i * 4, x = base[a], y = base[a + 1], z = base[a + 2], u = bn[a], v = bn[a + 1], t = bn[a + 2]; let X = 0, Y = 0, Z = 0, A = 0, B = 0, C = 0;
        for (let k = 0; k < 4; k++) { const q = bw[w + k]; if (!q) continue; const f = q / 255, m = bi[w + k] * 12;
          X += f * (M[m] * x + M[m + 1] * y + M[m + 2] * z + M[m + 3]); Y += f * (M[m + 4] * x + M[m + 5] * y + M[m + 6] * z + M[m + 7]); Z += f * (M[m + 8] * x + M[m + 9] * y + M[m + 10] * z + M[m + 11]);
          A += f * (M[m] * u + M[m + 1] * v + M[m + 2] * t); B += f * (M[m + 4] * u + M[m + 5] * v + M[m + 6] * t); C += f * (M[m + 8] * u + M[m + 9] * v + M[m + 10] * t); }
        const l = Math.hypot(A, B, C) || 1; P[a] = X; P[a + 1] = Y; P[a + 2] = Z; Nn[a] = A / l; Nn[a + 1] = B / l; Nn[a + 2] = C / l;
      }
      g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true;
      if (bun) { const b = V.mad(V.mad(J.head, J.hu, .115), J.hf, -.075); bun.position.set(b[0], b[1], b[2]); }
    } };
  }
  return { make };
})();
