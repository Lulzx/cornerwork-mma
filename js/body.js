/* Realistic body: skins the Momentum Human Rig mesh onto the joints that rig.js solves.
   Skinning runs on the graphics card. Skin, hair strands and cloth shorts are separate layers on one skeleton. */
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
  const clamp01 = v => Math.max(0, Math.min(1, v)), step01 = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  const vertexNormals = (P, idx) => { const N = new Float32Array(P.length); for (let t = 0; t < idx.length; t += 3) { const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const q of [a, b, c]) { N[q] += x; N[q + 1] += y; N[q + 2] += z; } } for (let i = 0; i < N.length; i += 3) { const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; } return N; };
  // One round of subdivision, rounding each new point towards the surface its neighbours imply. Both fighters share the result.
  const fine = (() => {
    let made; return () => {
      if (made) return made; const P = Array.from(pos[1], v => v / 10000), N = vertexNormals(P, face), Z = [], B = Array.from(bi), W = Array.from(bw, v => v / 255), I = [], mids = new Map();
      for (let i = 0; i < n; i++) Z.push(zone[i * 6] / 100, zone[i * 6 + 1] / 100, zone[i * 6 + 2] / 100, zone[i * 6 + 3] / 100);
      const middle = (a, b) => {
        const key = a < b ? a * 65536 + b : b * 65536 + a; if (mids.has(key)) return mids.get(key); const id = P.length / 3, m = [0, 1, 2].map(k => (P[a * 3 + k] + P[b * 3 + k]) / 2), q = [0, 0, 0];
        for (const v of [a, b]) { let d = 0; for (let k = 0; k < 3; k++) d += (m[k] - P[v * 3 + k]) * N[v * 3 + k]; for (let k = 0; k < 3; k++) q[k] += (m[k] - d * N[v * 3 + k]) / 2; }
        for (let k = 0; k < 3; k++) P.push(m[k] * .35 + q[k] * .65); for (let k = 0; k < 4; k++) Z.push((Z[a * 4 + k] + Z[b * 4 + k]) / 2);
        const w = new Map(); for (const v of [a, b]) for (let k = 0; k < 4; k++) if (W[v * 4 + k]) w.set(B[v * 4 + k], (w.get(B[v * 4 + k]) || 0) + W[v * 4 + k]);
        const top = [...w].sort((x, y) => y[1] - x[1]).slice(0, 4), sum = top.reduce((s, x) => s + x[1], 0); for (let k = 0; k < 4; k++) { B.push(top[k] ? top[k][0] : 0); W.push(top[k] ? top[k][1] / sum : 0); }
        mids.set(key, id); return id;
      };
      for (let t = 0; t < face.length; t += 3) { const [a, b, c] = [face[t], face[t + 1], face[t + 2]], d = middle(a, b), e = middle(b, c), f = middle(c, a); I.push(a, d, f, d, b, e, f, e, c, d, e, f); }
      return made = { P: Float32Array.from(P), Z: Float32Array.from(Z), B: Float32Array.from(B), W: Float32Array.from(W), I: Uint32Array.from(I) };
    };
  })();

  /* ---------- shaders ---------- */
  const SKIN = `attribute vec4 bi,bw;uniform vec4 uM[${D.seg.length * 3}];vec4 R0,R1,R2;
    void bones(){R0=R1=R2=vec4(0.);for(int k=0;k<4;k++){int q=int(bi[k]+.5)*3;float w=bw[k];R0+=w*uM[q];R1+=w*uM[q+1];R2+=w*uM[q+2];}}
    vec3 at(vec3 p){return vec3(dot(R0,vec4(p,1.)),dot(R1,vec4(p,1.)),dot(R2,vec4(p,1.)));}
    vec3 turn(vec3 v){return normalize(vec3(dot(R0.xyz,v),dot(R1.xyz,v),dot(R2.xyz,v))+1e-6);}\n`;
  const NOISE = `float hash(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
    float noise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}
    float on(float v){float w=fwidth(v)*.7+1e-4;return smoothstep(-w,w,v);}
    float bell(float v,float w){return exp(-v*v/(w*w));}
    vec3 bump(vec3 N,float h){vec3 s=-vViewPosition,sx=dFdx(s),sy=dFdy(s),a=cross(sy,N),b=cross(N,sx);float d=dot(sx,a);d*=float(gl_FrontFacing)*2.-1.;return normalize(abs(d)*N-sign(d)*(dFdx(h)*a+dFdy(h)*b)*.01);}\n`;
  // loose cloth: hangs off the hips, sags with gravity and trails behind the thighs
  const DRAPE = `uniform vec3 uClothL,uClothR;uniform float uTime;
    vec3 drape(vec3 p,vec3 nrm,vec3 q){float low=smoothstep(97.,62.,q.y),mid=mix(.25,1.,smoothstep(1.5,6.,abs(q.x)));vec3 lag=mix(uClothR,uClothL,smoothstep(-2.,2.,q.x)),d=turn(vec3(0.,-1.,0.));
      float wave=sin(q.y*.35+atan(q.z,abs(q.x)-10.)*3.+uTime*9.)*min(length(lag),.05)*.35;
      return at(p)+nrm*(.006+.02*low*mid+wave*low*mid)+lag*low*low*mid+vec3(0.,-.016,0.)*low*(1.-abs(d.y))*mid;}\n`;

  function make(T, scene, c, env) {
    const S = fine(), count = S.P.length / 3, flat = S.P, base = flat.slice(), sizeOf = (x, k) => new T.BufferAttribute(x, k);
    for (let i = 0; i < count; i++) {
      const a = i * 3, x = flat[a] * 100, y = flat[a + 1] * 100, z = flat[a + 2] * 100, ax = Math.abs(x), bell = (m, w) => Math.exp(-(((y - m) / w) ** 2));
      if (y > 84 && y < 147 && ax < 18.5) { // fighting shape: narrow waist, flat stomach, wide back and chest
        const t = clamp01((y - 84) / 8), w = bell(108, 13) * t, ch = bell(132, 8);
        base[a] *= 1 - .17 * w + .05 * ch; base[a + 2] *= z > 0 ? 1 - .34 * w : 1 - .1 * w; if (z > 0) base[a + 2] += ch * .008 * clamp01((14 - ax) / 5) * clamp01(ax / 2);
      }
      const arm = clamp01((ax - 14) / 5) * clamp01((56 - ax) / 6); // thicker shoulders, upper arms and forearms, measured from the bone
      if (arm && y > 104) { const lower = ax > 34.8, a0 = lower ? [34.79, 122.92, -1.85] : [17.59, 141.94, -3.22], b0 = lower ? [53.99, 111.33, 13.19] : [34.79, 122.92, -1.85], d = V.sub(b0, a0), t = Math.max(0, Math.min(1, V.dot(V.sub([ax, y, z], a0), d) / V.dot(d, d))), c0 = V.mad(a0, d, t), g0 = arm * (lower ? .2 * Math.exp(-(((t - .25) / .3) ** 2)) : .08 + .11 * Math.exp(-(((t - .3) / .35) ** 2)));
        base[a] += Math.sign(x) * (ax - c0[0]) * g0 * .01; base[a + 1] += (y - c0[1]) * g0 * .01; base[a + 2] += (z - c0[2]) * g0 * .01; }
      if (y < 148 || ax > 12) continue;
      const b = c.beard * clamp01((157.5 - y) / 5) * clamp01((z - 4) / 5) * clamp01((y - 149.5) / 2); base[a + 1] -= b * .005; base[a + 2] += b * .003;
      const e = c.ears * clamp01((ax - 7.4) / .9) * clamp01((y - 156) / 2) * clamp01((168 - y) / 2) * clamp01((z + 3) / 2) * clamp01((6 - z) / 2); base[a] += Math.sign(x) * e * .009;
      const nose = Math.exp(-(((y - 158.4) / 1.6) ** 2)) * clamp01((z - 11.5) / 1.5) * clamp01((3 - ax) / 1); base[a] *= 1 + c.nose * nose; // width of the nose
      const jaw = bell(152.5, 3) * clamp01((ax - 3) / 2); base[a] *= 1 + c.jaw * jaw;
    }
    const normals = vertexNormals(base, S.I), g = new T.BufferGeometry(), za = new Float32Array(count * 3), zb = new Float32Array(count);
    for (let i = 0; i < count; i++) { za.set(S.Z.subarray(i * 4, i * 4 + 3), i * 3); zb[i] = S.Z[i * 4 + 3]; }
    const fill = q => { q.setAttribute('position', sizeOf(base, 3)); q.setAttribute('normal', sizeOf(normals, 3)); q.setAttribute('rest', sizeOf(flat, 3)); q.setAttribute('za', sizeOf(za, 3)); q.setAttribute('zb', sizeOf(zb, 1)); q.setAttribute('bi', sizeOf(S.B, 4)); q.setAttribute('bw', sizeOf(S.W, 4)); return q; };
    fill(g).setIndex(sizeOf(S.I, 1));

    const col = h => ({ value: new T.Color(h).convertSRGBToLinear() }), M3 = () => ({ value: new T.Vector3() });
    const U = { uM: { value: new Float32Array(M.length) }, uSkin: col(c.skin), uKit: col(c.kit), uDark: col(c.dark), uHair: col(c.hair), uLip: col(c.lip), uIris: col(c.iris), uBand: col(c.band), uBeardC: col(c.beardColor || c.hair), uCrop: { value: c.crop ? 1 : 0 }, uTat: { value: c.tattoos ? 1 : 0 }, uInk: { value: inkMap(T, c.tattoos) },
      uClothL: M3(), uClothR: M3(), uSway: M3(), uTime: { value: 0 }, uPx: { value: .001 }, uSun: { value: new T.Vector3(-1.6, 4.2, 2.6).normalize() } };
    const HEAD = 'attribute vec3 rest,za;attribute float zb;varying vec3 vR,vA;varying float vB;\n' + SKIN;
    const build = (name, m, cloth, frag) => { // lit material and matching shadow material that skin the same way
      const vert = s => { s.vertexShader = HEAD + (cloth ? DRAPE : '') + s.vertexShader.replace('#include <beginnormal_vertex>', 'bones();vec3 objectNormal=turn(normal);').replace('#include <begin_vertex>', `bones();vR=rest*100.;vA=za;vB=zb;vec3 transformed=${cloth ? 'drape(position,turn(normal),vR)' : 'at(position)'};`); Object.assign(s.uniforms, U); };
      m.onBeforeCompile = s => { vert(s); s.fragmentShader = frag(s.fragmentShader); }; m.customProgramCacheKey = () => name;
      const d = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, side: T.DoubleSide }); d.onBeforeCompile = s => { vert(s); if (cloth) s.fragmentShader = 'varying vec3 vA;\n' + s.fragmentShader.replace('void main() {', 'void main() {if(vA.y<0.)discard;'); }; d.customProgramCacheKey = () => name + '-depth'; return d;
    };
    const DECL = 'varying vec3 vR,vA;varying float vB;uniform vec3 uSkin,uKit,uDark,uHair,uLip,uIris,uBand,uBeardC;uniform float uCrop,uTat;uniform sampler2D uInk;\n';
    // light that has travelled through skin: a soft red band where light turns to shade
    const GLOW = `#include <lights_fragment_end>
      #if NUM_DIR_LIGHTS > 0
      { float nl=dot(normal,directionalLights[0].direction); reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(.34,.07,.035)*smoothstep(-.4,.08,nl)*(1.-smoothstep(.08,.55,nl))*glow; }
      #endif`;
    const skinMat = new T.MeshStandardMaterial({ roughness: .5, metalness: 0, envMap: env, envMapIntensity: .5 });
    const skinDepth = build('skin', skinMat, false, f => DECL + f.replace('void main() {', NOISE + `
      float form(vec3 q){ // muscle relief, in centimetres
        float ax=abs(q.x),h=0.; if(q.y<94.||q.y>151.||ax>19.) { if(ax>19.){float v=abs(noise(q*vec3(.32,.5,.32))-.5); h+=.035*smoothstep(.09,0.,v)*smoothstep(33.,38.,ax)*smoothstep(52.,46.,ax);} return h; }
        if(q.z>0.){
          float low=125.4+.045*(ax-7.)*(ax-7.); h+=1.05*smoothstep(-1.1,1.6,q.y-low)*(1.-smoothstep(134.,145.,q.y))*smoothstep(.1,2.4,ax)*(1.-smoothstep(14.,18.,ax));
          float belly=smoothstep(97.,101.,q.y)*(1.-smoothstep(122.,126.,q.y)), side=smoothstep(8.2,6.4,ax+.06*(118.-q.y)); h+=belly*(.5*side-.42*bell(ax,.9));
          float yy=q.y+.12*ax+.35*sin(q.x*.9+1.); h-=belly*side*.3*(bell(yy-121.6,1.)+bell(yy-116.2,1.)+.8*bell(yy-110.4,1.1));
          h+=.17*sin((q.y+ax*.95)*1.25)*smoothstep(9.,11.,ax)*(1.-smoothstep(15.,17.,ax))*smoothstep(111.,115.,q.y)*(1.-smoothstep(124.,128.,q.y));
          h-=.28*bell((q.y-98.)-(ax-5.)*1.15,.95)*smoothstep(4.,6.,ax)*(1.-smoothstep(13.,15.,ax));
          h+=.4*bell(q.y-(143.2+ax*.07),.85)*smoothstep(2.,4.,ax)*(1.-smoothstep(14.,17.,ax));
        } else {
          h-=.85*bell(ax,1.2)*(1.-smoothstep(140.,146.,q.y)); h+=.6*bell(ax-3.6,2.3)*(1.-smoothstep(116.,128.,q.y));
          h+=.6*bell(length(vec2(ax-9.5,(q.y-132.)*.75)),4.2); h-=.35*bell((q.y-124.)-(ax-6.)*.9,1.2)*smoothstep(3.,6.,ax);
        } return h; }
      void main() {`).replace('vec4 diffuseColor = vec4( diffuse, opacity );', `
        vec3 q=vR,k=uSkin; float ax=abs(q.x),isHead=step(148.,q.y)*step(ax,12.),rough=.5,glow=1.,h=form(q),far=fwidth(q.x)+fwidth(q.y)+fwidth(q.z);
        k*=.86+.28*noise(q*.42); k=mix(k,k*vec3(1.08,.86,.82),.5*smoothstep(.45,.8,noise(q*.23+4.))); k*=1.-.1*noise(q*3.1)*smoothstep(1.2,.2,far); // uneven, living colour
        float flush=isHead*(bell(length(vec2(ax-4.6,(q.y-158.8))),2.2)*.6+bell(length(vec2(ax,q.y-158.4)),1.7)*.7+smoothstep(7.8,8.8,ax)); flush+=smoothstep(56.,60.,ax)*.6; k=mix(k,k*vec3(1.12,.72,.66),clamp(flush,0.,1.)*.7);
        k*=1.-.16*smoothstep(.72,.86,noise(q*2.3+9.))*uTat; // freckles
        float nip=length(vec2(ax-9.6,q.y-128.6))+step(q.z,0.)*9.; k=mix(k,k*vec3(.62,.4,.36),1.-smoothstep(.85,1.3,nip)); h+=.25*bell(nip,.35);
        float navel=length(vec2(q.x,(q.y-106.2)*.8))+step(q.z,0.)*9.; k*=1.-.7*bell(navel,.6); h-=.5*bell(navel,.8);
        { vec3 e=q-vec3(34.79,122.92,-1.85),d=vec3(.7143,-.4313,.5510); float t=dot(e,d)/26.87,w=dot(e,vec3(.5168,.8561,0.));
          vec2 uv=vec2(-1.); if(ax<17.5&&q.y<150.&&q.y>95.) uv=vec2((q.z>1.?144.:432.)+q.x*8.,(152.-q.y)*8.); else if(q.x>30.&&t>0.&&t<.95) uv=vec2(704.+w*15.,t*256.);
          vec3 mk=texture2D(uInk,vec2(uv.x/1024.,1.-uv.y/512.)).rgb*step(0.,uv.x)*uTat; k=mix(k,k*.03+vec3(.006,.009,.012),mk.r*.94); k=mix(k,k*.15+vec3(.24,.012,.01),mk.b*.85*(1.-mk.r)); }
        float lips=1.-length(vec2(q.x/2.5,(q.y-156.1)/.75)); k=mix(k,uLip*(.9+.3*noise(vec3(q.x*6.,q.y*1.5,1.))),isHead*smoothstep(-.12,.3,lips)*step(9.,q.z)*.8); rough=mix(rough,.36,isHead*smoothstep(0.,.3,lips)); k*=1.-isHead*step(9.,q.z)*.6*bell(q.y-156.12-.05*cos(q.x*2.),.1)*step(ax,2.3);
        // scalp and beard shadow under the hair strands
        float speck=.8+.25*noise(q*7.),beard=min(min(157.3+clamp(ax-3.4,0.,2.2)*.35+clamp(ax-5.4,0.,2.5)*1.3-q.y,q.z-2.2),q.y-149.-max(0.,9.5-q.z)*.72); beard=min(beard,-lips*2.); beard=min(beard,max(157.3-q.y,ax-1.1));
        float shade=smoothstep(-.7,.7,beard)*(1.-(.35+.3*uCrop)*smoothstep(156.,156.9,q.y)*(1.-smoothstep(2.4,3.8,ax)));
        float crop=min(min(q.y-159.,4.3+max(0.,q.y-165.)*.35-q.z),max(q.y-164.3,7.6-ax)); crop=max(crop,min(min(q.y-158.,5.-q.z),min(q.z-2.6,ax-5.5)))-step(ax,5.)*9.;
        float sides=.55*smoothstep(158.5,166.5,q.y)*step(5.5,ax)*(1.-smoothstep(3.6,4.6,q.z)),scalp=max(smoothstep(-.6,.6,vB),max(sides,uCrop*smoothstep(-.6,.5,crop)));
        k=mix(k,mix(uSkin,uBeardC,.9)*.75,isHead*shade*.92*speck); k=mix(k,mix(uSkin,uHair,.97)*.8,isHead*min(1.,scalp*1.1)*speck); rough=mix(rough,.72,isHead*max(scalp,shade)); glow*=1.-isHead*max(scalp,shade); 
        float brow=q.y-(164.75+.3*(1.-pow((ax-3.6)/2.2,2.))); k=mix(k,uHair*.8,isHead*.6*bell(brow,.42)*smoothstep(2.4,1.7,abs(ax-3.6))*step(6.,q.z));
        // eyes: wet white, ringed iris, pupil, lashes
        float ex=ax-3.25,ey=q.y-162.42,lid=.62*(1.-pow(ex/1.6,2.)),low=.5*(1.-pow(ex/1.6,2.)),inEye=isHead*step(5.,q.z)*step(abs(ex),1.6),open=inEye*smoothstep(-.05,.05,min(lid-ey,ey+low)),r=length(vec2(ex,ey-.05));
        k=mix(k,k*.5,inEye*bell(ey-lid-.32,.22)*.6); k=mix(k,k*vec3(.75,.5,.46),inEye*bell(ey+low+.1,.16)*.8);
        vec3 eye=vec3(.56,.51,.47)*(1.-.35*smoothstep(.9,1.6,abs(ex)))*(1.-.6*smoothstep(.25,0.,lid-ey)); vec3 iris=uIris*(.6+.9*noise(vec3(atan(ey,ex)*5.,r*2.,3.)))*(1.-.75*smoothstep(.42,.6,r));
        eye=mix(eye,iris,smoothstep(.64,.56,r)); eye=mix(eye,vec3(.004),smoothstep(.27,.21,r)); eye+=vec3(.8)*smoothstep(.13,.06,length(vec2(q.x-sign(q.x)*3.25+.2,ey-.24))); k=mix(k,eye,open); rough=mix(rough,.12,open); glow*=1.-open;
        k=mix(k,vec3(.012,.008,.006),inEye*bell(ey-lid,.09)*.95); k=mix(k,k*.5,inEye*bell(ey+low,.07)*.6);
        k=mix(k,uKit*.8,on(vA.y-1.)); // never let skin show through the shorts
        float glove=on(vA.z); k=mix(k,uDark*(.75+.5*noise(q*1.3)),glove); rough=mix(rough,.42+.15*noise(q*4.),glove); glow*=1.-glove; h+=glove*(.12*noise(q*1.1)+.03*noise(q*9.)-.12*bell(vA.z-.7,.12)); k*=1.-.45*glove*bell(vA.z-.7,.1);
        k*=1.-.3*smoothstep(.0,-1.,h)*step(ax,19.); rough+=.12*(noise(q*1.7)-.5)-.07*bell(q.y-163.,8.)*isHead*(1.-max(scalp,shade)); // sweat catches the light unevenly
        h+=((noise(q*8.)-.5)*.022+(noise(q*3.3)-.5)*.03)*smoothstep(.45,.08,far)*(1.-open);
        vec4 diffuseColor=vec4(k,opacity);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(rough,.08,1.);').replace('#include <normal_fragment_maps>', 'normal=bump(normal,h);').replace('#include <lights_fragment_end>', GLOW));

    const I = [], Y = i => za[i * 3 + 1]; for (let t = 0; t < S.I.length; t += 3) if (Math.max(Y(S.I[t]), Y(S.I[t + 1]), Y(S.I[t + 2])) > 0) I.push(S.I[t], S.I[t + 1], S.I[t + 2]);
    const cg = fill(new T.BufferGeometry()); cg.setIndex(sizeOf(Uint32Array.from(I), 1));
    const clothMat = new T.MeshStandardMaterial({ roughness: .86, metalness: 0, side: T.DoubleSide, envMap: env, envMapIntensity: .45 });
    const clothDepth = build('cloth', clothMat, true, f => DECL + 'uniform vec3 uClothL,uClothR;\n' + f.replace('void main() {', NOISE + 'void main() {').replace('vec4 diffuseColor = vec4( diffuse, opacity );', `
        if(vA.y<0.)discard; vec3 q=vR,k=uKit; float ax=abs(q.x),far=fwidth(q.x)+fwidth(q.y)+fwidth(q.z),band=on(q.y-97.4); vec3 lag=q.x>0.?uClothL:uClothR;
        float low=smoothstep(98.,70.,q.y),a=noise(vec3(q.x*.24,q.y*.075+ax*.07,q.z*.24)+lag*9.),b=noise(vec3(q.x*.36+7.,q.y*.15-ax*.12,q.z*.36)-lag*12.); // folds shift as the cloth swings
        float ra=a*2.-1.,rb=b*2.-1.,h=exp(-ra*ra*5.)*1.05*(.35+.65*low)+exp(-rb*rb*5.)*.4; h*=1.-band;
        float panel=on(1.9-abs(q.z+1.+(q.y-80.)*.04))*step(8.,ax)*(1.-band); k=mix(k,uBand,panel*.92); k*=1.-.4*bell(abs(q.z+1.+(q.y-80.)*.04)-1.9,.12)*step(8.,ax);
        k=mix(k,uBand,band); h+=band*.1*sin(q.y*9.)*smoothstep(.5,.1,far); k*=1.-.45*bell(q.y-97.4,.16); k*=1.-.35*bell(vA.y-1.6,.1)*step(.35,fract((q.x+q.z)*1.6)); h-=.15*bell(vA.y-1.6,.25);
        float weave=smoothstep(.12,.03,far); k*=.9+.2*noise(q*.8)-.12*weave*step(.5,fract(q.y*7.)); h+=.006*weave*(sin(q.y*44.)+sin((q.x+q.z)*44.)); k*=.8+.2*smoothstep(.1,.9,h); if(!gl_FrontFacing)k*=.3;
        vec4 diffuseColor=vec4(k,opacity);`).replace('#include <normal_fragment_maps>', 'normal=bump(normal,h);'));

    /* ---------- hair: every strand is a thin tapering ribbon rooted in the skin ---------- */
    const hairs = (() => {
      let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, light = Math.min(innerWidth, innerHeight) < 600 ? .5 : 1, out = { root: [], dir: [], curl: [], dat: [], tint: [], nrm: [], bi: [], bw: [], idx: [] };
      const grow = (keep, want, style) => { // scatter strands over the triangles that pass, in proportion to their area
        const tri = [], cum = []; let area = 0;
        for (let t = 0; t < S.I.length; t += 3) { const v = [S.I[t] * 3, S.I[t + 1] * 3, S.I[t + 2] * 3]; if (!v.every(i => keep(Math.abs(flat[i]) * 100, flat[i + 1] * 100, flat[i + 2] * 100))) continue; const p = v.map(i => [base[i], base[i + 1], base[i + 2]]); area += V.len(V.cross(V.sub(p[1], p[0]), V.sub(p[2], p[0]))); tri.push(t); cum.push(area); }
        for (let s = 0; s < want * light; s++) {
          const r = rnd() * area; let lo = 0, hi = cum.length - 1; while (lo < hi) { const m = lo + hi >> 1; if (cum[m] < r) lo = m + 1; else hi = m; }
          let u = rnd(), v = rnd(); if (u + v > 1) { u = 1 - u; v = 1 - v; } const w = [1 - u - v, u, v], ids = [S.I[tri[lo]], S.I[tri[lo] + 1], S.I[tri[lo] + 2]], mixed = (A, k) => { const o = Array(k).fill(0); ids.forEach((i, j) => { for (let q = 0; q < k; q++) o[q] += A[i * k + q] * w[j]; }); return o; };
          const f = mixed(flat, 3).map(x => x * 100), st = style(Math.abs(f[0]), f[1], f[2], mixed(zb, 1)[0], Math.sign(f[0]) || 1); if (!st || rnd() > st.p) continue;
          const N = V.norm(mixed(normals, 3)), P = mixed(base, 3), j = () => (rnd() - .5) * (st.mess || .4), dir = V.norm(V.add(V.add(V.mul(N, st.up), st.lie), [j(), j(), j()])), curl = V.add(st.fall || [0, 0, 0], [j() * .8, j() * .8, j() * .8]), best = ids[w.indexOf(Math.max(...w))], len = st.len * (.65 + .6 * rnd()) / 100, shade = .7 + .6 * rnd(), at0 = out.root.length / 3;
          for (const [t, side] of [[0, -1], [0, 1], [.5, -1], [.5, 1], [1, 0]]) { out.root.push(...P); out.dir.push(...dir); out.curl.push(...curl); out.nrm.push(...N); out.dat.push(t, side, len, st.wide || 1); out.tint.push(st.beard ? 1 : st.soft ? 2 : 0, shade); for (let k = 0; k < 4; k++) { out.bi.push(S.B[best * 4 + k]); out.bw.push(S.W[best * 4 + k]); } }
          out.idx.push(at0, at0 + 1, at0 + 2, at0 + 1, at0 + 3, at0 + 2, at0 + 2, at0 + 3, at0 + 4);
        }
      };
      const head = (ax, y) => y > 148 && ax < 12, soft = v => step01(-.5, .7, v), lipAt = (ax, y) => 1 - Math.hypot(ax / 2.5, (y - 156.1) / .75);
      grow((ax, y, z) => head(ax, y) && y > 157 && !(z > 8 && y < 165), c.crop ? 26000 : 20000, (ax, y, z, top, sx) => { // scalp
        const crown = soft(top); if (c.crop) { let v = Math.min(y - 159, 4.3 + Math.max(0, y - 165) * .35 - z, Math.max(y - 164.3, 7.6 - ax)); v = Math.max(v, Math.min(y - 158, 5 - z, z - 2.6, ax - 5.5)); const p = Math.max(crown, ax > 5 ? soft(v) : 0); return p > .02 && { p, len: .4 + .4 * step01(163, 171, y), up: .55, lie: [sx * .1, -.4, .5 * step01(166, 172, y)], mess: .45, wide: 1.1 }; }
        const side = .8 * step01(158.5, 166.5, y) * (ax > 5.5 && z < 4.4 ? 1 : 0), p = Math.max(crown, side); if (p < .02) return null; const long = crown * step01(167, 171, y);
        return { p, len: .3 + .5 * step01(162, 168, y) + 2.9 * long, up: long > .3 ? .75 : .8, lie: [sx * .12 * long, long > .3 ? .15 : -.4, long > .3 ? -.75 : -.1], fall: [0, -.25 * long, -.35 * long], mess: .35, wide: 1.1 }; });
      grow((ax, y, z) => head(ax, y) && y < 167 && z > 1, 15000, (ax, y, z) => { // beard and moustache
        let v = Math.min(157.3 + clamp01((ax - 3.4) / 2.2) * .77 + clamp01((ax - 5.4) / 2.5) * 3.25 - y, z - 2.2, y - 149 - Math.max(0, 9.5 - z) * .72, -lipAt(ax, y) * 2.5); v = Math.min(v, Math.max(157.3 - y, ax - 1.1)); const tash = step01(155.9, 156.8, y) * (1 - step01(2.4, 3.8, ax)), p = soft(v) * (1 - (c.crop ? .55 : .25) * tash); if (p < .02) return null;
        const chin = step01(156, 151, y) * step01(4, 9, z); return { p, beard: 1, len: tash > .4 ? .42 : (.45 + .75 * chin) * (.75 + .25 * c.beard), up: tash > .4 ? .35 : .55, lie: [0, -.75, .12 * chin], fall: [0, -.35, tash > .4 ? 0 : -.12], mess: .75, wide: 1.15 }; });
      grow((ax, y, z) => head(ax, y) && y > 163.4 && y < 166.5 && z > 6 && ax < 6.6, 1500, (ax, y, z, top, sx) => { const v = y - (164.75 + .3 * (1 - ((ax - 3.6) / 2.2) ** 2)); return { p: Math.exp(-((v / .3) ** 2)) * step01(2.5, 1.9, Math.abs(ax - 3.6)), len: .75, up: .22, lie: [sx * .9, ax < 2.6 ? .4 : -.08, 0], mess: .12, wide: .5 }; });
      grow((ax, y, z) => y > 97 && y < 146 && ax < 14 && z > 2, c.crop ? 2600 : 0, (ax, y) => ({ p: Math.max(step01(12, 3, ax) * step01(121, 128, y) * step01(144, 137, y), .7 * Math.exp(-((ax / 1.7) ** 2)) * step01(126, 120, y)), len: .95, up: .12, lie: [0, -.6, 0], fall: [0, -.2, 0], mess: 1.6, wide: .3, soft: 1 })); // chest
      const q = new T.BufferGeometry(), put = (k, a, s) => q.setAttribute(k, new T.BufferAttribute(Float32Array.from(a), s)); put('position', out.root, 3); put('dir', out.dir, 3); put('curl', out.curl, 3); put('nrm', out.nrm, 3); put('dat', out.dat, 4); put('tint', out.tint, 2); put('bi', out.bi, 4); put('bw', out.bw, 4); q.setIndex(new T.BufferAttribute(Uint32Array.from(out.idx), 1)); return q;
    })();
    const hairMat = new T.ShaderMaterial({ uniforms: U, side: T.DoubleSide,
      vertexShader: SKIN + `attribute vec3 dir,curl,nrm;attribute vec4 dat;attribute vec2 tint;uniform vec3 uSway;uniform float uPx;varying vec3 vT,vN,vP;varying vec3 vI;
        void main(){bones();float t=dat.x,len=dat.z;vec3 d=turn(dir),n=turn(nrm),bend=vec3(dot(R0.xyz,curl),dot(R1.xyz,curl),dot(R2.xyz,curl))+uSway*step(1.4,position.y)+vec3(0.,-9.,0.)*len; // sway and gravity act more on long hair
          vec3 w=at(position)+(d*t+bend*t*t)*len; float under=min(0.,dot(w-at(position),n)-.0008*t); w-=n*under; vec3 tan=normalize(d+2.*bend*t);
          vec4 mv=viewMatrix*vec4(w,1.); vec3 vt=normalize((viewMatrix*vec4(tan,0.)).xyz); vec2 s=vec2(vt.y,-vt.x); s/=max(length(s),.05); mv.xy+=s*dat.y*max(.00022*dat.w,-mv.z*uPx*.42*min(1.,dat.w+.25))*(1.-t*.6);
          vT=vt; vN=(viewMatrix*vec4(n,0.)).xyz; vP=mv.xyz; vI=vec3(t,tint); gl_Position=projectionMatrix*mv;}`,
      fragmentShader: `uniform vec3 uHair,uBeardC,uSun,uSkin;varying vec3 vT,vN,vP;varying vec3 vI;
        void main(){vec3 T=normalize(vT),L=normalize((viewMatrix*vec4(uSun,0.)).xyz),E=normalize(-vP),H=normalize(L+E);float tl=dot(T,L),th=dot(T,H),face=smoothstep(-.35,.7,dot(normalize(vN),L));
          vec3 k=mix(uHair,uBeardC,min(vI.y,1.))*vI.z*(.55+.75*vI.x);if(vI.y>1.5)k=mix(uSkin*.5,uHair*2.,.45);vec3 c=k*(.5+2.1*sqrt(max(0.,1.-tl*tl))*face)+(k*.8+.012)*face*pow(max(0.,1.-th*th),45.)*1.3;
          gl_FragColor=vec4(c,1.);
          #include <tonemapping_fragment>
          #include <encodings_fragment>
        }` });

    const root = new T.Group(), add = (geo, m, depth, order) => { const o = new T.Mesh(geo, m); o.frustumCulled = false; o.receiveShadow = !!depth; if (depth) { o.castShadow = true; o.customDepthMaterial = depth; } root.add(o); return o; };
    add(g, skinMat, skinDepth); add(cg, clothMat, clothDepth); add(hairs, hairMat); scene.add(root);

    /* ---------- physics: a damped spring trails each moving part; the lag bends hair and swings cloth ---------- */
    const spring = (k, d, max) => { let at = null, v = [0, 0, 0]; return { reset(p) { at = p.slice(); v = [0, 0, 0]; }, run(p, dt) { if (!at || V.len(V.sub(p, at)) > .6) this.reset(p); for (let left = dt; left > 0; left -= .006) { const h = Math.min(left, .006); v = V.add(v, V.mul(V.sub(V.mul(V.sub(p, at), k), V.mul(v, d)), h)); at = V.mad(at, v, h); } const lag = V.sub(at, p), l = V.len(lag); return l > max ? V.mul(lag, max / l) : lag; } }; };
    const sHair = spring(260, 15, .09), sL = spring(170, 12, .07), sR = spring(170, 12, .07); let seen, last = 0;
    return { root, pose(J, view, height) {
      bones(J); U.uM.value.set(M); U.uPx.value = .4617 / Math.max(1, height || 400);
      const now = performance.now(), dt = (now - last) / 1000, tip = V.mad(J.head, J.hu, .12); last = now; if (view !== seen || dt > .12) { seen = view; for (const [s, p] of [[sHair, tip], [sL, J.lthigh], [sR, J.rthigh]]) s.reset(p); }
      U.uTime.value = now / 1000 % 1000; U.uSway.value.set(...V.mul(sHair.run(tip, Math.min(dt, .12)), 11)); U.uClothL.value.set(...sL.run(J.lthigh, Math.min(dt, .12))); U.uClothR.value.set(...sR.run(J.rthigh, Math.min(dt, .12)));
    } };
  }
  return { make };
})();
