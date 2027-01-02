// Geometry kit: turns short part lists into one mesh with vertex colours, smooth normals and a pixel pattern.
// Everything organic is a loft (rings along an axis) or a tube (rings along a path) with few sides.
// Every face is shaded flat, so shapes read as cut planes: no soft tubes, no plain boxes.
const Shape = (() => {
  // Pattern numbers. The shader draws them as chunky pixels, so there are no texture files.
  const K = { plain: 0, bark: 1, plank: 2, thatch: 3, brick: 4, moss: 5, rock: 6, cloth: 7, metal: 8, ground: 9, fur: 10, water: 11, stripe: 12, leather: 13, skin: 14, feather: 15, crystal: 16, glow: 20 };
  const PATTERN = `
varying vec3 vTx; uniform float uT;
float h1(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h1(i), h1(i + vec2(1, 0)), f.x), mix(h1(i + vec2(0, 1)), h1(i + vec2(1, 1)), f.x), f.y); }
float slab(vec2 u){ vec2 g = u / 1.7, c = floor(g), f = fract(g); float e = min(min(f.x, 1. - f.x), min(f.y, 1. - f.y)), pit = n2(floor(u * 9.) * .45 + 7.); return (h1(c) - .5) * .16 + (e < .035 ? -.42 : e < .06 ? .1 : 0.) + (pit > .84 ? -.16 : 0.) + (h1(floor(u * 12.)) - .5) * .07; }
float pattern(vec2 u, float k){
  if (k < .5) return (h1(floor(u * 16.)) - .5) * .08;
  if (k < 1.5) return (h1(vec2(floor(u.x * 15.), floor(u.y * 2.6 + h1(vec2(floor(u.x * 15.), 3.)) * 4.))) - .5) * .42 + (h1(floor(u * 16.)) - .5) * .1;
  if (k < 2.5) { float b = u.x * 4.2, f = fract(b); return (h1(vec2(floor(b), 1.)) - .5) * .24 + (f < .09 ? -.45 : 0.) + (h1(vec2(floor(u.x * 26.), floor(u.y * 3.))) - .5) * .2; }
  if (k < 3.5) { float r = u.y * 2.6, f = fract(r + h1(vec2(floor(u.x * 13.), floor(r))) * .22); return (h1(vec2(floor(u.x * 24.), floor(r * 2.))) - .5) * .5 + (f < .16 ? -.32 : f > .8 ? .12 : 0.); }
  if (k < 4.5) { float r = floor(u.y * 3.2); vec2 g = vec2(u.x * 1.7 + mod(r, 2.) * .5, u.y * 3.2), f = fract(g); return (h1(vec2(floor(g.x), r)) - .5) * .3 + (f.x < .06 || f.y < .1 ? -.34 : 0.) + (h1(floor(u * 14.)) - .5) * .1; }
  if (k < 5.5) return (n2(floor(u * 9.) * .5) - .5) * .5 + (h1(floor(u * 9.)) - .5) * .18;
  if (k < 6.5) return (n2(floor(u * 10.) * .22) - .5) * .4 + (h1(floor(u * 10.)) - .5) * .15;
  if (k < 7.5) return (h1(floor(u * vec2(22., 9.))) - .5) * .13;
  if (k < 8.5) return (n2(vec2(u.x * 5., u.y * 9.)) - .5) * .34 + (h1(floor(u * 20.)) - .5) * .08;
  if (k < 10.5) return (h1(vec2(floor(u.x * 26.), floor(u.y * 9.))) - .5) * .3;
  if (k < 12.5) return sin(u.y * 24. + n2(u * 6.) * 5.) > .45 ? -.68 : (h1(floor(u * 20.)) - .5) * .14;
  if (k < 13.5) return (n2(floor(u * 18.) * .4) - .5) * .28;
  if (k < 14.5) return (n2(floor(u * 16.) * .4) - .5) * .1;
  return (h1(vec2(floor(u.x * 18.), floor(u.y * 6.))) - .5) * .26;
}
vec3 detail(vec3 c){
  float d = 1. / gl_FragCoord.w, fade = clamp(1.35 - d / 42., 0., 1.), k = vTx.z; vec2 u = vTx.xy;
  if (k > 8.9 && k < 9.96) { // ground: pave share sits in the fraction, so stone and earth meet in a crisp ragged edge
    float p = (k - 9.) / .9 + (n2(floor(u * 4.) * .6) - .5) * .5; if (p > .5) return c * (1. + slab(u) * fade);
    float s = h1(floor(u * 7.)), g = (n2(u * .55) - .5) * .22 + ((n2(floor(u * 7.) * .3) - .5) * .26 + (s - .5) * .13) * fade; return c * (1. + g);
  }
  if (k > 10.9 && k < 11.1) { vec2 q = floor(u * 5.) / 5.; float w = sin(q.x * 1.1 + uT * .8 + sin(q.y * .9 + uT * .5) * 1.6) * sin(q.y * 1.3 - uT * .6 + sin(q.x * .7) * 1.4); return c * (1. + w * .12) + (w > .82 ? .16 * fade : 0.); }
  return c * (1. + pattern(u, k) * fade);
}`;
  const time = { value: 0 };
  // A little contrast and a warm light / cool shadow split, in place of a costly full-screen filter.
  const GRADE = 'vec3 gc = clamp(gl_FragColor.rgb, 0., 1.); gc = mix(gc, gc * gc * (3. - 2. * gc), .26); float gl = dot(gc, vec3(.3, .59, .11)); gc = mix(vec3(gl), gc, .88); gc += mix(vec3(-.012, .0, .03), vec3(.035, .014, -.03), smoothstep(.15, .75, gl)); gl_FragColor.rgb = gc;\n#include <fog_fragment>';
  function patch(m) {
    m.onBeforeCompile = s => {
      s.uniforms.uT = time; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 tx; varying vec3 vTx;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvTx = tx;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + PATTERN).replace('#include <color_fragment>', '#include <color_fragment>\nif (vTx.z > 19.) { totalEmissiveRadiance = diffuseColor.rgb; diffuseColor.rgb = vec3(0.); } else if (vTx.z > 15.5) { diffuseColor.rgb *= .82 + h1(vec2(floor(vTx.x * 3.), floor(vTx.y * .9))) * .3; totalEmissiveRadiance = diffuseColor.rgb * .5; diffuseColor.rgb *= .62; } else diffuseColor.rgb = detail(diffuseColor.rgb);').replace('#include <fog_fragment>', GRADE);
    }; m.customProgramCacheKey = () => 'shape'; return m;
  }
  // houses: the roof is left out of the one you are in, and so are the walls between you and the camera
  const cut = { at: { value: new THREE.Vector4() }, size: { value: new THREE.Vector4() }, side: { value: new THREE.Vector2() }, edge: { value: new THREE.Vector2(.45, .34) }, who: { value: new THREE.Vector4() }, eye: { value: new THREE.Vector3() } };
  // tall houses and walls between you and the camera open up around you, with a ragged edge
  const PEEK = 'if (uW.w > 0.) { vec3 pd = uW.xyz - uE, pc = vCut - uE; float pt = dot(pc, pd) / dot(pd, pd), pr = length(pc - pd * pt); if (pt < .94 && vCut.y > uW.y - .1 && (pr < 2.6 + 2.4 * (1. - pt) + .4 * fract(sin(dot(floor(gl_FragCoord.xy * .5), vec2(12.9898, 78.233))) * 43758.5453) || length(pc) < 5.)) discard; }\n';
  const CUT = 'if (uS.x > 0.) { vec2 cd = vCut.xz - uA.xy; float cu = cd.x * uA.w - cd.y * uA.z, cv = cd.x * uA.z + cd.y * uA.w; if (abs(cu) < uS.x + uM.x && cv > -uS.y - uM.x - .25 && cv < uS.y + uM.x + 1.05 && vCut.y > (uD.x * cu > uS.x - uM.y || uD.y * cv > uS.y - uM.y ? uS.w : uS.z)) discard; }\n';
  function open(m, shadow) { const old = m.onBeforeCompile; m.onBeforeCompile = s => { if (old) old(s); s.uniforms.uA = cut.at; s.uniforms.uS = cut.size; s.uniforms.uD = cut.side; s.uniforms.uM = cut.edge; s.uniforms.uW = cut.who; s.uniforms.uE = cut.eye; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCut;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCut = (modelMatrix * vec4(position, 1.)).xyz;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCut; uniform vec4 uA, uS; uniform vec2 uD, uM; uniform vec4 uW; uniform vec3 uE;').replace('#include <clipping_planes_fragment>', CUT + (shadow ? '' : PEEK) + '#include <clipping_planes_fragment>'); }; m.customProgramCacheKey = () => shadow ? 'cutdepth' : 'cut'; return m; }
  const HOUSE = open(patch(new THREE.MeshLambertMaterial({ vertexColors: true }))), HOUSE_DEPTH = open(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), 1);
  const MAT = patch(new THREE.MeshLambertMaterial({ vertexColors: true })), WATER = patch(new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: .84 }));

  // ---- collecting vertices ----
  let P, N, C, X, I; const col = new THREE.Color(), c2 = new THREE.Color(), v = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), M = new THREE.Matrix4(), NM = new THREE.Matrix3(), Q = new THREE.Quaternion(), E = new THREE.Euler();
  const hash = (i, j = 0) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };
  const place = (p = [0, 0, 0], s = 1, r = [0, 0, 0]) => { M.compose(v.set(...p), Q.setFromEuler(E.set(...r)), Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s)); NM.getNormalMatrix(M); };
  const vert = (p, n, c, x) => { P.push(p.x, p.y, p.z); N.push(n.x, n.y, n.z); C.push(c.r, c.g, c.b); X.push(...x); return P.length / 3 - 1; };

  // one flat face: its own three corners, one normal, and a slight tone of its own
  function facet(t) {
    a.set(P[t[1] * 3] - P[t[0] * 3], P[t[1] * 3 + 1] - P[t[0] * 3 + 1], P[t[1] * 3 + 2] - P[t[0] * 3 + 2]); b.set(P[t[2] * 3] - P[t[0] * 3], P[t[2] * 3 + 1] - P[t[0] * 3 + 1], P[t[2] * 3 + 2] - P[t[0] * 3 + 2]); a.cross(b).normalize();
    const k = P.length / 3, tone = .965 + hash(k, 2) * .07; for (const i of t) { P.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); N.push(a.x, a.y, a.z); C.push(C[i * 3] * tone, C[i * 3 + 1] * tone, C[i * 3 + 2] * tone); X.push(X[i * 3], X[i * 3 + 1], X[i * 3 + 2]); } I.push(k, k + 1, k + 2);
  }
  const few = n => n >= 14 ? 10 : n >= 12 ? 8 : n >= 9 ? 7 : n >= 6 ? 6 : n;

  // rings: [{pts: [[x,y,z]...], c: centre, v: distance along, col, w: girth}], every ring has the same number of points
  function skin(rings, o) {
    const n = rings[0].pts.length, base = P.length / 3, kind = K[o.k || 'plain'], pos = [], nor = [];
    for (const r of rings) for (let i = 0; i <= n; i++) { const q = r.pts[i % n]; pos.push(new THREE.Vector3(q[0], q[1], q[2])); nor.push(new THREE.Vector3()); }
    const W = n + 1, tri = []; let sign = 0;
    for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < n; i++) { const p = j * W + i; tri.push([p, p + 1, p + W], [p + 1, p + W + 1, p + W]); }
    for (const t of tri) { a.subVectors(pos[t[1]], pos[t[0]]); b.subVectors(pos[t[2]], pos[t[0]]); a.cross(b); const cen = rings[Math.floor(t[0] / W)].c; sign += a.dot(b.set(pos[t[0]].x - cen[0], pos[t[0]].y - cen[1], pos[t[0]].z - cen[2])); for (const i of t) nor[i].add(a); }
    const f = sign < 0 ? -1 : 1; for (let j = 0; j < rings.length; j++) { nor[j * W].add(nor[j * W + n]); nor[j * W + n].copy(nor[j * W]); }
    rings.forEach((r, j) => { for (let i = 0; i <= n; i++) { const k = j * W + i, p = pos[k], q = nor[k].multiplyScalar(f); col.set(r.col || o.col); if (o.belly && r.low && r.low[i % n]) col.set(o.belly); p.applyMatrix4(M); q.applyMatrix3(NM).normalize(); vert(p, q, col, [i / n * r.w, r.v, kind]); } });
    for (const t of tri) facet(f > 0 ? [base + t[0], base + t[1], base + t[2]] : [base + t[0], base + t[2], base + t[1]]);
    if (o.cap !== false) for (const e of [0, rings.length - 1]) { const r = rings[e], m = rings[e ? e - 1 : 1], d = v.set(r.c[0] - m.c[0], r.c[1] - m.c[1], r.c[2] - m.c[2]).applyMatrix3(NM).normalize().clone(); if (!d.lengthSq()) continue; col.set(o.capCol || r.col || o.col); const s = P.length / 3; vert(new THREE.Vector3(...r.c).applyMatrix4(M), d, col, [0, 0, kind]); for (let i = 0; i < n; i++) vert(pos[e * W + i], d, col, [(i / n) * r.w, .1, kind]); for (let i = 0; i < n; i++) (e ? 1 : -1) * f > 0 ? I.push(s, s + 1 + i, s + 1 + (i + 1) % n) : I.push(s, s + 1 + (i + 1) % n, s + 1 + i); }
  }
  // L: rings along an axis. sections = [along, radius a, radius b, offset a, offset b, colour]
  function loft(o) {
    const n = o.sides || few(o.n || 8), q = o.q || 1, z = o.ax === 'z', e = x => Math.sign(x) * Math.pow(Math.abs(x), q);
    skin(o.sec.map(([y, ra, rb = ra, oa = 0, ob = 0, c], j) => { const pts = [], low = []; for (let i = 0; i < n; i++) { const t = (i + (o.turn == null ? .5 : o.turn)) / n * Math.PI * 2, k = o.jit ? 1 + (hash(i + j * 13, o.seed || 1) - .5) * o.jit : o.zig && i % 2 ? 1 - o.zig * Math.max(0, 1 - j / (o.sec.length - 1)) : 1, u = e(Math.sin(t)) * ra * k + oa, w = -e(Math.cos(t)) * rb * k + ob; pts.push(z ? [u, w, y] : [u, y, w]); low.push(-Math.cos(t) < -.25); } return { pts, low, c: z ? [oa, ob, y] : [oa, y, ob], v: y, w: Math.max(.2, (ra + rb) * 3.1), col: c }; }), o);
  }
  // T: rings along a path of [x, y, z, radius, colour]
  function tube(o) {
    const n = few(o.n || 6), l = o.pts, F = o.flat || 1; let dist = 0; const up = new THREE.Vector3(...(o.up || [.13, .2, 1]));
    skin(l.map((p, j) => { const q = l[Math.max(0, j - 1)], r = l[Math.min(l.length - 1, j + 1)]; if (j) dist += Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); const d = new THREE.Vector3(r[0] - q[0], r[1] - q[1], r[2] - q[2]).normalize(), s = new THREE.Vector3().crossVectors(up, d).normalize(), t = new THREE.Vector3().crossVectors(d, s), pts = []; for (let i = 0; i < n; i++) { const g = i / n * Math.PI * 2, x = Math.sin(g) * p[3], y = Math.cos(g) * p[3] * F, k = o.jit ? 1 + (hash(i + j * 7, o.seed || 1) - .5) * o.jit : 1; pts.push([p[0] + (s.x * x + t.x * y) * k, p[1] + (s.y * x + t.y * y) * k, p[2] + (s.z * x + t.z * y) * k]); } return { pts, c: [p[0], p[1], p[2]], v: dist, w: Math.max(.15, p[3] * 6.2), col: p[4] }; }), o);
  }
  // S: a thin sheet from a grid of points, visible from both sides (capes, wings, cloth)
  function sheet(o) {
    const R = o.rows, m = R[0].length, pos = R.flat().map(p => new THREE.Vector3(...p)), nor = pos.map(() => new THREE.Vector3()), tri = [], kind = K[o.k || 'cloth'];
    for (let j = 0; j < R.length - 1; j++) for (let i = 0; i < m - 1; i++) { const p = j * m + i; tri.push([p, p + m, p + 1], [p + 1, p + m, p + m + 1]); }
    for (const t of tri) { a.subVectors(pos[t[1]], pos[t[0]]); b.subVectors(pos[t[2]], pos[t[0]]); a.cross(b); for (const i of t) nor[i].add(a); }
    const base = P.length / 3, L = pos.length; for (const s of [1, -1]) pos.forEach((p, i) => { const j = Math.floor(i / m), h = i % m, edge = o.trim && (j === R.length - 1 || !h || h === m - 1); col.set(edge ? o.trim : o.cols ? o.cols[j] : o.col); vert(p.clone().applyMatrix4(M), nor[i].clone().multiplyScalar(s).applyMatrix3(NM).normalize(), col, [p.x + p.z * .5, p.y, kind]); });
    for (const t of tri) { facet([base + t[0], base + t[1], base + t[2]]); facet([base + L + t[0], base + L + t[2], base + L + t[1]]); }
  }
  // plain solids for masonry, tools and stones
  const geo = {}, noise = (g, s, amt) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = 1 + (hash(Math.round(v.x * 50) + Math.round(v.y * 50) * 3.1, Math.round(v.z * 50) + s) - .5) * amt; p.setXYZ(i, v.x * k, v.y * k, v.z * k); } g.computeVertexNormals(); return g; };
  const flat = g => { g = g.toNonIndexed(); g.computeVertexNormals(); return g; };
  const SOLID = {
    box: () => new THREE.BoxGeometry(1, 1, 1), ico: () => new THREE.IcosahedronGeometry(.5, 0), oct: () => new THREE.OctahedronGeometry(.5, 0), pyr: () => new THREE.ConeGeometry(.71, 1, 4).rotateY(Math.PI / 4),
    ball: () => flat(new THREE.SphereGeometry(.5, 7, 5)), cone: () => flat(new THREE.ConeGeometry(.5, 1, 7)), cyl: () => flat(new THREE.CylinderGeometry(.5, .5, 1, 7)), tap: () => flat(new THREE.CylinderGeometry(.32, .5, 1, 7)), tor: () => flat(new THREE.TorusGeometry(.42, .08, 4, 12)),
    rk0: () => noise(new THREE.IcosahedronGeometry(.5, 1), 1, .42), rk1: () => noise(new THREE.IcosahedronGeometry(.5, 1), 5, .42), rk2: () => noise(new THREE.IcosahedronGeometry(.5, 1), 9, .5),
  };
  function solid([s, c, p, z, r, k = s.startsWith('rk') ? 'rock' : 'plain'], pi) {
    const g = geo[s] || (geo[s] = SOLID[s]()), A = g.attributes, sc = Array.isArray(z) ? z : [z, z, z], base = P.length / 3; place(p, sc, r); col.set(c); const kind = K[k];
    for (let i = 0; i < A.position.count; i++) {
      v.fromBufferAttribute(A.position, i); a.fromBufferAttribute(A.normal, i); const x = v.x * sc[0], y = v.y * sc[1], w = v.z * sc[2], ax = Math.abs(a.x), ay = Math.abs(a.y), az = Math.abs(a.z), round = /cone|cyl|tap|ball/.test(s) && ay < .9;
      const uv = round ? [A.uv.getX(i) * (sc[0] + sc[2]) * 1.57, y] : ay > ax && ay > az ? [x, w] : ax > az ? [w, y] : [x, y]; const f = .97 + hash(pi, 4) * .06; c2.copy(col).multiplyScalar(f); vert(v.applyMatrix4(M), a.applyMatrix3(NM).normalize(), c2, [uv[0] + pi * .37, uv[1], kind]);
    }
    if (g.index) for (const i of g.index.array) I.push(base + i); else for (let i = 0; i < A.position.count; i++) I.push(base + i);
  }
  function merge(parts) {
    P = []; N = []; C = []; X = []; I = [];
    parts.forEach((p, i) => { if (Array.isArray(p)) return solid(p, i); place(p.p, p.s, p.r); (p.sec ? loft : p.pts ? tube : sheet)(p); });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('tx', new THREE.Float32BufferAttribute(X, 3)); g.setIndex(I); g.computeBoundingSphere(); return g;
  }
  const L = (col, sec, o) => ({ col, sec, ...o }), T = (col, pts, o) => ({ col, pts, ...o }), S = (col, rows, o) => ({ col, rows, ...o });

  // ---- leaf cards: small cut-out pictures, drawn here as pixels ----
  const CELL = { broad: 0, needle: 1, grass: 2, frond: 3, strand: 4 };
  const tex = (() => {
    const c = document.createElement('canvas'), Z = 64; c.width = Z * 8; c.height = Z; const g = c.getContext('2d'); let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, px = (x, y, l, w = 2, h = 2) => { l = Math.round(l); g.fillStyle = `rgb(${l},${l},${l})`; g.fillRect(Math.round(x), Math.round(y), w, h); };
    for (let i = 0; i < 150; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * 27, x = 32 + Math.cos(a) * d, y = 32 + Math.sin(a) * d * .92, l = 165 + (32 - y) * 1.6 + r() * 50; px(x - 2, y - 1, l, 5, 3); px(x - 1, y - 2, l, 3, 5); }
    for (let k = 0; k < 13; k++) { const y = 6 + k * 4.3, w = 5 + k * 1.95; for (let x = -w; x <= w; x += 2) if (r() > .12) px(96 + x, y + Math.abs(x) * .28, 150 + r() * 85 - Math.abs(x), 2, 5); } px(95, 0, 120, 3, 58);
    for (let k = 0; k < 24; k++) { const x0 = 132 + r() * 56, h = 26 + r() * 34, lean = (r() - .5) * 16; for (let y = 0; y < h; y += 2) px(x0 + lean * (y / h) ** 2, 62 - y, 120 + y * 2 + r() * 25, y > h * .7 ? 2 : 3, 2); }
    for (let x = 2; x < 62; x += 2) { const w = Math.sin(x / 64 * 3.14) * 25 + 3; for (let y = -w; y <= w; y += 2) if ((x + Math.abs(y) * .9) % 7 < 4.6) px(192 + x, 32 + y, 150 + r() * 60 + (Math.abs(y) < 2 ? 40 : 0)); }
    for (let k = 0; k < 17; k++) { const x0 = 258 + k * 3.5, h = 34 + r() * 28; for (let y = 0; y < h; y += 2) px(x0 + Math.sin(y * .2 + k) * 1.6, y, 215 - y + r() * 45, 3, 2); }
    const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.LinearMipmapLinearFilter; return t;
  })();
  function leafMat(sway) {
    const m = new THREE.MeshLambertMaterial({ vertexColors: true, map: tex, alphaTest: .42, side: THREE.DoubleSide }), SW = `#include <begin_vertex>\nfloat wp = uT * 1.5 + dot(vec2(1.), vec2(position.x, position.z)) * .6;\n#ifdef USE_INSTANCING\nwp += instanceMatrix[3].x * .5 + instanceMatrix[3].z * .3;\n#endif\ntransformed.xz += vec2(sin(wp), cos(wp * .8)) * position.y * ${sway};`;
    m.onBeforeCompile = s => { s.uniforms.uT = time; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <begin_vertex>', SW); s.fragmentShader = s.fragmentShader.split('( gl_FrontFacing )').join('( true )').replace('#include <fog_fragment>', GRADE); };
    m.customProgramCacheKey = () => 'leaf' + sway; return m;
  }
  const LEAF = leafMat('.012'), GRASS = leafMat('.13'), DEPTH = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tex, alphaTest: .42 });
  // card = { cell, c: colour, p: centre, w, h, r: [x,y,z], n: normal, top: colour at the top }
  function cards(l) {
    const p = [], n = [], c = [], u = [], ix = []; l.forEach((q, i) => { if (q.q) M.compose(v.set(...q.p), q.q, new THREE.Vector3(1, 1, 1)); else { E.order = 'YXZ'; place(q.p, 1, q.r); E.order = 'XYZ'; } const s = CELL[q.cell] / 8, y0 = q.foot ? 0 : -q.h / 2, nn = new THREE.Vector3(...(q.n || [0, 1, 0])).normalize(); [[-1, 0], [1, 0], [1, 1], [-1, 1]].forEach(([x, y]) => { v.set(x * q.w / 2, y0 + y * q.h, q.bend && y ? q.bend : 0).applyMatrix4(M); p.push(v.x, v.y, v.z); n.push(nn.x, nn.y, nn.z); col.set(y ? q.top || q.c : q.c); c.push(col.r, col.g, col.b); u.push(s + (x > 0 ? .1235 : .0015), y ? .985 : .015); }); ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); g.computeBoundingSphere(); return g;
  }
  return { K, L, T, S, merge, cards, hash, time, MAT, WATER, HOUSE, HOUSE_DEPTH, cut, LEAF, GRASS, DEPTH, patch, GRADE };
})();
