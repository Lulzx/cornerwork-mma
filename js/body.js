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

  // Tattoos (red channel), muscle lines (green channel) and chest hair (blue channel), 8 pixels to the centimetre: front, back, left forearm
  function inkMap(T, tattoos) {
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 512; const g = cv.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 512); g.lineCap = g.lineJoin = 'round';
    const at = (x, y, f) => { g.save(); g.translate(x, (152 - y) * 8); f(); g.restore(); };
    const fill = (d, c = '#f00') => { g.fillStyle = c; g.fill(new Path2D(d)); }, line = (d, w, c = '#f00') => { g.strokeStyle = c; g.lineWidth = w; g.stroke(new Path2D(d)); };
    const both = f => { f(); g.scale(-1, 1); f(); };
    g.globalCompositeOperation = 'lighter';
    at(144, 126, () => both(() => { fill('M6 5Q50 24 96 -16Q56 8 6 -3Z', '#0a0'); line('M8 6Q50 22 92 -14', 4, '#0e0'); line('M0 -78V150', 3.5, '#0a0'); line('M14 -92Q50 -104 90 -100', 3, '#070'); for (const [x, y] of [[84, 22], [80, 42], [74, 62]]) line(`M${x} ${y}q-12 4 -18 14`, 3.5, '#090'); for (const y of [44, 78, 112]) line(`M6 ${y}Q24 ${y + 6} 42 ${y - 4}`, 4, '#0d0'); line('M50 30Q46 100 34 158', 4, '#0b0'); line('M96 118Q70 128 46 166', 4, '#090'); line('M58 2h3', 7, '#0c0'); }));
    at(432, 126, () => both(() => { line('M0 -100V150', 3, '#090'); line('M22 -70Q60 -50 58 -8', 3.5, '#0a0'); line('M96 -30Q60 40 40 90', 3, '#080'); }));
    g.globalCompositeOperation = 'source-over';
    if (!tattoos) { // chest hair, thinning to a line down the stomach
      g.globalCompositeOperation = 'lighter'; let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
      for (let i = 0; i < 520; i++) { const low = i > 380, x = (rnd() + rnd() - 1) * (low ? 13 : 74), y = low ? 160 + rnd() * 190 : 78 + rnd() * 112 - Math.abs(x) * .12; line(`M${144 + x} ${y}q${x * .05} 4 ${x * .02 + (rnd() - .5) * 7} 8`, 1.5, '#00a'); }
      const t = new T.CanvasTexture(cv); t.anisotropy = 4; return t;
    }
    at(144, 135, () => { // crowned gorilla between two spiked wings, with red ink (blue channel) behind it
      g.scale(1.22, 1.1);
      both(() => {
        fill('M30 -26Q62 -42 78 -26Q84 0 64 22Q46 30 34 20Z', '#00f');
        for (let i = 0; i < 11; i++) { const a = -1.25 + i * .235, c = Math.cos(a), s = Math.sin(a), r0 = 40, r1 = 88 + 12 * Math.sin(i * 1.3), x = 18, y = -4, w = 4.6; fill(`M${x + c * r0 - s * w} ${y + s * r0 * .8 + c * w}Q${x + c * 70 + 5} ${y + s * 56 - 7} ${x + c * r1} ${y + s * r1 * .72 - 7}Q${x + c * 66} ${y + s * 56 + 5} ${x + c * r0 + s * w} ${y + s * r0 * .8 - c * w}Z`); }
        fill('M34 -20Q44 -22 48 -8Q48 6 38 14Z');
      });
      for (const x of [-26, 0, 26]) { fill(`M${x - 11} -46L${x - 13} -62L${x - 5} -55L${x} -70L${x + 5} -55L${x + 13} -62L${x + 11} -46Z`); }
      fill('M-36 -34Q0 -52 36 -34Q50 -10 42 14Q36 44 18 52Q0 60 -18 52Q-36 44 -42 14Q-50 -10 -36 -34Z'); fill('M-22 50Q0 62 22 50Q24 72 0 78Q-24 72 -22 50Z');
      both(() => { line('M5 -14Q18 -24 32 -13', 3, '#000'); fill('M9 -9Q19 -15 28 -8Q19 -1 10 -4Z', '#000'); fill('M17 -11h5v6h-5Z'); line('M5 9Q13 4 14 13', 3, '#000'); line('M27 4Q36 18 26 36', 2.5, '#000'); });
      fill('M-24 24Q0 14 24 24Q22 42 0 45Q-22 42 -24 24Z', '#000'); fill('M-15 29Q0 24 15 29Q12 38 0 40Q-12 38 -15 29Z', '#00f'); both(() => fill('M6 19L10 32L14 21ZM17 23L19 31L22 25Z'));
    });
    g.fillStyle = '#f00'; g.font = '700 25px Rockwell, "Roboto Slab", Georgia, serif'; g.textAlign = 'center'; [...'McGREGOR'].forEach((ch, i) => { const q = (i - 3.5) / 3.5; g.save(); g.translate(144 + q * 62, 279 + q * q * 13); g.rotate(q * .36); g.fillText(ch, 0, 0); g.restore(); });
    at(144, 108.5, () => { // tiger
      g.scale(1.2, 1.2);
      both(() => { fill('M8 -26Q22 -36 32 -26L30 -10Q38 6 26 16Q22 24 14 26L12 16Q22 8 20 -4Q14 -14 8 -26Z'); line('M0 -28V-14', 5); line('M5 -16L14 -20', 4); fill('M7 -6Q14 -10 18 -5Q12 0 7 -2Z'); line('M4 14Q10 20 14 14', 3); line('M22 -8L30 -4M22 2L29 6', 3, '#000'); });
      fill('M-7 6H7L0 14Z'); line('M0 14V20', 3);
    });
    at(432, 142, () => { both(() => { fill('M4 -4Q34 -26 62 -14Q50 -8 48 0Q38 -2 34 8Q22 4 18 14Q10 8 4 14Z'); line('M14 -2Q30 -12 48 -10', 2, '#000'); }); line('M0 -24V34M-10 -8H10', 7); for (let y = 48; y < 250; y += 24) { line(`M0 ${y - 9}L7 ${y}L0 ${y + 9}L-7 ${y}Z`, 4); } });
    g.save(); g.translate(704, 0); // forearm: roses, leaves and a dagger down the middle
    for (const [x, y, r] of [[-26, 40, 22], [22, 82, 24], [-22, 128, 22], [24, 172, 20], [-18, 208, 16]]) { g.fillStyle = '#d00'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); for (let q = 1; q < 4; q++) { g.strokeStyle = '#000'; g.lineWidth = 2.5; g.beginPath(); g.arc(x, y, r * q / 4, q * 1.9, q * 1.9 + 4.4); g.stroke(); } }
    fill('M-6 20H6V150L0 236L-6 150Z'); line('M-20 62H20', 7); for (const y of [30, 104, 150, 196]) both(() => fill(`M30 ${y}q22 -16 28 6q-16 12 -28 -6Z`)); g.restore();
    const t = new T.CanvasTexture(cv); t.anisotropy = 4; return t;
  }
  const clamp01 = v => Math.max(0, Math.min(1, v));

  function make(T, scene, c, which, ramp, line) {
    const g = new T.BufferGeometry(), base = Float32Array.from(pos[which], v => v / 10000), P = new Float32Array(n * 3), Nn = new Float32Array(n * 3);
    const flat = base.slice(); // paint follows the original surface, before beard and hair are given depth
    for (let i = 0; i < n; i++) { const a = i * 3, x = flat[a] * 100, y = flat[a + 1] * 100, z = flat[a + 2] * 100, ax = Math.abs(x), bell = (c, w) => Math.exp(-(((y - c) / w) ** 2));
      if (y > 84 && y < 147 && ax < 18.5) { // fighting shape: narrow waist, flat stomach, wide back and chest
        const t = clamp01((y - 84) / 8), w = bell(108, 13) * t, ch = bell(132, 8);
        base[a] *= 1 - .17 * w + .05 * ch; base[a + 2] *= z > 0 ? 1 - .34 * w : 1 - .1 * w; if (z > 0) base[a + 2] += ch * .008 * clamp01((14 - ax) / 5) * clamp01(ax / 2);
      }
      const arm = clamp01((ax - 14) / 5) * clamp01((56 - ax) / 6); // thicker shoulders, upper arms and forearms, measured from the bone
      if (arm && y > 104) { const lower = ax > 34.8, a0 = lower ? [34.79, 122.92, -1.85] : [17.59, 141.94, -3.22], b0 = lower ? [53.99, 111.33, 13.19] : [34.79, 122.92, -1.85], d = V.sub(b0, a0), t = Math.max(0, Math.min(1, V.dot(V.sub([ax, y, z], a0), d) / V.dot(d, d))), c0 = V.mad(a0, d, t), g0 = arm * (lower ? .2 * Math.exp(-(((t - .25) / .3) ** 2)) : .1 + .16 * Math.exp(-(((t - .3) / .35) ** 2)));
        base[a] += Math.sign(x) * (ax - c0[0]) * g0 * .01; base[a + 1] += (y - c0[1]) * g0 * .01; base[a + 2] += (z - c0[2]) * g0 * .01; }
      if (y < 148 || ax > 12) continue;
      const b = (c.beard || 0) * clamp01((157.5 - y) / 5) * clamp01((z - 4) / 5) * clamp01((y - 149.5) / 2); base[a + 1] -= b * .012; base[a + 2] += b * .009; base[a] *= 1 + b * .06;
      const h = (c.quiff || 0) * clamp01((y - 168) / 4) * clamp01((7.5 - ax) / 3); base[a + 1] += h * (.012 + .006 * clamp01(z / 9)); base[a + 2] -= h * .003;
      const e = (c.ears || 0) * clamp01((ax - 7.4) / .9) * clamp01((y - 156) / 2) * clamp01((168 - y) / 2) * clamp01((z + 3) / 2) * clamp01((6 - z) / 2); base[a] += Math.sign(x) * e * .011; }
    g.setIndex(new T.BufferAttribute(face, 1)); g.setAttribute('position', new T.BufferAttribute(base.slice(), 3)); g.computeVertexNormals(); const bn = g.attributes.normal.array.slice();
    g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(Nn, 3)); g.setAttribute('rest', new T.BufferAttribute(flat, 3));
    const za = new Float32Array(n * 3), zb = new Float32Array(n * 2); for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) za[i * 3 + k] = zone[i * 6 + k] / 100; zb[i * 2] = zone[i * 6 + 3] / 100; zb[i * 2 + 1] = zone[i * 6 + 4] / 1000; }
    g.setAttribute('za', new T.BufferAttribute(za, 3)); g.setAttribute('zb', new T.BufferAttribute(zb, 2));
    const m = new T.MeshToonMaterial({ color: 0xffffff, gradientMap: ramp }), col = h => ({ value: new T.Color(h) });
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, { uSkin: col(c.skin), uKit: col(c.kit), uDark: col(c.dark), uHair: col(c.hair), uLip: col(c.lip), uIris: col(c.iris), uBeard: { value: c.beard ? 1 : 0 }, uCrop: { value: c.crop ? 1 : 0 }, uBare: { value: c.bare ? 1 : 0 }, uInk: { value: c.bare ? inkMap(T, c.tattoos) : null }, uBand: col(c.band), uBeardC: col(c.beardColor || c.hair), uTat: { value: c.tattoos ? 1 : 0 }, uStern: { value: c.stern || 0 } });
      s.vertexShader = 'attribute vec3 rest,za;attribute vec2 zb;varying vec3 vR,vA;varying vec2 vB;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvR=rest*100.;vA=za;vB=zb;');
      s.fragmentShader = 'uniform vec3 uSkin,uKit,uDark,uHair,uLip,uIris,uBand,uBeardC;uniform float uTat,uStern,uBeard,uBare,uCrop;uniform sampler2D uInk;varying vec3 vR,vA;varying vec2 vB;\nfloat on(float v){float w=fwidth(v)*.7+1e-4;return smoothstep(-w,w,v);}\n' + s.fragmentShader.replace('vec4 diffuseColor = vec4( diffuse, opacity );', `
        vec3 q=vR,k=uSkin; float ax=abs(q.x), isHead=step(148.,q.y)*step(ax,12.);
        if(uBare>.5){ // bare chest: muscle lines and tattoos
          vec3 e=q-vec3(34.79,122.92,-1.85), d=vec3(.7143,-.4313,.5510); float t=dot(e,d)/26.87, w=dot(e,vec3(.5168,.8561,0.));
          vec2 uv=vec2(-1.); if(ax<17.5&&q.y<150.&&q.y>95.) uv=vec2((q.z>1.?144.:432.)+q.x*8.,(152.-q.y)*8.); else if(q.x>30.&&t>0.&&t<.95) uv=vec2(704.+w*15.,t*256.);
          vec3 mk=texture2D(uInk,vec2(uv.x/1024.,1.-uv.y/512.)).rgb*step(0.,uv.x);
          k=mix(k,k*vec3(.66,.52,.46),mk.g); k=mix(k,mix(uHair,vec3(.74,.16,.13),uTat),mk.b*(.6+.2*uTat)); k=mix(k,vec3(.16,.19,.22),mk.r*.82);
        }
        k=mix(k,uHair,uBeard*isHead*.6*smoothstep(158.5,166.5,q.y)*step(5.5,ax)*(1.-smoothstep(3.6,4.6,q.z)));
        float crop=min(min(q.y-159.,4.3+max(0.,q.y-165.)*.35-q.z),max(q.y-164.3,7.6-ax)); // buzz cut: full sides, clear of the ears
        crop=max(crop,min(min(q.y-158.,5.-q.z),min(q.z-2.6,ax-5.5))); k=mix(k,uHair,uCrop*isHead*step(5.,ax)*on(crop));
        float lips=1.-length(vec2(q.x/2.5,(q.y-156.1)/.75)); k=mix(k,uLip,isHead*on(lips)*step(9.,q.z));
        float beard=min(min(157.3+clamp(ax-3.4,0.,2.2)*.35+clamp(ax-5.4,0.,2.5)*1.3-q.y,q.z-2.2),q.y-149.-max(0.,9.5-q.z)*.72); // jaw and moustache line
        beard=min(beard,-lips*2.); beard=min(beard,max(157.3-q.y,ax-1.1)); // bare under the nose
        k=mix(k,uBeardC,uBeard*isHead*on(beard)*(1.-uCrop*.55*smoothstep(156.,156.9,q.y)*(1.-smoothstep(2.4,3.8,ax))));
        k=mix(k,uHair,on(vB.x));
        float by=q.y-(165.1-.65*uStern+.35*(1.-pow((ax-3.6)/2.2,2.))); k=mix(k,uHair*.6,isHead*on(.42+.12*uStern-abs(by))*on(2.1-abs(ax-3.6))*step(6.,q.z));
        float ex=ax-3.25, ey=q.y-162.45, lid=(.78-.2*uStern)*(1.-pow(ex/1.65,2.)), inEye=isHead*step(5.,q.z)*on(1.6-abs(ex)); // eyes are drawn on, as in a cartoon
        k=mix(k,vec3(.1,.07,.06),inEye*on(lid+.22-abs(ey-.08))); vec3 ball=mix(vec3(.97),uIris*(1.-.75*on(.3-length(vec2(ex,ey)))),on(.62-length(vec2(ex,ey)))); k=mix(k,ball,inEye*on(lid-abs(ey)));
        k=mix(k,uKit,on(vA.x)*(1.-uBare)); float sh=on(vA.y); k=mix(k,uKit,sh); k=mix(k,uBand,sh*on(q.y-97.6));
        k=mix(k,vec3(.106,.082,.07),sh*on(.35-abs(q.y-97.4))); k=mix(k,uDark,on(vA.z));
        vec4 diffuseColor=vec4(k,opacity);`);
    };
    m.extensions = { derivatives: true };
    const root = new T.Group(), mesh = new T.Mesh(g, m); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; const ink = new T.Mesh(g, line); ink.frustumCulled = false; mesh.add(ink); root.add(mesh);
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
    } };
  }
  return { make };
})();
