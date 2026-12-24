/* Realistic body: skins the Momentum Human Rig mesh onto the joints that rig.js solves.
   Skinning runs on the graphics card. Skin, hair strands and cloth shorts are separate layers on one skeleton. */
const Body = (() => {
  const D = window.BODY, V = Rig.V; if (!D) return null;
  const raw = Uint8Array.from(atob(D.b64), c => c.charCodeAt(0)).buffer, n = D.n; let o = 0;
  const take = (T, k) => { const a = new T(raw, o, k); o += k * T.BYTES_PER_ELEMENT; return a; };
  const pos = [take(Int16Array, n * 3), take(Int16Array, n * 3)], zone = take(Int16Array, n * 6), face = take(Uint16Array, D.f * 3), bi = take(Uint8Array, n * 4), bw = take(Uint8Array, n * 4);
  // the mesh was made with half-open hands: these offsets close each one into a fist, and a pose picks anything in between
  const shut = new Float32Array(n * 3); if (D.fist) { const k = D.fist.n, r = Uint8Array.from(atob(D.fist.b64), c => c.charCodeAt(0)).buffer, id = new Uint16Array(r, 0, k), d = new DataView(r, k * 2); for (let i = 0; i < k; i++) for (let c = 0; c < 3; c++) shut[id[i] * 3 + c] = d.getInt16((i * 3 + c) * 2, true) / 10000; }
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
    const WORLD = [[1, 0, 0], UP, F], chest = frame(J.up, J.cf), root = V.lerp(J.lhip, J.rhip, .5);
    
    const top = R.c_neck[1], bot = mid[1], L = V.len(sub(J.neck, root)), bow = Math.min(.1, Math.max(0, (top - bot - L) * .8));
    // the back rounds when the knees come up or the shoulders come forward, and arches when the hips drive through
    const fold = ['l', 'r'].reduce((s, q) => s + V.dot(V.norm(sub(J[q + 'k'], J[q + 'hip'])), J.pf), 0) / 2, reach = (V.dot(V.norm(sub(J.lw, J.ls)), J.cf) + V.dot(V.norm(sub(J.rw, J.rs)), J.cf)) / 2, nod = V.dot(V.ortho(J.hu, J.cr || F), J.cf);
    const round = Math.max(-.035, Math.min(.085, .004 + .042 * fold + .012 * Math.max(0, reach) + .03 * Math.max(0, nod) + bow * .6)), lean = V.dot(J.hu, J.cr) * .035;
    const at = t => V.mad(V.mad(V.lerp(root, J.neck, t), V.ortho(V.lerp(J.pf, J.cf, t), J.up), -round * Math.sin(Math.PI * t) * (.6 + .8 * t * 1)), J.cr, -lean * Math.sin(Math.PI * t));
    const pel = frame(V.lerp(J.up, V.norm(sub(at(.15), at(0))), .7), J.pf); put('pelvis', pel, root, WORLD, mid);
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
    const cv = document.createElement('canvas'); cv.width = 2048; cv.height = 1024; const g = cv.getContext('2d'); g.scale(2, 2); g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 512); g.lineCap = g.lineJoin = 'round';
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
    at(144, 136, () => { // crowned gorilla between two spiked wings, with red ink (blue channel) behind it
      g.scale(1.42, 1.28);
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
    g.fillStyle = '#f00'; g.font = '700 29px Rockwell, "Roboto Slab", Georgia, serif'; g.textAlign = 'center'; [...'McGREGOR'].forEach((ch, i) => { const q = (i - 3.5) / 3.5; g.save(); g.translate(144 + q * 72, 284 + q * q * 14); g.rotate(q * .36); g.fillText(ch, 0, 0); g.restore(); });
    at(144, 106.5, () => { // tiger, face on
      g.scale(1.25, 1.2);
      both(() => {
        line('M0 -34Q20 -36 27 -24Q39 -8 32 8Q30 22 16 30Q8 36 0 36', 2.6); fill('M17 -32Q28 -44 37 -32Q38 -22 29 -18Z'); fill('M22 -30Q28 -36 32 -30Q32 -25 28 -23Z', '#000');
        for (const d of ['M0 -33V-22', 'M5 -32L4 -20', 'M12 -31L9 -19', 'M31 -10L21 -8', 'M34 0L23 0', 'M32 10L22 7', 'M27 19L19 14', 'M20 26L15 20', 'M18 -26L15 -18']) line(d, 3.4);
        fill('M6 -11Q14 -17 20 -10Q14 -5 7 -7Z'); fill('M12 -11h3v3h-3Z', '#000'); line('M5 -15Q13 -20 21 -14', 2.4); line('M5 -4Q6 4 7 9', 2); line('M0 18Q6 23 12 18', 2.4); for (const y of [13, 16, 19]) fill(`M9 ${y}h1.6v1.6h-1.6Z`);
      });
      fill('M-7 8H7Q5 14 0 15Q-5 14 -7 8Z'); line('M0 15V19', 2.4);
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
      if (made) return made; const P = Array.from(pos[1], v => v / 10000), N = vertexNormals(P, face), P2 = P.map((v, i) => v + shut[i]), N2 = vertexNormals(P2, face), Z = [], B = Array.from(bi), W = Array.from(bw, v => v / 255), I = [], mids = new Map();
      for (let i = 0; i < n; i++) Z.push(zone[i * 6] / 100, zone[i * 6 + 1] / 100, zone[i * 6 + 2] / 100, zone[i * 6 + 3] / 100);
      const middle = (a, b) => {
        const key = a < b ? a * 65536 + b : b * 65536 + a; if (mids.has(key)) return mids.get(key); const id = P.length / 3;
        for (const [P0, N0] of [[P, N], [P2, N2]]) { const m = [0, 1, 2].map(k => (P0[a * 3 + k] + P0[b * 3 + k]) / 2), q = [0, 0, 0];
          for (const v of [a, b]) { let d = 0; for (let k = 0; k < 3; k++) d += (m[k] - P0[v * 3 + k]) * N0[v * 3 + k]; for (let k = 0; k < 3; k++) q[k] += (m[k] - d * N0[v * 3 + k]) / 2; }
          for (let k = 0; k < 3; k++) P0.push(m[k] * .35 + q[k] * .65); }
        for (let k = 0; k < 4; k++) Z.push((Z[a * 4 + k] + Z[b * 4 + k]) / 2);
        const w = new Map(); for (const v of [a, b]) for (let k = 0; k < 4; k++) if (W[v * 4 + k]) w.set(B[v * 4 + k], (w.get(B[v * 4 + k]) || 0) + W[v * 4 + k]);
        const top = [...w].sort((x, y) => y[1] - x[1]).slice(0, 4), sum = top.reduce((s, x) => s + x[1], 0); for (let k = 0; k < 4; k++) { B.push(top[k] ? top[k][0] : 0); W.push(top[k] ? top[k][1] / sum : 0); }
        mids.set(key, id); return id;
      };
      for (let t = 0; t < face.length; t += 3) { const [a, b, c] = [face[t], face[t + 1], face[t + 2]], d = middle(a, b), e = middle(b, c), f = middle(c, a); I.push(a, d, f, d, b, e, f, e, c, d, e, f); }
      return made = { P: Float32Array.from(P), G: Float32Array.from(P2, (v, i) => v - P[i]), Z: Float32Array.from(Z), B: Float32Array.from(B), W: Float32Array.from(W), I: Uint32Array.from(I) };
    };
  })();

  /* ---------- shaders ---------- */
  const SKIN = `attribute vec4 bi,bw;uniform float uBreath;
    float swell(vec3 r){float ax=abs(r.x),f=smoothstep(-4.,7.,r.z);return uBreath*.01*((.35+.5*f)*smoothstep(119.,130.,r.y)*(1.-smoothstep(136.,146.,r.y))*(1.-smoothstep(13.,17.,ax))+.75*f*smoothstep(100.,108.,r.y)*(1.-smoothstep(114.,122.,r.y))*(1.-smoothstep(9.,14.,ax)));} // the chest and belly fill with each breath, in centimetres
    uniform vec4 uM[${D.seg.length * 3}];vec4 R0,R1,R2;
    void bones(){R0=R1=R2=vec4(0.);for(int k=0;k<4;k++){int q=int(bi[k]+.5)*3;float w=bw[k];R0+=w*uM[q];R1+=w*uM[q+1];R2+=w*uM[q+2];}}
    vec3 at(vec3 p){return vec3(dot(R0,vec4(p,1.)),dot(R1,vec4(p,1.)),dot(R2,vec4(p,1.)));}
    vec3 turn(vec3 v){return normalize(vec3(dot(R0.xyz,v),dot(R1.xyz,v),dot(R2.xyz,v))+1e-6);}\n`;
  const NOISE = `float hash(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
    float noise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}
    float on(float v){float w=fwidth(v)*.7+1e-4;return smoothstep(-w,w,v);}
    float bell(float v,float w){return exp(-v*v/(w*w));}
    vec3 bump(vec3 N,float h){vec3 s=-vViewPosition,sx=dFdx(s),sy=dFdy(s),a=cross(sy,N),b=cross(N,sx);float d=dot(sx,a);d*=float(gl_FrontFacing)*2.-1.;return normalize(abs(d)*N-sign(d)*(dFdx(h)*a+dFdy(h)*b)*.01);}\n`;
  /* ---------- faces: everything here is measured in centimetres on the resting head, eyes at y 162.4 ---------- */
  const gap = (v, w) => Math.exp(-((v / w) ** 2));
  function sculpt(c, base, a, x, y, z, ax) {
    const f = c.face, sx = Math.sign(x) || 1; let dx = 0, dy = 0, dz = 0; const front = clamp01((z - 4) / 4);
    const eye = gap(ax - 3.3, 2.1) * gap(y - 162.5, 1.5) * front; dy += (162.42 - y) * f.squint * eye; dz -= .22 * f.brow * gap(ax - 3.1, 1.7) * gap(y - 163.35, .8) * front; // hooded lids in deep sockets
    const ridge = gap(y - 164.7, 1.25) * clamp01((7.2 - ax) / 1.6) * front; dy -= .85 * f.brow * ridge; dz += .42 * f.brow * ridge * (1 - .45 * gap(ax, 1)); // low, heavy brow
    const nose = clamp01((2.9 - ax) / 1.1) * clamp01((z - 11.6) / 1.4), tip = gap(y - 158.7, 1.5) * nose, bridge = gap(y - 162, 2.1) * clamp01((2.1 - ax) / 1.1) * front; // long straight nose
    dy -= f.noseLong * tip; dz += f.noseOut * bridge - .12 * tip; dx += ax * (f.noseWide * tip + f.bridge * bridge);
    const lips = gap(y - 156.1, 1.25) * clamp01((3.4 - ax) / 1) * front; dy += (156.12 - y) * f.lips * lips; dz -= .16 * lips; dx += ax * f.mouth * lips;
    dx += f.cheekbone * gap(y - 160.3, 1.4) * gap(ax - 6.3, 1.5) * front; const hollow = gap(y - 156.4, 2.2) * gap(ax - 5.4, 1.7) * front; dx -= f.hollow * hollow; dz -= f.hollow * .6 * hollow;
    dx += ax * f.jaw * gap(y - 152.6, 2.6) * clamp01((ax - 2.5) / 2) * clamp01((z + 1) / 3); const chin = gap(y - 151.6, 1.8) * clamp01((3.6 - ax) / 2) * front; dz += f.chin * chin; dy -= f.chin * .5 * chin;
    dx += ax * f.skull * clamp01((y - 163) / 3) * clamp01((172 - y) / 3);
    const ear = clamp01((ax - 7.5) / .8) * clamp01((y - 155.5) / 1.5) * clamp01((166.5 - y) / 1.5) * clamp01((z + .5) / 1.5) * clamp01((7.5 - z) / 1.5); dx += c.ears * ear * (.6 + .5 * clamp01((4.5 - z) / 3)); dy += (y - 160.8) * .12 * c.ears * ear;
    base[a] += sx * dx * .01; base[a + 1] += dy * .01; base[a + 2] += dz * .01;
  }
  const pathAt = (P, v) => { if (v <= P[0][0]) return P[0][1]; for (let i = 1; i < P.length; i++) if (v <= P[i][0]) return P[i - 1][1] + (P[i][1] - P[i - 1][1]) * (v - P[i - 1][0]) / (P[i][0] - P[i - 1][0]); return P[P.length - 1][1]; };
  // signed distances (positive inside): scalp hair, beard, moustache
  function growth(c, x, y, z) {
    const ax = Math.abs(x), g = c.grow; if (y < 147 || ax > 12) return [-9, -9, -9];
    const over = y - g.line - .35 * Math.cos(ax * 1.1) * g.peak, out = ax - pathAt(g.temple, y), blend = clamp01(1 - Math.abs(over - out) / 2.4), crown = Math.max(Math.max(over, out) + blend * blend * (c.crop ? .6 : 0), 2.2 - z), low = z > 3 ? 159 : z > -2 ? 158.6 - (3 - z) * .1 : 157.9 - Math.min(1.4, (-2 - z) * .35);
    let hair = Math.min(crown, y - low); const ear = ax > 7.2 ? Math.max(Math.hypot(z - 2.7, (y - 160) * .8) - 2.6, -9) - (ax > 8.3 && z > -1.5 && y > 155 && y < 165.5 ? 3 : 0) : 9; hair = Math.min(hair, ear); // clear of the ear
    let beard = Math.min(pathAt(g.cheek, ax) - y, z - 1.6 - Math.max(0, y - 157) * .25, y - 148.9 - Math.max(0, 9.4 - z) * .7); beard = Math.min(beard, ear, z - 3 + (158 - y) * .3);
    const tash = Math.min(157.55 - y - Math.max(0, .5 - ax) * .5 - Math.max(0, ax - 1.5) * .5, y - 156.2, 3.5 - ax, z - 8), side = Math.min(3.5 - ax, ax - 2.35, 156.5 - y, y - 153, z - 8); return [hair, beard, Math.max(tash, side)];
  }

  // A fighter is built in short steps, handing back control at every `yield`, so a slow phone can keep scrolling meanwhile. make() does it all at once.
  function* steps(T, scene, c, env) {
    const S = fine(); yield; const count = S.P.length / 3, flat = S.P, base = flat.slice(), sizeOf = (x, k) => new T.BufferAttribute(x, k);
    /* Arms and legs are brought to a girth measured every tenth of the way along the bone, so a limb narrows and swells smoothly
       through its joints. Each slice is scaled about its own middle. was: the mesh as supplied; now: the girth wanted, in cm. */
    const LIMBS = [
      { a: [8.205, 90.558, .533], b: [13.211, 48.952, -1.89], was: [64, 70, 66, 65, 65, 64, 64, 58, 41, 37, 35], now: [64, 69, 66, 64, 62, 60, 57, 52.5, 47, 43, 40.5], add: c.size.thigh, peak: .35 },
      { a: [13.211, 48.952, -1.89], b: [18, 7.389, -6.188], was: [35, 34, 35, 36, 35, 31, 28, 24, 22, 23, 28], now: [40.5, 38.8, 39.4, 39.8, 38, 34.6, 30.6, 27, 24.4, 24, 28.5], add: c.size.calf, peak: .3 },
      { a: [17.59, 141.94, -3.22], b: [34.79, 122.92, -1.85], was: [49, 50, 49, 49, 46, 36, 31, 29, 27, 26, 27], now: [50, 51.3, 50.5, 50, 46.5, 40, 37, 34.4, 31.6, 29.6, 29.4], add: c.size.arm, peak: .55 },
      { a: [34.79, 122.92, -1.85], b: [53.99, 111.33, 13.19], was: [28, 27, 27, 27, 26, 24, 21, 19, 22, 21, 23], now: [30.2, 30.4, 31, 30.4, 28.6, 26, 22.8, 20.2, 22, 21, 23], add: c.size.arm * .6, peak: .25 }];
    const read = (T, t) => { const q = clamp01(t) * 10, i = Math.min(9, Math.floor(q)), f = q - i, p0 = T[Math.max(0, i - 1)], p1 = T[i], p2 = T[i + 1], p3 = T[Math.min(10, i + 2)]; return p1 + .5 * f * (p2 - p0 + f * (2 * p0 - 5 * p1 + 4 * p2 - p3 + f * (3 * (p1 - p2) + p3 - p0))); };
    const limbOf = (y, ax) => y < 92 && y > 6 && ax < 27 ? (y < 48.95 ? 1 : 0) : y > 104 && ax > 14 && ax < 56 ? (ax > 34.8 ? 3 : 2) : -1;
    for (const L of LIMBS) { L.d = V.sub(L.b, L.a); L.n = V.norm(L.d); L.u = V.norm(V.cross(L.n, [0, 0, 1])); L.v = V.cross(L.n, L.u); L.box = Array.from({ length: 11 }, () => [99, -99, 99, -99]); }
    for (let i = 0; i < count; i++) { const x = Math.abs(flat[i * 3]) * 100, y = flat[i * 3 + 1] * 100, q = limbOf(y, x); if (q < 0) continue; const L = LIMBS[q], r = V.sub([x, y, flat[i * 3 + 2] * 100], L.a), t = V.dot(r, L.d) / V.dot(L.d, L.d), m = Math.round(t * 10); if (m < 0 || m > 10) continue; const e = L.box[m], u = V.dot(r, L.u), v = V.dot(r, L.v); e[0] = Math.min(e[0], u); e[1] = Math.max(e[1], u); e[2] = Math.min(e[2], v); e[3] = Math.max(e[3], v); }
    for (const L of LIMBS) { const mid = L.box.map(e => e[0] > e[1] ? [0, 0] : [(e[0] + e[1]) / 2, (e[2] + e[3]) / 2]); L.mu = mid.map((m, i) => (m[0] * 2 + mid[Math.max(0, i - 1)][0] + mid[Math.min(10, i + 1)][0]) / 4); L.mv = mid.map((m, i) => (m[1] * 2 + mid[Math.max(0, i - 1)][1] + mid[Math.min(10, i + 1)][1]) / 4); }
    [[0, 1], [2, 3]].forEach(([p, q]) => { for (const k of ['mu', 'mv']) LIMBS[p][k][10] = LIMBS[q][k][0] = (LIMBS[p][k][10] + LIMBS[q][k][0]) / 2; });
    const shapeLimb = (base, a, x, y, z, ax) => {
      const q = limbOf(y, ax); if (q < 0) return; const L = LIMBS[q], r = V.sub([ax, y, z], L.a), t = clamp01(V.dot(r, L.d) / V.dot(L.d, L.d));
      const fade = q === 0 ? clamp01((92 - y) / 8) : q === 1 ? 1 : clamp01((ax - 14) / 5) * clamp01((56 - ax) / 6), k = (read(L.now, t) / read(L.was, t) * (1 + L.add * gap(t - L.peak, .28)) - 1) * fade;
      const mu = read(L.mu, t), mv = read(L.mv, t), u = V.dot(r, L.u) - mu, v = V.dot(r, L.v) - mv, m = V.add(V.mul(L.u, u * k), V.mul(L.v, v * k));
      if (q < 2) { const f = clamp01((z + .5) / 4), g = gap(ax - 13, 2.6); m[2] += f * (.55 * g * Math.exp(-(((y - 50.2) / 2.7) ** 2)) + .3 * g * Math.exp(-(((y - 43.4) / 1.7) ** 2)) + .45 * gap(ax - 9.8, 2.4) * Math.exp(-(((y - 56.5) / 3.4) ** 2))); } // kneecap, the bump below it, and the teardrop of the thigh
      base[a] += Math.sign(x) * m[0] * .01; base[a + 1] += m[1] * .01; base[a + 2] += m[2] * .01;
    };
    for (let i = 0; i < count; i++) {
      if (i % 1500 === 1499) yield;
      const a = i * 3, x = flat[a] * 100, y = flat[a + 1] * 100, z = flat[a + 2] * 100, ax = Math.abs(x), bell = (m, w) => Math.exp(-(((y - m) / w) ** 2));
      if (y > 84 && y < 147 && ax < 18.5) { // fighting shape: narrow waist, flat stomach, wide back and chest
        const t = clamp01((y - 84) / 8), w = bell(108, 13) * t, ch = bell(132, 8);
        base[a] *= 1 - .1 * w + .05 * ch; base[a + 2] *= z > 0 ? 1 - .3 * w : 1 - .08 * w; if (z > 0) base[a + 2] += ch * .008 * clamp01((14 - ax) / 5) * clamp01(ax / 2);
      }
      { const z0 = c.size, k = 1 + ((z0.chest - 1) * bell(130, 12) + (z0.waist - 1) * bell(107, 8)) * clamp01((22 - ax) / 6) * clamp01((147 - y) / 4) * (y > 80 ? 1 : 0), h = 1 + (z0.hips - 1) * bell(90, 10) * clamp01((24 - ax) / 3); base[a] *= k * (1 + (h - 1) * clamp01((y - 78) / 8)); base[a + 2] = -.005 + (base[a + 2] + .005) * k * h; } // chest, waist and hips to size
      shapeLimb(base, a, x, y, z, ax);
      if (y < 148 || ax > 12) continue;
      sculpt(c, base, a, x, y, z, ax);
    }
    yield; const normals = vertexNormals(base, S.I); yield; const closed = vertexNormals(base.map((v, i) => v + S.G[i]), S.I).map((v, i) => v - normals[i]), g = new T.BufferGeometry(), za = new Float32Array(count * 3), zb = new Float32Array(count * 3);
    yield; for (let i = 0; i < count; i++) { if (i % 3000 === 2999) yield; za.set(S.Z.subarray(i * 4, i * 4 + 3), i * 3); zb.set(growth(c, flat[i * 3] * 100, flat[i * 3 + 1] * 100, flat[i * 3 + 2] * 100), i * 3); }
    const fill = q => { q.setAttribute('position', sizeOf(base, 3)); q.setAttribute('normal', sizeOf(normals, 3)); q.setAttribute('rest', sizeOf(flat, 3)); q.setAttribute('shut', sizeOf(S.G, 3)); q.setAttribute('shutn', sizeOf(closed, 3)); q.setAttribute('za', sizeOf(za, 3)); q.setAttribute('zb', sizeOf(zb, 3)); q.setAttribute('bi', sizeOf(S.B, 4)); q.setAttribute('bw', sizeOf(S.W, 4)); return q; };
    fill(g).setIndex(sizeOf(S.I, 1));

    const col = h => ({ value: new T.Color(h).convertSRGBToLinear() }), M3 = () => ({ value: new T.Vector3() });
    const U = { uM: { value: new Float32Array(M.length) }, uFist: { value: new T.Vector2(1, 1) }, uFace: { value: new T.Vector2(0, 0) }, uBreath: { value: 0 }, uSkin: col(c.skin), uKit: col(c.kit), uDark: col(c.dark), uHair: col(c.hair), uLip: col(c.lip), uIris: col(c.iris), uBand: col(c.band), uBeardC: col(c.beardColor || c.hair), uCrop: { value: c.crop ? 1 : 0 }, uTash: { value: c.grow.tash }, uCut: { value: c.cut }, uHem: { value: c.hem }, uTat: { value: c.tattoos ? 1 : 0 }, uInk: { value: inkMap(T, c.tattoos) },
      uSway: M3(), uPx: { value: .001 }, uSun: { value: new T.Vector3(-1.6, 4.2, 2.6).normalize() } };
    const HEAD = 'attribute vec3 rest,za,zb,shut,shutn;uniform vec2 uFist;varying vec3 vR,vA,vB;\n' + SKIN;
    const build = (name, m, frag) => { // lit material and matching shadow material that skin the same way
      const vert = s => { s.vertexShader = HEAD + s.vertexShader.replace('#include <beginnormal_vertex>', 'bones();float fist=rest.x>0.?uFist.x:uFist.y;vec3 objectNormal=turn(normal+shutn*fist);').replace('#include <begin_vertex>', `bones();vR=rest*100.;vA=za;vB=zb;vec3 transformed=at(position+normal*swell(vR)+shut*(rest.x>0.?uFist.x:uFist.y));`); Object.assign(s.uniforms, U); };
      m.onBeforeCompile = s => { vert(s); s.fragmentShader = frag(s.fragmentShader); }; m.customProgramCacheKey = () => name;
      const d = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, side: T.DoubleSide }); d.onBeforeCompile = s => { vert(s); }; d.customProgramCacheKey = () => name + '-depth'; return d;
    };
    const DECL = 'varying vec3 vR,vA,vB;uniform vec3 uSkin,uKit,uDark,uHair,uLip,uIris,uBand,uBeardC;uniform float uCrop,uTat,uTash,uCut,uHem;uniform vec2 uFace;uniform sampler2D uInk;\n';
    // light that has travelled through skin: a soft red band where light turns to shade
    const GLOW = `#include <lights_fragment_end>
      #if NUM_DIR_LIGHTS > 0
      { float nl=dot(normal,directionalLights[0].direction); reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(.13,.036,.02)*smoothstep(-.4,.08,nl)*(1.-smoothstep(.08,.55,nl))*glow; }
      #endif`;
    const skinMat = new T.MeshStandardMaterial({ roughness: .5, metalness: 0, envMap: env, envMapIntensity: .5 });
    const skinDepth = build('skin', skinMat, f => DECL + f.replace('void main() {', NOISE + `
      float form(vec3 q){ // muscle relief, in centimetres
        float ax=abs(q.x),h=0.; if(q.y<62.&&ax<27.){ float e=length(vec2((ax-13.2)*1.05,q.y-50.3)); h+=smoothstep(0.,2.5,q.z)*(.22*smoothstep(3.3,2.2,e)-.16*bell(e-3.7,.8)+.12*bell(ax-13.6,.9)*bell(q.y-45.,2.2)); h-=smoothstep(-3.,-6.,q.z)*.16*bell(ax-14.6-(49.-q.y)*.09,.8)*bell(q.y-36.,6.); return h; } if(q.y<94.||q.y>151.||ax>19.) { if(ax>19.){float v=abs(noise(q*vec3(.32,.5,.32))-.5); h+=.035*smoothstep(.09,0.,v)*smoothstep(33.,38.,ax)*smoothstep(52.,46.,ax);} return h; }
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
        vec3 q=vR,k=uSkin; float ax=abs(q.x); if(ax<25.&&q.y>uHem+6.5&&q.y<91.)discard; // covered by the shorts
        float isHead=step(148.,q.y)*step(ax,12.),rough=.5,glow=1.,h=form(q)*uCut,far=fwidth(q.x)+fwidth(q.y)+fwidth(q.z);
        k*=.86+.28*noise(q*.42); k=mix(k,k*vec3(1.05,.9,.87),.35*smoothstep(.3,.9,noise(q*.31+4.))); k*=1.-.1*noise(q*3.1)*smoothstep(1.2,.2,far); // uneven, living colour
        float flush=isHead*(bell(length(vec2(ax-4.6,(q.y-158.8))),2.2)*.6+bell(length(vec2(ax,q.y-158.4)),1.7)*.7+smoothstep(7.8,8.8,ax)*step(155.,q.y)); flush+=smoothstep(56.,60.,ax)*.6; k=mix(k,k*vec3(1.12,.72,.66),clamp(flush,0.,1.)*.7);
        k*=1.-.12*smoothstep(.72,.86,noise(q*2.3+9.))*uTat; // freckles
        float nip=length(vec2(ax-9.6,q.y-128.6))+step(q.z,0.)*9.; k=mix(k,k*vec3(.62,.4,.36),1.-smoothstep(.85,1.3,nip)); h+=.25*bell(nip,.35);
        float navel=length(vec2(q.x,(q.y-106.2)*.8))+step(q.z,0.)*9.; k*=1.-.7*bell(navel,.6); h-=.5*bell(navel,.8);
        { vec3 e=q-vec3(34.79,122.92,-1.85),d=vec3(.7143,-.4313,.5510); float t=dot(e,d)/26.87,w=dot(e,vec3(.5168,.8561,0.));
          vec2 uv=vec2(-1.); if(ax<17.5&&q.y<150.&&q.y>95.) uv=vec2((q.z>1.?144.:432.)+q.x*8.,(152.-q.y)*8.); else if(q.x>30.&&t>0.&&t<.95) uv=vec2(704.+w*15.,t*256.);
          vec3 mk=texture2D(uInk,vec2(uv.x/1024.,1.-uv.y/512.)).rgb*step(0.,uv.x)*uTat; k=mix(k,k*.03+vec3(.006,.009,.012),mk.r*.94); k=mix(k,k*.15+vec3(.24,.012,.01),mk.b*.85*(1.-mk.r)); }
        float lips=1.-length(vec2(q.x/2.65,(q.y-155.62)/.98)); k=mix(k,uLip*(.9+.3*noise(vec3(q.x*6.,q.y*1.5,1.))),isHead*smoothstep(-.12,.3,lips)*step(9.,q.z)*.8); rough=mix(rough,.36,isHead*smoothstep(0.,.3,lips)); k*=1.-isHead*step(9.,q.z)*.62*bell(q.y-155.77-.05*cos(q.x*2.),.1)*step(ax,2.4); k=mix(k,vec3(.035,.008,.007),isHead*step(9.,q.z)*uFace.y*smoothstep(1.,.75,length(vec2(q.x/1.75,(q.y-155.72)/(.02+.42*uFace.y))))); // a mouth that opens on a hard breath
        { float hole=length((vec3(ax,q.yz)-vec3(.86,158.26,13.8))/vec3(.44,.34,.6)),wing=length(vec3(ax,q.yz)-vec3(1.95,158.75,12.75)); k*=1.-isHead*(.88*smoothstep(1.35,.55,hole)+.3*bell(wing,.42)+.22*bell(ax,.5)*bell(q.y-157.35,.5)*step(13.,q.z)); glow*=1.-isHead*smoothstep(1.3,.8,hole); } // nostrils, the crease beside them and the groove above the lip
        // scalp and beard shadow under the hair strands
        float speck=.8+.25*noise(q*7.),beard=max(min(vB.y,-lips*2.),min(max(vB.z,-9.),-lips*2.)-(1.-uTash)*.25),bare=smoothstep(-.35,.45,vB.z)*step(vB.y,.2);
        float shade=smoothstep(-.4,mix(1.1,.45,bare),beard+(noise(q*2.8)-.5)*.5*(1.-bare))*mix(1.,uTash,bare),scalp=mix(smoothstep(-.3,.35,vB.x)*mix(.5,1.,smoothstep(160.,167.5,q.y+max(0.,-q.z)*.25)),smoothstep(-.35,1.1,vB.x+(noise(q*2.6)-.5)*.7)*mix(.5,1.,smoothstep(157.6,164.,q.y+max(0.,-q.z)*.12)),uCrop);
        k=mix(k,k*vec3(.8,.78,.8),isHead*.35*smoothstep(-2.2,0.,beard)*(1.-shade)*step(6.,q.z)); // shaved cheek
        k=mix(k,mix(uSkin,uBeardC,.9)*.75,isHead*shade*.9*speck); k=mix(k,mix(uSkin,uHair,.95)*mix(.8,.6,uCrop),isHead*scalp*min(1.,mix(.95,1.12,uCrop)*speck)); rough=mix(rough,.72,isHead*max(scalp,shade)); glow*=1.-isHead*max(scalp,shade);
        float brow=q.y-(164.35+.4*(1.-pow((ax-3.9)/2.6,2.))); k=mix(k,mix(uSkin,uHair,.8)*.8,isHead*.75*bell(brow,.46)*smoothstep(2.6,1.9,abs(ax-3.6))*step(6.,q.z));
        // eyes: wet white, ringed iris, pupil, lashes
        float ex=ax-3.25,ey=q.y-162.42,lid=.56*(1.-pow(abs(ex-.1)/1.6,2.2)),low=.46*(1.-pow(abs(ex)/1.6,2.));lid=mix(lid,-low*.75,uFace.x);float inEye=isHead*step(5.,q.z)*step(abs(ex),1.6),open=inEye*smoothstep(-.05,.05,min(lid-ey,ey+low)),r=length(vec2(ex,ey-.05));
        k=mix(k,k*.5,inEye*bell(ey-lid-.32,.22)*.6); k=mix(k,k*vec3(.75,.5,.46),inEye*bell(ey+low+.1,.16)*.8);
        vec3 eye=vec3(.56,.51,.47)*(1.-.35*smoothstep(.9,1.6,abs(ex)))*(1.-.6*smoothstep(.25,0.,lid-ey)); vec3 iris=uIris*(.6+.9*noise(vec3(atan(ey,ex)*5.,r*2.,3.)))*(1.-.75*smoothstep(.42,.6,r));
        eye=mix(eye,iris,smoothstep(.64,.56,r)); eye=mix(eye,vec3(.004),smoothstep(.27,.21,r)); eye+=vec3(.8)*smoothstep(.13,.06,length(vec2(q.x-sign(q.x)*3.25+.2,ey-.24))); k=mix(k,eye,open); rough=mix(rough,.12,open); glow*=1.-open;
        k=mix(k,vec3(.012,.008,.006),inEye*bell(ey-lid,.09)*.95); k=mix(k,k*.5,inEye*bell(ey+low,.07)*.6);
        float glove=on(vA.z); k=mix(k,mix(uDark,uKit,.35)*(.85+.25*noise(q*1.3)),glove); rough=mix(rough,.5+.1*noise(q*4.),glove); glow*=1.-glove; h+=glove*(.05*noise(q*1.1)+.035*noise(q*9.)-.14*bell(vA.z-.7,.12)-.1*bell(vA.z-3.2,.12)); k*=1.-.45*glove*bell(vA.z-.7,.1);
        k*=1.-.3*smoothstep(.0,-1.,h)*step(ax,19.); rough+=.12*(noise(q*1.7)-.5)-.07*bell(q.y-163.,8.)*isHead*(1.-max(scalp,shade)); // sweat catches the light unevenly
        h+=((noise(q*19.)-.5)*.0075+(noise(q*9.)-.5)*.009+(noise(q*3.3)-.5)*.011)*smoothstep(.45,.08,far)*(1.-open);
        vec4 diffuseColor=vec4(k,opacity);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(rough,.08,1.);').replace('#include <normal_fragment_maps>', 'normal=bump(normal,h);').replace('#include <lights_fragment_end>', GLOW));

    /* ---------- shorts: cut as their own garment, a tube at the waist that splits into two legs ---------- */
    yield; const cloth = yield* (function* () {
      const NP = 64, HALF = NP / 2, SEAM = 9, NL = HALF + 1 + SEAM, RP = 9, RL = 13, WAIST = 98.6, FORK = 81, HEM = c.hem, P = [], tether = [], id = [], legs = [[], []];
      // how far the body reaches from a centre line in a given direction, so the cloth starts just clear of it
      const hips = []; for (let j = 0; j < count; j++) { const x = base[j * 3] * 100, y = base[j * 3 + 1] * 100, z = base[j * 3 + 2] * 100; if (y <= 112 && y >= 40 && Math.abs(x) <= 24) hips.push([x, y, z, j]); } // the only skin the shorts can touch
      const hx = Float64Array.from(hips, h => h[0]), hy = Float64Array.from(hips, h => h[1]), hz = Float64Array.from(hips, h => h[2]);
      const reach = (cx, cz, y, dirs, side) => { const ring = []; for (const [X, Yy, Z] of hips) { if (Math.abs(Yy - y) > 1.8 || Math.abs(X) > 23 || side && X * side < .2) continue; const u = X - cx, w = Z - cz, l = Math.hypot(u, w); if (l > .5) ring.push([u, w, l]); }
        return dirs.map(([dx, dz]) => { let best = 0; for (const [u, w, l] of ring) if (l > best && (u * dx + w * dz) / l > .965) best = l; return best || 8; }); };
      const add = (x, y, z, t) => { P.push(x, y, z); tether.push(t); return P.length / 3 - 1; };
      for (let q = 0; q < RP; q++) { if (q % 3 === 2) yield; const v = q / (RP - 1), y = WAIST + (FORK - WAIST) * v, row = []; const raw = reach(0, -.5, y, Array.from({ length: NP }, (_, k) => { const a = k / NP * Math.PI * 2; return [Math.sin(a), Math.cos(a)]; }), 0);
        for (let k = 0; k < NP; k++) { const a = k / NP * Math.PI * 2, m = (raw[k] * 2 + raw[(k + 1) % NP] + raw[(k + NP - 1) % NP]) / 4, R = Math.max(m, raw[k] - .15) + .22 + .45 * v; row.push(add(Math.sin(a) * R, y, Math.cos(a) * R - .5, .1 + .4 * v * v)); } id.push(row); }
      const last = id[RP - 1], fz = P[last[0] * 3 + 2], bz = P[last[HALF] * 3 + 2], under = []; // the seam that runs between the legs
      for (let k = 1; k <= SEAM; k++) { const t = k / (SEAM + 1); under.push(add(0, FORK - 9.2 * Math.sin(Math.PI * t) ** .6, bz + (fz - bz) * t, .4)); }
      for (const [g, L] of [[1, 0], [-1, 1]]) {
        const top = Array.from({ length: HALF + 1 }, (_, k) => last[g > 0 ? k : (NP - k) % NP]).concat(under); legs[L].push(top);
        for (let q = 1; q <= RL; q++) { if (q % 4 === 0) yield; const v = q / RL, y = FORK + (HEM - FORK) * v, h = V.mul(R[(g > 0 ? 'l' : 'r') + '_upleg'], 100), kn = V.mul(R[(g > 0 ? 'l' : 'r') + '_lowleg'], 100), t = (h[1] - y) / (h[1] - kn[1]), cx = h[0] + (kn[0] - h[0]) * t, cz = h[2] + (kn[2] - h[2]) * t - .6, row = [], mix = step01(0, .5, v), ray = reach(cx, cz, y, Array.from({ length: NL }, (_, k) => { const a = (-52 + k * 360 / NL) * Math.PI / 180; return [Math.sin(a) * g, Math.cos(a)]; }), g), leg = ray.map((v, k) => (v * 2 + ray[(k + 1) % NL] + ray[(k + NL - 1) % NL]) / 4);
          for (let k = 0; k < NL; k++) { const a = (-52 + k * 360 / NL) * Math.PI / 180, dx = Math.sin(a) * g, dz = Math.cos(a), R0 = leg[k] + .55 + 1.15 * v * v, i0 = top[k] * 3, X = cx + dx * R0, Z = cz + dz * R0, drop = k > HALF ? P[i0 + 1] - FORK : 0; let xx = P[i0] + (X - P[i0]) * mix; if (xx * g < .5) xx = g * .5; row.push(add(xx, y + drop * (1 - v), P[i0 + 2] + (Z - P[i0 + 2]) * mix, .4 + 1.7 * v ** 1.5)); }
          legs[L].push(row); }
      }
      const n = P.length / 3, idx = [], links = [], order = () => links.sort((a, b) => b[2] - a[2]).findIndex(l => l[2] < .3), link = (a, b, k) => { if (a !== b) links.push([a, b, k]); };
      const sheet = (rows, wide, flip) => { for (let q = 0; q < rows.length; q++) for (let k = 0; k < wide; k++) { const a = rows[q][k], b = rows[q][(k + 1) % wide]; link(a, b, 1); if (rows[q][(k + 2) % wide] !== undefined) link(a, rows[q][(k + 2) % wide], .12); if (q + 2 < rows.length) link(a, rows[q + 2][k], .12); if (q + 1 < rows.length) { const d = rows[q + 1][k], e = rows[q + 1][(k + 1) % wide]; link(a, d, 1); link(a, e, .35); link(b, d, .35); if (flip) idx.push(a, b, d, b, e, d); else idx.push(a, d, b, b, d, e); } } };
      sheet(id, NP, false); sheet(legs[0], NL, false); sheet(legs[1], NL, true);
      const main = order(); // structural threads first, bending threads last
      // each point follows the skin nearest to it
      const Bi = new Uint8Array(n * 4), Bw = new Float32Array(n * 4), bind = new Float32Array(n * 32); for (let i = 0; i < n; i++) { if (i % 150 === 0) yield; const p = P.slice(i * 3, i * 3 + 3), g = Math.abs(p[0]) < .6 ? 0 : Math.sign(p[0]), near = []; let far = Infinity; const [px, py, pz] = p; for (let h = 0; h < hx.length; h++) { const e = hy[h] - py; if (e * e >= far || g && hx[h] * g < -.3) continue; const u = hx[h] - px, w = hz[h] - pz, d = u * u + e * e + w * w; if (d >= far) continue; let q = near.length; while (q && near[q - 1][0] > d) q--; near.splice(q, 0, [d, hips[h][3]]); if (near.length > 14) near.pop(); if (near.length === 14) far = near[13][0]; }
        const w = new Map(); for (const [d, j] of near) for (let k = 0; k < 4; k++) { const v = S.W[j * 4 + k] / (d + 3); if (v) w.set(S.B[j * 4 + k], (w.get(S.B[j * 4 + k]) || 0) + v); } let sum = 0; for (const v of w.values()) sum += v; for (const [b, v] of w) bind[i * 32 + b] = v / sum; }
      const near = Array.from({ length: n }, () => []); for (const [a, b, k] of links) if (k === 1) { near[a].push(b); near[b].push(a); }
      for (let it = 0; it < 7; it++) { yield; const was = bind.slice(); for (let i = 0; i < n; i++) for (let b = 0; b < 32; b++) { let v = 0; for (const j of near[i]) v += was[j * 32 + b]; bind[i * 32 + b] = was[i * 32 + b] * .4 + v / near[i].length * .6; } } // even pull along the weave, so no corner is dragged off on its own
      // each leg of the shorts belongs to its own thigh: nothing from the other leg, and less of the pelvis the further down it goes
      legs.forEach((rows, L) => rows.forEach((row, q) => { if (q) for (const i of row) { const o = i * 32, mine = L ? 23 : 12, other = L ? 12 : 23, k = step01(0, .42, q / RL); let own = 0, rest = 0; for (let b = 0; b < 3; b++) { bind[o] += bind[o + other + b]; bind[o + other + b] = 0; own += bind[o + mine + b]; } for (let b = 0; b < 12; b++) { rest += bind[o + b] * k; bind[o + b] *= 1 - k; } if (own > 1e-4) for (let b = 0; b < 3; b++) bind[o + mine + b] *= 1 + rest / own; else bind[o + mine] += rest; } }));
      for (let i = 0; i < n; i++) { const top = Array.from(bind.subarray(i * 32, i * 32 + 32), (v, b) => [b, v]).sort((a, b) => b[1] - a[1]).slice(0, 4), sum = top.reduce((a, b) => a + b[1], 0); top.forEach(([b, v], k) => { Bi[i * 4 + k] = b; Bw[i * 4 + k] = v / sum; }); }
      yield; const rest = Float32Array.from(P, v => v / 100), nrm = vertexNormals(rest, idx), len = Float32Array.from(links, ([a, b]) => Math.hypot(rest[a * 3] - rest[b * 3], rest[a * 3 + 1] - rest[b * 3 + 1], rest[a * 3 + 2] - rest[b * 3 + 2])), slack = Float32Array.from(tether, v => v / 100);
      const geo = new T.BufferGeometry(), pos = new T.BufferAttribute(new Float32Array(n * 3), 3), nor = new T.BufferAttribute(new Float32Array(n * 3), 3); pos.usage = nor.usage = T.DynamicDrawUsage; geo.setAttribute('position', pos); geo.setAttribute('normal', nor); geo.setAttribute('rest', sizeOf(rest, 3)); geo.setIndex(sizeOf(Uint16Array.from(idx), 1));
      const goal = new Float32Array(n * 3), gn = new Float32Array(n * 3), pull = new Float32Array(n * 3), states = new WeakMap(), stiff = Float32Array.from(links, l => l[2] * .5), la = Uint16Array.from(links, l => l[0]), lb = Uint16Array.from(links, l => l[1]);
      const aim = () => { for (let i = 0; i < n; i++) { const a = i * 3; let x = 0, y = 0, z = 0, u = 0, v = 0, w = 0; for (let k = 0; k < 4; k++) { const b = Bw[i * 4 + k]; if (!b) continue; const m = Bi[i * 4 + k] * 12; x += b * (M[m] * rest[a] + M[m + 1] * rest[a + 1] + M[m + 2] * rest[a + 2] + M[m + 3]); y += b * (M[m + 4] * rest[a] + M[m + 5] * rest[a + 1] + M[m + 6] * rest[a + 2] + M[m + 7]); z += b * (M[m + 8] * rest[a] + M[m + 9] * rest[a + 1] + M[m + 10] * rest[a + 2] + M[m + 11]); u += b * (M[m] * nrm[a] + M[m + 1] * nrm[a + 1] + M[m + 2] * nrm[a + 2]); v += b * (M[m + 4] * nrm[a] + M[m + 5] * nrm[a + 1] + M[m + 6] * nrm[a + 2]); w += b * (M[m + 8] * nrm[a] + M[m + 9] * nrm[a + 1] + M[m + 10] * nrm[a + 2]); }
        const l = Math.hypot(u, v, w) || 1; goal[a] = x; goal[a + 1] = y; goal[a + 2] = z; gn[a] = u / l; gn[a + 1] = v / l; gn[a + 2] = w / l; }
        for (let it = 0; it < 2; it++) { pull.set(goal); for (let i = NP; i < n; i++) { const N = near[i], a = i * 3; let x = 0, y = 0, z = 0; for (const j of N) { x += pull[j * 3]; y += pull[j * 3 + 1]; z += pull[j * 3 + 2]; } const k = .4 / N.length; goal[a] = goal[a] * .6 + x * k; goal[a + 1] = goal[a + 1] * .6 + y * k; goal[a + 2] = goal[a + 2] * .6 + z * k; } } }; // iron out the kinks a sharply bent hip puts in
      // hands, arms, legs and bodies pressing on the shorts: the cloth is pushed in and never lets them through
      const BAR = [['le', 'lw', .044], ['re', 'rw', .044], ['lw', 'lfist', .052], ['rw', 'rfist', .052]], THEIRS = [['ls', 'le', .055], ['rs', 're', .055], ['lk', 'la', .06], ['rk', 'ra', .06], ['la', 'lball', .042], ['ra', 'rball', .042], ['lhip', 'lk', .092], ['rhip', 'rk', .092], ['head', 'head', .108], ['hip', 'neck', .125]]; let bars = [];
      const meet = (J, opp) => { const near = (F, L) => L.map(([a, b, R]) => [F[a], F[b], R]).filter(([a, b, R]) => { const m = V.lerp(a, b, .5); return V.len(sub(m, J.hip)) < .75 + V.len(sub(b, a)) / 2; }); bars = near(J, BAR).concat(opp ? near(opp, BAR.concat(THEIRS)) : []); };
      const press = X => { for (const [a, b, R] of bars) { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], uu = ux * ux + uy * uy + uz * uz || 1e-9, R1 = R + .006; for (let i = 0; i < n; i++) { const q = i * 3, x = X[q] - a[0], y = X[q + 1] - a[1], z = X[q + 2] - a[2], t = Math.max(0, Math.min(1, (x * ux + y * uy + z * uz) / uu)), dx = x - ux * t, dy = y - uy * t, dz = z - uz * t, d2 = dx * dx + dy * dy + dz * dz; if (d2 >= R1 * R1) continue; let l = Math.sqrt(d2) || 1e-6, k = Math.min(.045, R1 - l); const g = (dx * gn[q] + dy * gn[q + 1] + dz * gn[q + 2]) / l; if (g > .2) { X[q] -= gn[q] * k; X[q + 1] -= gn[q + 1] * k; X[q + 2] -= gn[q + 2] * k; } else { X[q] += dx / l * k; X[q + 1] += dy / l * k; X[q + 2] += dz / l * k; } } } };
      const step = (X, V0, h, from, f) => { // one slice of time: fall, hold the weave together, stay outside the body
        const keep = Math.exp(-3.2 * h); for (let i = 0; i < n * 3; i++) { V0[i] *= keep; pull[i] = X[i]; X[i] += V0[i] * h; } for (let i = 1; i < n * 3; i += 3) X[i] -= 9.8 * h * h;
        for (let it = 0; it < 2; it++) {
          for (let q = 0; q < (it ? main : la.length); q++) { const a = la[q] * 3, b = lb[q] * 3, x = X[b] - X[a], y = X[b + 1] - X[a + 1], z = X[b + 2] - X[a + 2], l = Math.sqrt(x * x + y * y + z * z) || 1e-6, k = (l - len[q]) / l * stiff[q] * (l < len[q] ? .45 : 1); X[a] += x * k; X[a + 1] += y * k; X[a + 2] += z * k; X[b] -= x * k; X[b + 1] -= y * k; X[b + 2] -= z * k; }
          for (let i = 0; i < n; i++) { const a = i * 3, gx = from[a] + (goal[a] - from[a]) * f, gy = from[a + 1] + (goal[a + 1] - from[a + 1]) * f, gz = from[a + 2] + (goal[a + 2] - from[a + 2]) * f; let x = X[a] - gx, y = X[a + 1] - gy, z = X[a + 2] - gz; const m = slack[i], out = x * gn[a] + y * gn[a + 1] + z * gn[a + 2], lo = -Math.min(m, .003); if (out < lo) { const d = lo - out; x += gn[a] * d; y += gn[a + 1] * d; z += gn[a + 2] * d; } const l = Math.sqrt(x * x + y * y + z * z); if (l > m) { const s = m / l; x *= s; y *= s; z *= s; } X[a] = gx + x; X[a + 1] = Math.max(.012, gy + y); X[a + 2] = gz + z; }
        }
        if (bars.length) { press(X); for (let i = 0; i < n; i++) { // pressed flat to the skin at most, and never dragged off the leg that wears it
          const a = i * 3, gx = from[a] + (goal[a] - from[a]) * f, gy = from[a + 1] + (goal[a + 1] - from[a + 1]) * f, gz = from[a + 2] + (goal[a + 2] - from[a + 2]) * f; let x = X[a] - gx, y = X[a + 1] - gy, z = X[a + 2] - gz; const m = slack[i], out = x * gn[a] + y * gn[a + 1] + z * gn[a + 2], lo = -Math.min(m, .003); if (out < lo) { const d = lo - out; x += gn[a] * d; y += gn[a + 1] * d; z += gn[a + 2] * d; }
          const l = Math.sqrt(x * x + y * y + z * z), k = l > m ? m / l : 1; X[a] = gx + x * k; X[a + 1] = gy + y * k; X[a + 2] = gz + z * k; } }
        for (let i = 0; i < n * 3; i++) V0[i] = Math.max(-6, Math.min(6, (X[i] - pull[i]) / h));
      };
      return { geo, run(view, dt, J, opp, playing) {
        aim(); meet(J, opp); let st = states.get(view); const h = 1 / 120;
        if (!st || dt > .15 || Math.hypot(goal[0] - st.from[0], goal[1] - st.from[1], goal[2] - st.from[2]) > .5) { st = { X: goal.slice(), V: new Float32Array(n * 3), from: goal.slice() }; states.set(view, st); const now = playing ? 4 : 26; for (let q = 0; q < now; q++) step(st.X, st.V, h, goal, 1); st.V.fill(0); st.owe = 26 - now; } // the shorts settle on the body: at once for a still picture, over the first few frames when playing
        else if (dt > 0) { const k = Math.min(8, Math.max(1, Math.round(dt * 75))); for (let q = 1; q <= k; q++) step(st.X, st.V, dt / k, st.from, q / k); st.from.set(goal); for (let q = 0; q < 2 && st.owe > 0; q++, st.owe--) step(st.X, st.V, h, goal, 1); }
        const Y = pos.array; Y.set(st.X); for (let i = NP; i < n; i++) { const N = near[i], a = i * 3, k = .5 / N.length; for (let c = 0; c < 3; c++) { let v = 0; for (const j of N) v += st.X[j * 3 + c]; Y[a + c] = st.X[a + c] * .5 + v * k; } } // no single thread stands proud
        nor.array.set(vertexNormals(Y, idx)); pos.needsUpdate = nor.needsUpdate = true;
      } };
    })(); yield;
    // tuck the skin in under the shorts so it never shows through
    for (let i = 0; i < count; i++) { const a = i * 3, y = flat[a + 1] * 100, t = Math.abs(flat[a]) < .23 ? step01(c.hem - 2, c.hem + 2, y) * step01(97.8, 95.5, y) : 0; if (t) for (let k = 0; k < 3; k++) base[a + k] -= normals[a + k] * .013 * t; }
    const clothMat = new T.MeshStandardMaterial({ roughness: .7, metalness: 0, side: T.DoubleSide, envMap: env, envMapIntensity: .5 });
    clothMat.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.vertexShader = 'attribute vec3 rest;varying vec3 vR;\n' + s.vertexShader.replace('#include <begin_vertex>', 'vR=rest*100.;vec3 transformed=position;');
      s.fragmentShader = 'varying vec3 vR;uniform vec3 uKit,uDark,uBand;uniform float uTat,uHem;\n' + s.fragmentShader.replace('void main() {', NOISE + 'void main() {').replace('vec4 diffuseColor = vec4( diffuse, opacity );', `
        vec3 q=vR,k=uKit; float ax=abs(q.x),far=fwidth(q.x)+fwidth(q.y)+fwidth(q.z),zc=q.z+1.2+(q.y-80.)*.03,rough=.62;
        float outer=step(12.,ax+max(0.,q.y-88.)*.4),band=on(q.y-94.6),panel=on(3.1-abs(zc))*outer*(1.-band);
        // printed pattern: slashes climbing from the hem
        vec2 pt=vec2(atan(q.z,ax-10.)*5.+q.y*.35,q.y); float n1=noise(vec3(pt.x*.55,q.y*.12,3.+uTat*9.)),fade=smoothstep(uHem+24.,uHem,q.y),slash=on(abs(n1-.5)*-1.+.09*fade+.02)*fade*step(.03,fade); k=mix(k,uDark,slash*.8*(1.-panel)); k=mix(k,uDark*.8,.35*fade);
        k=mix(k,uDark*.45,panel); k=mix(k,uBand,on(.32-abs(abs(zc)-3.1))*outer*(1.-band)*.9);
        k=mix(k,uBand,band); float fly=on(2.4-abs(q.x))*step(0.,q.z); k=mix(k,uBand*.72+.01,band*fly);
        float h=band*(.05*sin(q.y*11.)*smoothstep(.4,.1,far)-.1*bell(abs(q.x)-2.4,.12)*step(0.,q.z)); k*=1.-.4*bell(q.y-94.6,.16);
        // stitching at the hem, the seams and the centre
        float hem=bell(q.y-uHem-1.6,.1)+bell(q.y-uHem-2.1,.1),dash=step(.3,fract((q.x+q.z)*2.2)); k=mix(k,k*.55,min(1.,hem)*dash*smoothstep(.3,.06,far)); h-=.1*bell(q.y-uHem-1.85,.5); h-=.12*bell(ax,.16)*(1.-band); k*=1.-.3*bell(ax,.12)*(1.-band);
        // fine creases that the simulated folds are too coarse to hold
        float low=smoothstep(95.,75.,q.y),ca=noise(vec3(q.x*.21,q.y*.07+ax*.1,q.z*.21))*2.-1.,cb=noise(vec3(q.x*.3+7.,q.y*.2-ax*.2,q.z*.3))*2.-1.,crease=exp(-ca*ca*5.)*.34*low+exp(-cb*cb*5.)*.2; h+=crease*(1.-band);
        float weave=smoothstep(.1,.025,far); h+=.004*weave*(sin(q.y*52.)+sin((q.x+q.z)*52.)); k*=.94+.12*noise(q*.7); k*=.86+.14*smoothstep(0.,.5,crease+.15); rough+=.12*noise(q*2.)-.1*panel; if(!gl_FrontFacing)k*=.35;
        vec4 diffuseColor=vec4(k,opacity);`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor=rough;').replace('#include <normal_fragment_maps>', 'normal=bump(normal,h);'); }; clothMat.customProgramCacheKey = () => 'shorts';

    /* ---------- hair: every strand is a thin tapering ribbon rooted in the skin ---------- */
    yield; const hairs = yield* (function* () {
      let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, light = Math.min(innerWidth, innerHeight) < 600 ? .5 : 1, out = { root: [], dir: [], curl: [], dat: [], tint: [], nrm: [], bi: [], bw: [], idx: [] };
      const grow = function* (keep, want, style, least = 0) { // scatter strands over the triangles that pass, in proportion to their area
        const tri = [], cum = []; let area = 0;
        for (let t = 0; t < S.I.length; t += 3) { const v = [S.I[t] * 3, S.I[t + 1] * 3, S.I[t + 2] * 3]; if (!v.every(i => keep(Math.abs(flat[i]) * 100, flat[i + 1] * 100, flat[i + 2] * 100))) continue; const p = v.map(i => [base[i], base[i + 1], base[i + 2]]); area += V.len(V.cross(V.sub(p[1], p[0]), V.sub(p[2], p[0]))); tri.push(t); cum.push(area); }
        yield; for (let s = 0; s < want * light; s++) {
          if (s % 400 === 399) yield;
          const r = rnd() * area; let lo = 0, hi = cum.length - 1; while (lo < hi) { const m = lo + hi >> 1; if (cum[m] < r) lo = m + 1; else hi = m; }
          let u = rnd(), v = rnd(); if (u + v > 1) { u = 1 - u; v = 1 - v; } const w = [1 - u - v, u, v], ids = [S.I[tri[lo]], S.I[tri[lo] + 1], S.I[tri[lo] + 2]], mixed = (A, k) => { const o = Array(k).fill(0); ids.forEach((i, j) => { for (let q = 0; q < k; q++) o[q] += A[i * k + q] * w[j]; }); return o; };
          const f = mixed(flat, 3).map(x => x * 100), st = style(Math.abs(f[0]), f[1], f[2], Math.sign(f[0]) || 1); if (!st || st.p < least || rnd() > st.p) continue;
          const N = V.norm(mixed(normals, 3)), P = mixed(base, 3), j = () => (rnd() - .5) * (st.mess || .4), dir = V.norm(V.add(V.add(V.mul(N, st.up), st.lie), [j(), j(), j()])), curl = V.add(st.fall || [0, 0, 0], [j() * .8, j() * .8, j() * .8]), best = ids[w.indexOf(Math.max(...w))], len = st.len * (.65 + .6 * rnd()) / 100, shade = st.beard ? .6 + .7 * rnd() + (rnd() > .9 ? .5 : 0) : .7 + .6 * rnd(), at0 = out.root.length / 3;
          for (const [t, side] of [[0, -1], [0, 1], [.5, -1], [.5, 1], [1, 0]]) { out.root.push(...P); out.dir.push(...dir); out.curl.push(...curl); out.nrm.push(...N); out.dat.push(t, side, len, st.wide || 1); out.tint.push(st.soft ? 2 : st.beard ? 1 : 0, shade); for (let k = 0; k < 4; k++) { out.bi.push(S.B[best * 4 + k]); out.bw.push(S.W[best * 4 + k]); } }
          out.idx.push(at0, at0 + 1, at0 + 2, at0 + 1, at0 + 3, at0 + 2, at0 + 2, at0 + 3, at0 + 4);
        }
      };
      const head = (ax, y) => y > 148 && ax < 12, soft = v => step01(-.3, .45, v), lipAt = (ax, y) => 1 - Math.hypot(ax / 2.6, (y - 155.62) / .95), g = c.grow, field = (ax, y, z) => growth(c, ax, y, z);
      yield* grow((ax, y, z) => head(ax, y) && y > 156 && field(ax, y, z)[0] > -1.6, c.crop ? 38000 : 26000, (ax, y, z, sx) => { // scalp
        const p = soft(field(ax, y, z)[0]); if (p < .02) return null; const top = step01(165.5, 169.5, y);
        if (c.crop) { const v = field(ax, y, z)[0], edge = step01(-.5, 1.5, v), taper = step01(157.6, 164, y + Math.max(0, -z) * .12); // thinner and shorter towards the edge, the ears and the neck, as clippers leave it
          return { p: step01(-.55, .9, v) * (.4 + .6 * taper), len: (.3 + .42 * top) * (.4 + .6 * edge) * (.5 + .5 * taper), up: .5, lie: [sx * .15, -.45 + .3 * top, .55 * top], mess: .3, wide: .75 + .4 * edge * taper }; }
        const fore = step01(-6, 3, z), long = step01(167.4, 169.8, y) * step01(7.4, 5, ax), fade = step01(158, 166.5, y + Math.max(0, -z) * .25); return { p: p * (.35 + .65 * fade), len: .16 + .4 * fade + long * (.55 + 1.35 * fore), up: .55 + .25 * long * step01(4, 9, z), lie: [.22 * long, -.4 * (1 - long), -.95 * long - .1], fall: [0, -.55 * long, -.3 * long], mess: .22 + .12 * long, wide: .85 }; });
      yield* grow((ax, y, z) => { if (!head(ax, y) || y > 163 || z < 1) return false; const v = field(ax, y, z); return Math.max(v[1], v[2]) > -1.4; }, 20000, (ax, y, z, sx) => { // beard and moustache
        const v = field(ax, y, z), lip = -lipAt(ax, y) * 2.5, full = Math.min(step01(-.55, 1.15, v[1]), soft(lip)), tash = soft(Math.min(v[2], lip)) * g.tash, p = Math.max(full, tash); if (p < .02) return null; const thin = tash >= full, chin = step01(156, 151, y) * step01(4, 9, z), edge = step01(-.3, 1.9, v[1]);
        return { p, beard: 1, soft: thin && g.tash < .6, len: thin ? .2 + .3 * g.tash : (.3 + .45 * edge + 1.05 * chin * edge) * c.beard, up: thin ? .14 : .42, lie: [thin ? Math.min(.5, ax * .22) * sx : 0, -.8, .12 * chin], fall: [0, -.35, thin ? 0 : -.18], mess: .55, wide: thin ? .7 : .95 }; });
      yield* grow((ax, y, z) => head(ax, y) && y > 162.8 && y < 166.2 && z > 6 && ax < 7, 4200, (ax, y, z, sx) => { const v = y - (164.35 + .4 * (1 - ((ax - 3.9) / 2.6) ** 2)); return { p: Math.exp(-((v / (.44 * (1 - .4 * step01(4, 6.2, ax)))) ** 2)) * step01(2.7, 2.1, Math.abs(ax - 3.6)), len: .55, up: .14, lie: [sx * .9, ax < 2.4 ? .45 : -.1, 0], mess: .12, wide: .6 }; }, .22);
      yield* grow((ax, y, z) => y > 97 && y < 146 && ax < 14 && z > 2, c.crop ? 2600 : 0, (ax, y) => ({ p: Math.max(step01(12, 3, ax) * step01(121, 128, y) * step01(144, 137, y), .7 * Math.exp(-((ax / 1.7) ** 2)) * step01(126, 120, y)), len: .95, up: .12, lie: [0, -.6, 0], fall: [0, -.2, 0], mess: 1.6, wide: .3, soft: 1 })); // chest
      yield; const q = new T.BufferGeometry(), put = (k, a, s) => q.setAttribute(k, new T.BufferAttribute(Float32Array.from(a), s)); for (const [k, a, s] of [['position', out.root, 3], ['dir', out.dir, 3], ['curl', out.curl, 3], ['nrm', out.nrm, 3], ['dat', out.dat, 4], ['tint', out.tint, 2], ['bi', out.bi, 4], ['bw', out.bw, 4]]) { put(k, a, s); yield; } q.setIndex(new T.BufferAttribute(Uint32Array.from(out.idx), 1)); return q;
    })();
    const hairMat = new T.ShaderMaterial({ uniforms: U, side: T.DoubleSide,
      vertexShader: SKIN + `attribute vec3 dir,curl,nrm;attribute vec4 dat;attribute vec2 tint;uniform vec3 uSway;uniform float uPx;varying vec3 vT,vN,vP;varying vec3 vI;
        void main(){bones();float t=dat.x,len=dat.z;vec3 d=turn(dir),n=turn(nrm),bend=vec3(dot(R0.xyz,curl),dot(R1.xyz,curl),dot(R2.xyz,curl))+uSway*step(1.4,position.y)+vec3(0.,-9.,0.)*len; // sway and gravity act more on long hair
          vec3 root=position+nrm*swell(position*100.); vec3 w=at(root)+(d*t+bend*t*t)*len; float under=min(0.,dot(w-at(root),n)-.0008*t); w-=n*under; vec3 tan=normalize(d+2.*bend*t);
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
    add(g, skinMat, skinDepth); { const o = add(cloth.geo, clothMat, new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, side: T.DoubleSide })); o.castShadow = true; } add(hairs, hairMat); scene.add(root);

    /* ---------- physics: a damped spring trails the head, and the lag bends the hair ---------- */
    const spring = (k, d, max) => { let at = null, v = [0, 0, 0]; return { reset(p) { at = p.slice(); v = [0, 0, 0]; }, run(p, dt) { if (!at || V.len(V.sub(p, at)) > .6) this.reset(p); for (let left = dt; left > 0; left -= .006) { const h = Math.min(left, .006); v = V.add(v, V.mul(V.sub(V.mul(V.sub(p, at), k), V.mul(v, d)), h)); at = V.mad(at, v, h); } const lag = V.sub(at, p), l = V.len(lag); return l > max ? V.mul(lag, max / l) : lag; } }; };
    const looks = new WeakMap(); // hair and cloth keep their own state for every picture being drawn
    return { root, pose(J, view, height, opp) {
      bones(J); U.uM.value.set(M); U.uFist.value.set(1 - (J.lopen || 0), 1 - (J.ropen || 0)); U.uFace.value.set(J.shut || 0, J.gasp || 0); U.uBreath.value = J.breath || 0; U.uPx.value = .4617 / Math.max(1, height || 400); const own = view.key || view;
      const now = performance.now(), tip = V.mad(J.head, J.hu, .12); let st = looks.get(own); if (!st) looks.set(own, st = { hair: spring(260, 15, .09), at: 0 }); const dt = (now - st.at) / 1000; st.at = now; if (dt > .15) st.hair.reset(tip);
      U.uSway.value.set(...V.mul(st.hair.run(tip, Math.min(dt, .12)), 11)); cloth.run(own, dt, J, opp, view.play);
    } };
  }
  const make = (...a) => { const g = steps(...a); let r; while (!(r = g.next()).done); return r.value; }; make.steps = steps;
  return { make };
})();
