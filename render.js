// Draws the world with three.js. Reads World and the live objects from Play; never changes the rules.
const Render = (() => {
  const cv = document.getElementById('c'), HALF = World.HALF, N = World.N, H = World.heightAt;
  const touch = matchMedia('(pointer:coarse)').matches, calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const R = new THREE.WebGLRenderer({ canvas: cv, antialias: !touch, powerPreference: 'high-performance' }), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(48, 1, .3, 150);
  const LOOK = { // ground a, ground b, sky, light
    N: ['#86994c', '#66803f', '#b4d3e2', '#ffe9bd'], G: ['#5b8a40', '#45703a', '#a3cdb8', '#f8f0be'], I: ['#8f8570', '#756f62', '#c0bfc0', '#ffe6c2'], T: ['#d8c088', '#a8b475', '#a3d6e8', '#fff0cc'], F: ['#e8eef0', '#c3d4de', '#cfe2ec', '#fff2e0'],
    S: ['#928a50', '#776f45', '#a49cb0', '#ffe8ac'], E: ['#6e4c3f', '#533731', '#d9905f', '#ffcf9f'], H: ['#5f526c', '#493f57', '#75648f', '#e2cbf2'], U: ['#dcb262', '#bfa654', '#f4d59a', '#ffe9b0'], D: ['#e6cb8c', '#d2ae6c', '#f0d8a4', '#fff0c4'],
  };
  const open3 = new THREE.Group(), off = open3.position; scene.add(open3);   // what stands still in the open world. Upstairs in the castle it is moved under your feet: off says how far
  const land = new THREE.Group(); open3.add(land);   // everything above the ground; hidden while you are in a cave
  const C = h => new THREE.Color(h), sky = C(LOOK.N[2]); scene.background = sky; scene.fog = new THREE.Fog(sky, touch ? 26 : 34, touch ? 78 : 104);
  const hemi = new THREE.HemisphereLight('#cfe0f2', '#86704f', .64), sun = new THREE.DirectionalLight('#ffe9bd', .78); scene.add(hemi, sun, sun.target); sun.shadow.mapSize.set(1536, 1536); sun.shadow.bias = -.002;
  Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 1, far: 80 });
  // how much is drawn: [sharpness, how far you see, share of the grass, shadows]. 'auto' starts in the middle and
  // moves along this list by how long a frame really takes, so a slow or hot phone gets a lighter picture instead of a stutter
  const LV = touch ? [[1.4, 78, 1, 0], [1.2, 78, 1, 0], [1, 66, .7, 0], [.85, 56, .45, 0], [.7, 50, .3, 0], [2, 78, 1, 1]] : [[2, 104, 1, 1], [1.5, 104, 1, 1], [1.15, 92, 1, 0], [1, 78, .7, 0], [.8, 62, .4, 0]];
  const FIX = touch ? { high: 5, medium: 2, low: 3 } : { high: 0, medium: 2, low: 3 }; let lv = 0, auto = false, seeFar = LV[0][1], lush = 1, vw = 1, vh = 1;
  const gov = { sum: 0, n: 0, t: 0, calm: 0, from: 0, dud: 0, wait: 0, cap: [] };
  function level(n) { lv = n; const [ratio, far, green, dark] = LV[n]; seeFar = far; lush = green; if (!cave || cave.sky) { scene.fog.near = far / 3; scene.fog.far = far; } R.setPixelRatio(Math.min(devicePixelRatio || 1, ratio)); if (high !== !!dark) { high = !!dark; R.shadowMap.enabled = high; sun.castShadow = high; scene.traverse(o => { if (o.material) o.material.needsUpdate = true; }); } size(); gov.sum = gov.n = 0; gov.wait = 1; }
  // ms: time since the previous frame, given by the game loop when it runs at full speed
  function pace(ms) {
    if (!auto || ms > 400 || view.face) return; if (gov.wait > 0) { gov.wait -= ms / 1000; return; } gov.sum += Math.min(ms, 120); gov.t += ms / 1000; if (++gov.n < 45 && gov.sum < 1800) return; const a = gov.sum / gov.n; gov.sum = gov.n = 0;
    if (gov.from) { gov.dud = a > gov.from * .94 ? gov.dud + 1 : 0; gov.from = 0; if (gov.dud > 1) { gov.dud = 0; gov.hold = gov.t + 90; return level(Math.max(0, lv - 2)); } }   // a lighter picture did not help: give it back
    if (a > 23 && lv < 4 && !(gov.hold > gov.t)) { gov.cap[lv] = gov.t + 240; gov.from = a; gov.calm = 0; return level(lv + 1); }
    if (a < 17.6 && lv) { if ((gov.calm += a * 45 / 1000) > 12 && !(gov.cap[lv - 1] > gov.t)) { gov.calm = 0; level(lv - 1); } } else gov.calm = 0;
  }
  let high = false; function quality(q) { auto = q === 'auto'; gov.dud = gov.from = gov.calm = 0; gov.cap = []; gov.hold = 0; level(auto ? (touch ? 1 : 0) : FIX[q] ?? 1); }
  function size() { const w = vw = cv.clientWidth || innerWidth, h = vh = cv.clientHeight || innerHeight; R.setSize(w, h, false); cam.aspect = w / h; cam.fov = w < h ? 58 : 46; cam.updateProjectionMatrix(); }
  addEventListener('resize', size);

  // ---- terrain, in chunks: colours blend from corner to corner; the same colours feed the minimap ----
  const map = document.createElement('canvas'); map.width = map.height = N; const mg = map.getContext('2d'), CH = 24, W1 = N + 1, c1 = C('#fff'), road = C('#9c7d52'), sand = C('#d8c48e'), pave = C('#918b80'), dirt = C('#8f7448'), LC = {}, lairC = {}; for (const d in LOOK) lairC[d] = C(LOOK[d][1]).multiplyScalar(.45); for (const d in LOOK) LC[d] = LOOK[d].slice(0, 2).map(C);
  const pools = [...World.ponds, ...World.lakes], nearPond = (x, z, q) => pools.some(p => Math.abs(x - p.x) < p.r * 1.3 + q && Math.abs(z - p.z) < p.r * 1.3 + q && Math.hypot(x - p.x, z - p.z) < World.edgeOf(p, x, z) + q);
  // bare rock where the ground is steep, snow on the high tops
  const crag = C('#7d766c'), snow = C('#eef2f3'), dune = [C(LOOK.D[0]), C(LOOK.D[1])]; function steep(x, z, y) { const s = Math.hypot(H(x + 1, z) - H(x - 1, z), H(x, z + 1) - H(x, z - 1)) / 2; if (s > .7) c1.lerp(crag, Math.min(.85, (s - .7) * 1.4)); if (y > 21) c1.lerp(snow, Math.min(.9, (y - 21) / 7) * (s > 1.5 ? .45 : 1)); }
  // returns how much of this corner is stone paving; the colour ends up in c1
  function ground(x, z, y) {
    c1.setRGB(0, 0, 0); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]]) { const L = LC[World.regionAt(x + a * 1.2, z + b * 1.2)], n = World.noise(x * .22, z * .22); c1.r += (L[0].r + (L[1].r - L[0].r) * n) / 5; c1.g += (L[0].g + (L[1].g - L[0].g) * n) / 5; c1.b += (L[0].b + (L[1].b - L[0].b) * n) / 5; }
    const worn = World.noise(x * .16 + 30, z * .16); if (worn > .68) c1.lerp(dirt, (worn - .68) * 1.6); const wet = World.riverDist(x, z); if (y < .35 && World.shoreAt(x, z) < 9 || wet < .9 || nearPond(x, z, .9)) c1.lerp(sand, .75); const dry = World.sandAt(x, z); if (dry > -.12) { const n = World.noise(x * .09, z * .09 + 5), t = Math.min(1, (dry + .12) * 5) * (wet < 1.5 ? .3 : 1); c1.lerp(dune[0], t).lerp(dune[1], t * n * .6); } steep(x, z, y); const w = World.roadDist(x, z); if (w < 2.1) c1.lerp(road, Math.min(1, 2.1 - w) * .85);
    const f = .95 + World.hash(Math.round(x), Math.round(z)) * .1, p = World.paveAt(x, z); c1.multiplyScalar(f); for (const l of [...World.lairs, ...World.nests]) { const q = Math.hypot(x - l.x, z - l.z); if (q < l.r + 1) c1.lerp(lairC[l.d], Math.min(.6, (l.r + 1 - q) * .3)); } if (p > 0) c1.lerp(pave, p); return p;
  }
  // a piece of land is made when you come near it, and drawn on the minimap at the same time
  const PC = { E: '#ff7a2a', H: '#6a3fae', F: '#a6e2f6', S: '#6f86c8', U: '#f0c050', G: '#3f9a86', I: '#5f7f94' }; mg.fillStyle = '#2a5f86'; mg.fillRect(0, 0, N, N);
  const hvAt = (i, j) => World.hv[Math.min(N, Math.max(0, j)) * W1 + Math.min(N, Math.max(0, i))]; let landQ = []; for (let cz = 0; cz < N; cz += CH) for (let cx = 0; cx < N; cx += CH) { let above = false; for (let j = cz; j <= cz + CH && !above; j++) for (let i = cx; i <= cx + CH; i++) if (hvAt(i, j) > -2.2) { above = true; break; } if (above) landQ.push([cx, cz, cx + CH / 2 - HALF, cz + CH / 2 - HALF]); }
  // everything that is made when you come near is taken down again when you are far away: x, z, r and how to take it down
  const made = [], drop = (g, geos = 1) => { open3.remove(g); if (geos) g.traverse(o => o.geometry && o.geometry.dispose()); }, forget = (l, f) => { for (let i = l.length; i--;) if (f(l[i])) l.splice(i, 1); };
  function raiseLand([cx, cz, mx, mz]) {
    const pos = [], nor = [], col = [], tx = [], ix = [], P = pools.filter(p => Math.abs(p.x - mx) < 30 + p.r && Math.abs(p.z - mz) < 30 + p.r);
    for (let j = cz; j <= cz + CH; j++) for (let i = cx; i <= cx + CH; i++) {
      const x = i - HALF - .5, z = j - HALF - .5, y = hvAt(i, j), nx = hvAt(i - 1, j) - hvAt(i + 1, j), nz = hvAt(i, j - 1) - hvAt(i, j + 1), l = Math.hypot(nx, 2, nz), s = ground(x, z, y);
      pos.push(x, y, z); nor.push(nx / l, 2 / l, nz / l); col.push(c1.r, c1.g, c1.b); tx.push(x, z, 9 + s * .9); if (y >= 0) { const w = P.find(p => Math.hypot(x - p.x, z - p.z) < World.edgeOf(p, x, z) + .4); mg.fillStyle = w ? PC[w.d] || '#3f93c4' : World.riverDist(x, z) < .2 ? '#3f93c4' : '#' + c1.getHexString(); mg.fillRect(i, j, 1, 1); }
      if (j < cz + CH && i < cx + CH) { const k = (j - cz) * (CH + 1) + i - cx, q = k + CH + 1; World.hash(i, j) > .5 ? ix.push(k, q, k + 1, k + 1, q, q + 1) : ix.push(k, q, q + 1, k, q + 1, k + 1); }
    }
    const g = new THREE.BufferGeometry(); for (const [n, l] of [['position', pos], ['normal', nor], ['color', col], ['tx', tx]]) g.setAttribute(n, new THREE.Float32BufferAttribute(l, 3)); g.setIndex(ix); const m = new THREE.Mesh(g, Models.MAT); m.receiveShadow = true; m.matrixAutoUpdate = false; land.add(m); made.push({ x: mx, z: mz, r: 175, off() { land.remove(m); g.dispose(); landQ.push([cx, cz, mx, mz]); } });
  }
  function water(g, hex, k = 11) { const p = g.attributes.position, n = p.count, c = C(hex), col = [], tx = []; for (let i = 0; i < n; i++) { col.push(c.r, c.g, c.b); tx.push(p.getX(i), p.getZ(i), k); } g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('tx', new THREE.Float32BufferAttribute(tx, 3)); return new THREE.Mesh(g, Shape.WATER); }
  const sea = water(new THREE.PlaneGeometry(2800, 2800, 28, 28).rotateX(-Math.PI / 2), '#3a86a6'); sea.position.y = -.12; land.add(sea);
  const night = { value: 0 };
  // sky: a soft gradient with pixel clouds and a low warm sun
  const dome = new THREE.Mesh(new THREE.SphereGeometry(110, 24, 12), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { c: { value: sky }, uT: Shape.time, uN: night }, vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `varying vec3 p; uniform vec3 c; uniform float uT, uN;
float h(vec2 q){ vec3 a = fract(vec3(q.xyx) * .1031); a += dot(a, a.yzx + 33.33); return fract((a.x + a.y) * a.z); } float n(vec2 q){ vec2 i = floor(q), f = fract(q); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
void main(){ vec3 d = normalize(p); float y = max(d.y, 0.); vec3 k = mix(c, c * vec3(.42, .62, .86), smoothstep(.02, .6, y)); vec2 u = floor(d.xz / (y + .16) * 26.) / 26.; float q = n(u * 1.6 + uT * .012) * .6 + n(u * 4.1 + uT * .02) * .4; k = mix(k, mix(c, vec3(1., .97, .9), .75), smoothstep(.5, .72, q) * smoothstep(.03, .16, y) * .8); float s = max(dot(d, normalize(vec3(14., 11., 10.))), 0.); k += mix(vec3(1., .8, .5), vec3(.5, .6, .8), uN) * (pow(s, 9.) * .22 * (1. - uN * .6) + smoothstep(.994, .996, s) * .8); vec2 st = floor(d.xz / (y + .3) * 90.); k += uN * step(.9965, h(st)) * smoothstep(.05, .3, y) * (.5 + .5 * sin(uT * 2. + st.x)) * .9; gl_FragColor = vec4(k, 1.); }` })); dome.renderOrder = -1; dome.frustumCulled = false; land.add(dome);
  for (const p of pools) {
    const V = [p.x, p.y, p.z], X = [], n = 28; for (let i = 0; i <= n; i++) { const a = i / n * 6.2832, x = p.x + Math.sin(a), z = p.z + Math.cos(a), e = World.edgeOf(p, x, z) + .5, u = p.x + Math.sin(a) * e, v = p.z + Math.cos(a) * e; V.push(u, p.y, v); if (i) X.push(0, i, i + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); g.setIndex(X); g.computeVertexNormals(); land.add(water(g, PC[p.d] || '#3f93b4', p.d === 'E' ? 20 : 11));
  }
  // rivers: a ribbon that follows the bed down to the sea
  for (const r of World.rivers) {
    const V = [], X = [], P = r.p; P.forEach(([x, z, y, w], i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l * (w + .75), nz = (b[0] - a[0]) / l * (w + .75); V.push(x + nx, y + .02, z + nz, x - nx, y + .02, z - nz); if (i && !(y < -.1 && P[i - 1][2] < -.1)) { const k = i * 2; X.push(k - 2, k, k - 1, k - 1, k, k + 1); } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); g.setIndex(X); g.computeVertexNormals(); const m = water(g, '#3f93b4'); m.material.side = THREE.DoubleSide; land.add(m);
  }
  const spin = [], far = [], heart = [];
  // bridges: planks on beams, with a railing on both sides
  for (const b of World.bridges) {
    const [ax, az] = b.a, [bx, bz] = b.b, l = Math.hypot(bx - ax, bz - az) + 1.6, n = Math.round(l / .5), Q = [['box', '#5c4028', [-1.1, -.22, 0], [.22, .3, l], , 'bark'], ['box', '#5c4028', [1.1, -.22, 0], [.22, .3, l], , 'bark']]; for (let i = 0; i < n; i++) Q.push(['box', i % 3 ? '#8a6238' : '#7a5534', [0, -.07, (i + .5) * l / n - l / 2], [2.9, .13, l / n - .05], , 'plank']);
    for (const s of [-1.35, 1.35]) { Q.push(['box', '#74512f', [s, .92, 0], [.12, .12, l], , 'plank']); for (let i = 0; i <= 4; i++) Q.push(['box', '#5c4028', [s, .1, (i / 4 - .5) * (l - .2)], [.16, 1.8, .16], , 'plank']); }
    const m = Models.mesh(Q); m.position.set((ax + bx) / 2, b.y + .02, (az + bz) / 2); m.rotation.y = Math.atan2(bx - ax, bz - az); land.add(m); far.push([m, m.position.x, m.position.z, 105]);
  }

  // ---- instanced scenery, grouped in square cells so far cells are skipped ----
  let grassQ = []; const CELL = 48, groups = {}, dummy = new THREE.Object3D(), ZERO = new THREE.Matrix4().makeScale(0, 0, 0), group = (x, z) => { const i = Math.floor(x / CELL), j = Math.floor(z / CELL), k = i + ',' + j; if (!groups[k]) { const g = groups[k] = new THREE.Group(); g.userData = { x: (i + .5) * CELL, z: (j + .5) * CELL }; open3.add(g); grassQ.push([i, j, g]); } return groups[k]; };
  const qa = new THREE.Quaternion(), byCell = l => { const m = new Map(); for (const e of l) { const g = group(e.x, e.z); m.has(g) ? m.get(g).push(e) : m.set(g, [e]); } return m; };
  const jobs = new Map(), job = (g, f) => jobs.has(g) ? jobs.get(g).push(f) : jobs.set(g, [f]);
  // the trees, rocks and herbs of one cell come and go with the grass: here is only written down what has to be made
  function instances(geom, all, mat = Models.MAT, o = {}) { for (const [g, list] of byCell(all)) job(g, () => { const m = new THREE.InstancedMesh(geom, mat, list.length); m.frustumCulled = false; m.castShadow = !o.flat; m.receiveShadow = !o.flat && mat === Models.MAT; if (mat !== Models.MAT) m.customDepthMaterial = Shape.DEPTH; list.forEach((e, i) => { if (e.down > 0) m.setMatrixAt(i, ZERO); else place(m, i, e); (e.im = e.im || []).push(m); e.ii = i; }); g.add(m); return () => list.forEach(e => { e.im = null; }); }); }
  function place(m, i, e, k = 1) { dummy.position.set(e.x, H(e.x, e.z) - .06, e.z); dummy.rotation.set(0, e.ry || 0, 0); if (e.tilt) dummy.quaternion.premultiply(qa.setFromAxisAngle(e.ax, e.tilt)); dummy.scale.setScalar(e.s * k); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); m.instanceMatrix.needsUpdate = true; }
  const nodes = World.ents.filter(e => e.type === 'node');
  const stumpG = Models.merge([Shape.L('#66492f', [[-.1, .34], [.1, .25], [.42, .21]], { n: 9, k: 'bark', jit: .16, capCol: '#d0a264' })]), grayG = Models.merge([['rk0', '#77736b', [0, .18, 0], [1.2, .75, 1.05]], ['rk1', '#67635c', [.42, .1, .28], [.7, .5, .7]]]);
  for (const T of TIERS) {
    const d = T.d, by = k => nodes.filter(e => e.d === d && e.kind === k);
    const [wood, leaves] = Models.tree(d); instances(wood, by('tree')); instances(leaves, by('tree'), Shape.LEAF); for (const o of new Set(by('ore').map(e => e.t))) instances(Models.rock(d, o), by('ore').filter(e => e.t === o)); instances(Models.herb(d), by('herb')); instances(Models.merge(Models.DECOR[d]), World.decor.filter(e => e.d === d)); if (d === 'N') Site.DRY.forEach((f, v) => instances(Models.merge(f()), World.decor.filter(e => e.d === 'D' && e.v === v)));
    for (const [k, geo] of [['tree', stumpG], ['ore', grayG]]) for (const [g, l] of byCell(by(k))) job(g, () => { const m = new THREE.InstancedMesh(geo, Models.MAT, l.length); m.frustumCulled = false; l.forEach((e, i) => { if (e.down > 0) place(m, i, e); else m.setMatrixAt(i, ZERO); e.sm = m; }); g.add(m); return () => l.forEach(e => { e.sm = null; }); });
  }
  CROPS.forEach((_, t) => instances(Models.crop(t), nodes.filter(e => e.kind === 'crop' && e.t === t)));
  const ripG = new THREE.RingGeometry(.35, .46, 14).rotateX(-Math.PI / 2), ripM = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .7 });
  for (const e of nodes) if (e.kind === 'fish') { e.rip = [0, 1].map(() => { const m = new THREE.Mesh(ripG, ripM); m.position.set(e.x, e.wy + .04, e.z); group(e.x, e.z).add(m); return m; }); e.y = e.wy - .3; }
  function nodeDown(e, down) { if (e.kind === 'fish' || !e.im) return; for (const m of e.im) if (down) { m.setMatrixAt(e.ii, ZERO); m.instanceMatrix.needsUpdate = true; } else place(m, e.ii, e); if (e.sm) { if (down) place(e.sm, e.ii, e); else { e.sm.setMatrixAt(e.ii, ZERO); e.sm.instanceMatrix.needsUpdate = true; } } }
  const FALL = 2.4; // how long a beaten creature lies there; e.fall counts down from it
  // a blow lands: the tree or rock shudders away from the person, and the wound in it grows
  const jolts = new Set(), falls = [], cut = Models.mesh([['ball', '#e2b878', [0, 0, 0], [.16, .07, .2], , 'plain'], ['ball', '#8a5f34', [0, 0, 0], [.1, .035, .26], , 'plain']]), chip = Models.mesh([['rk0', '#3c3a3a', [0, 0, 0], [.2, .07, .2]], ['box', '#3c3a3a', [.1, 0, .06], [.24, .02, .03], [0, .5, 0], 'plain'], ['box', '#3c3a3a', [-.1, 0, .04], [.2, .02, .03], [0, -.7, 0], 'plain']]); cut.visible = chip.visible = false; cut.castShadow = chip.castShadow = false; scene.add(cut, chip); let wound = null;
  function nodeHit(e, x, z, last) {
    const d = Math.hypot(e.x - x, e.z - z) || 1, ux = (e.x - x) / d, uz = (e.z - z) / d; e.ax = new THREE.Vector3(uz, 0, -ux); if (!calm) { e.jolt = 1; jolts.add(e); view.shake = Math.max(view.shake || 0, last ? 1 : .55); }
    if (wound !== e) { wound = e; e.cuts = 0; } e.cuts++; const tree = e.kind === 'tree', m = tree ? cut : chip, k = Math.min(1.5, .7 + e.cuts * .1), y = H(e.x, e.z); (tree ? chip : cut).visible = false; m.visible = !last; m.scale.setScalar(k * (tree ? 1 : e.s));
    if (tree) m.position.set(e.x - ux * .06 - uz * .13, H(x, z) * .8 + y * .2 + .82, e.z - uz * .06 + ux * .13); else m.position.set(e.x - ux * .33 * e.s, y + .5 * e.s, e.z - uz * .33 * e.s); m.rotation.set(0, Math.atan2(ux, uz), 0);
  }
  function stepNodes(dt) {
    for (const e of jolts) { if (!e.im) { jolts.delete(e); continue; } e.jolt -= dt * 3.4; if (e.jolt <= 0 || e.down > 0) { e.tilt = 0; jolts.delete(e); if (!(e.down > 0)) for (const m of e.im) place(m, e.ii, e); continue; } e.tilt = Math.sin((1 - e.jolt) * 15) * e.jolt * e.jolt * (e.kind === 'tree' ? .035 : .05); for (const m of e.im) place(m, e.ii, e); }
    if (wound && (wound.down > 0 || Math.hypot(wound.x - view.x, wound.z - view.z) > 12)) { wound = null; cut.visible = chip.visible = false; }
    for (let i = falls.length - 1; i >= 0; i--) { const f = falls[i]; f.t += dt; const a = Math.min(1.5, .06 * f.t + 1.15 * f.t * f.t * f.t); if (a >= 1.5 && !f.down) { f.down = f.t; const e = f.e; for (let j = 1; j < 5; j++) burst(e.x + f.ux * j * .75, H(e.x + f.ux * j * .75, e.z + f.uz * j * .75) + .4, e.z + f.uz * j * .75, [Models.LEAFC[e.d], '#8a6238'], 8, 2.6); view.shake = 1.3; Sound.play('thud'); } const q = f.down ? f.t - f.down : 0, b = f.down ? 1.5 - Math.abs(Math.sin(q * 9)) * .07 * Math.max(0, 1 - q * 2.5) : a; f.g.quaternion.setFromAxisAngle(f.ax, b); f.g.position.y = f.y - Math.max(0, q - .7) * 1.4; if (q > 1.6) { scene.remove(f.g); falls.splice(i, 1); } }
  }
  // the last blow: a tree tips over, away from who cut it
  function fell(e, x, z) {
    if (e.kind !== 'tree' || calm) return; const d = Math.hypot(e.x - x, e.z - z) || 1, ux = (e.x - x) / d, uz = (e.z - z) / d, g = new THREE.Group(), y = H(e.x, e.z) + .25;
    (e.im || []).forEach(m => { const q = new THREE.Mesh(m.geometry, m.material); q.castShadow = true; if (m.customDepthMaterial) q.customDepthMaterial = m.customDepthMaterial; q.position.y = -.31; q.rotation.y = e.ry || 0; q.scale.setScalar(e.s); g.add(q); }); g.position.set(e.x, y, e.z); scene.add(g); falls.push({ e, g, y, ux, uz, ax: new THREE.Vector3(uz, 0, -ux), t: .12 });
  }
  // grass and tufts: crossed cards that sway in the wind, thick in patches and absent on roads; made per cell when you come near
  const GR = { N: ['#5c7030', '#a9bb58'], G: ['#3f6a2c', '#86b04a'], I: ['#6f6a4a', '#aaa070'], T: ['#8a8c4c', '#cfc983'], F: ['#9fb4b4', '#f0f6f6'], S: ['#77703a', '#cdb95a'], E: ['#4a2e26', '#a8542e'], H: ['#40344f', '#8a68b0'], U: ['#a88436', '#f0cc68'], D: ['#9a8a4c', '#e0cc88'] }, many = touch ? 1500 : 4000, tuft = {};
  function grass([ci, cj, g]) {
    const undo = (jobs.get(g) || []).map(f => f()); made.push({ x: (ci + .5) * CELL, z: (cj + .5) * CELL, r: 170, off() { undo.forEach(f => f()); for (const m of g.children.slice()) if (m.isInstancedMesh) { g.remove(m); m.dispose(); } grassQ.push([ci, cj, g]); } });
    const by = {}; for (let i = 0; i < many; i++) { const k = ci * 731 + cj * 97, x = (ci + World.hash(i, k)) * CELL, z = (cj + World.hash(i, k + 13)) * CELL, X = Math.round(x), Z = Math.round(z); if (World.zoneAt(X, Z) || World.noise(x * .3 + 9, z * .3) < .42 || World.isBlocked(X, Z) || World.roomAt(X, Z) || World.onBridge(X, Z) || H(x, z) < .4) continue; const dry = World.sandAt(x, z) > -.05, d = dry ? 'D' : World.regionAt(X, Z); if (World.hash(i, k + 5) > (dry ? .12 : /[NG]/.test(d) ? 1 : /[EIF]/.test(d) ? .35 : .6) || World.roadDist(x, z) < 1.7 || World.paveAt(x, z) > 0 || nearPond(x, z, .6) || World.nests.some(c => Math.hypot(c.x - x, c.z - z) < 5.4) || World.beds.some(c => Math.abs(c.x - x) < 2 && Math.abs(c.z - z) < 1.7)) continue; (by[d] = by[d] || []).push({ x, z, s: .6 + World.hash(i, 5) * .7, ry: i }); }
    for (const d in by) { const [lo, hi] = GR[d], card = (r, o) => ({ cell: 'grass', c: lo, top: hi, foot: 1, p: [o, 0, o * .5], w: .95, h: .62, r: [0, r, 0], n: [.1, 1, .1] }), l = by[d], m = new THREE.InstancedMesh(tuft[d] = tuft[d] || Shape.cards([card(0, 0), card(1.05, .05), card(2.1, -.05)]), Shape.GRASS, l.length); m.frustumCulled = false; l.forEach((e, i) => place(m, i, e)); m.userData.grass = l.length; g.add(m); }
  }

  // ---- stations, landmarks, labels ----
  const stamps = {}, stamp = (txt, col) => new THREE.Sprite((stamps[txt + col] = stamps[txt + col] || label(txt, col).material)), sized = (s, k = 1) => { s.scale.set(5.2 * k, .98 * k, 1); return s; };
  function label(txt, col) { const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 512; c.height = 96; g.font = '700 46px Cinzel,Georgia,serif'; { const w = g.measureText(txt).width; if (w > 490) g.font = `700 ${Math.floor(46 * 490 / w)}px Cinzel,Georgia,serif`; } g.textAlign = 'center'; g.lineWidth = 9; g.strokeStyle = 'rgba(14,16,32,.9)'; g.lineJoin = 'round'; g.strokeText(txt, 256, 62); g.fillStyle = col || '#f4efe6'; g.fillText(txt, 256, 62); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthWrite: false })); s.scale.set(5.2, .98, 1); s.userData.part = Math.min(1, g.measureText(txt).width / 512 + .03); return s; }
  for (const e of World.ents) if (e.type === 'station' && !e.desk) {
    const g = new THREE.Group(); g.position.set(e.x, e.y, e.z); g.rotation.y = e.st === 'heart' ? 0 : e.ry; let hi = e.big && e.st !== 'way' ? 4.3 : 2.6;
    if (e.st === 'heart') {
      hi = 8.4; g.add(Models.mesh(Models.HEART)); const c = Models.mesh(Models.CRYSTAL), ring = new THREE.Group();
      c.position.y = 4; g.add(c); RING.forEach((d, i) => { const a = World.angOf(i), s = Models.mesh(Models.SHARD(TIERS[TIER_OF[d]].col)); s.position.set(Math.sin(a) * 2.5, 4, -Math.cos(a) * 2.5); s.rotation.y = Math.PI / 2 - a; ring.add(s); }); g.add(ring); spin.push([c, .5, 4], [ring, .22, 0]); heart.push(c, ring);
    } else { const sm = new THREE.Mesh(Town.once('st' + e.st + (e.st === 'bank' ? e.big : e.st === 'way' ? e.d : ''), () => Models.STAT[e.st](e.st === 'bank' ? e.big : e.d)), Models.MAT); sm.castShadow = sm.receiveShadow = true; g.add(sm); if (e.st === 'way') { const m = Models.mesh(Models.STAT_SPIN.way(e.d)); g.add(m); spin.push([m, .8, 1.45]); } }
    const l = sized(stamp(STATIONS[e.st].name)); l.position.y = hi; g.add(l); open3.add(g); far.push([g, e.x, e.z, 64]); far.push([l, e.x, e.z, 26]);
  }
  for (const l of World.landmarks) { const g = new THREE.Group(), lv = Models.landLeaves(l.d); g.position.set(l.x, H(l.x, l.z) - .4, l.z); g.rotation.y = -l.a; g.add(Models.mesh(Models.LAND[l.d]())); if (lv) { const m = new THREE.Mesh(lv, Shape.LEAF); m.castShadow = true; m.customDepthMaterial = Shape.DEPTH; g.add(m); } open3.add(g); far.push([g, l.x, l.z, 105]); }
  const fair = Bazaar.build(); open3.add(fair); far.push([fair, World.bazaar.x, World.bazaar.z, 125]);
  // towns: one mesh each, plus the lit windows that show after sunset
  const lit = []; let townQ = [...World.towns, ...World.cities.flatMap(c => (c.parts || []).map(p => ({ ...c, ...p, part: 1, parts: 0 })))];
  function raise(c, whole) { const ab = whole ? Town.build(c) : Town.bit(c, 4); if (!ab) return false; const [a, b] = ab, g = new THREE.Group(), w = new THREE.Mesh(b, Shape.HOUSE); for (const q of Town.pieces(a)) { const m = new THREE.Mesh(q, Shape.HOUSE); m.customDepthMaterial = Shape.HOUSE_DEPTH; m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; g.add(m); } w.visible = false; g.add(w); const all = [g]; open3.add(g); lit.push(w); far.push([g, c.x, c.z, c.part ? 130 : 105]); made.push({ x: c.x, z: c.z, r: 230, off() { all.forEach((o, i) => drop(o, !i)); forget(far, f => all.includes(f[0])); forget(lit, o => o === w); townQ.push(c); } }); if (c.part) return; const name = (x, z, y, r, t, col, k) => { const s = sized(stamp(t, col), k); s.position.set(x, H(x, z) + y, z); open3.add(s); all.push(s); far.push([s, x, z, r]); }, col = TIERS[TIER_OF[c.d]].col;
    if (c.v) name(...World.loc(c, 180, c.m ? 19 : 12), c.m ? 5.4 : 4.6, 46, c.name, col, 1.2); else if (c.d !== 'N') for (const q of [0, 180]) name(...World.loc(c, q, World.wallR(c, q)), 6.6, 50, c.name, col, 1.4);
    for (const h of c.houses) if (h.shop || h.kind === 0) name(h.x + Math.sin(h.ry) * (h.l / 2 + .6), h.z + Math.cos(h.ry) * (h.l / 2 + .6), h.shop ? 4.1 : 5, 24, h.shop ? SHOPS[h.shop].name : 'Inn', '#ffe9b0', .8); }
  let siteQ = World.marks.slice();
  let keep = null, denOn = false, oddOn = false;
  function raiseSite(c) { if (c.keep) { keep = Keep.build(c); keep.lid.visible = !denOn; keep.den.visible = denOn; open3.add(keep.g); lit.push(keep.lit); far.push([keep.g, c.x, c.z, 108]); const [x, z] = c.keep.tile(0, 24), s = sized(stamp(c.name, '#ffe9b0'), 1.2); s.position.set(x, H(x, z) + 4.8, z); open3.add(s); far.push([s, x, z, 50]); const b = sized(stamp(STATIONS.bank.name)); b.position.set(0, 2.75, -5.4); keep.floors[1].add(b); return; } const g = Site.build(c); g.position.set(c.x, H(c.x, c.z), c.z); g.rotation.y = -c.a; open3.add(g); far.push([g, c.x, c.z, 105]); if (g.lit) lit.push(g.lit); if (g.spin) spin.push(...g.spin); const [x, z] = World.loc(c, 180, c.kind === 'pyramid' ? 11 : 7), s = sized(stamp(c.name, '#ffe9b0'), 1.2); s.position.set(x, H(x, z) + 4.8, z); open3.add(s); far.push([s, x, z, 50]);
    made.push({ x: c.x, z: c.z, r: 230, off() { drop(g); drop(s, 0); forget(far, f => f[0] === g || f[0] === s); if (g.lit) forget(lit, o => o === g.lit); if (g.spin) forget(spin, o => g.spin.includes(o)); siteQ.push(c); } }); }
  // what is near is made now, what is a little further one piece per frame
  function raiseNear(x, z, all) {
    const close = (l, X, Z, r, f) => {
      if (!all) { let at = -1, m = r; for (let i = 0; i < l.length; i++) { const u = X(l[i]) - x; if (u > m || u < -m) continue; const q = Math.hypot(u, Z(l[i]) - z); if (q < m) { m = q; at = i; } } if (at >= 0 && f(l[at]) !== false) l.splice(at, 1); return l; }
      const q = l.map(e => [Math.hypot(X(e) - x, Z(e) - z), e]).filter(e => e[0] < r).sort((a, b) => a[0] - b[0]).map(e => e[1]); q.forEach(e => f(e, all)); return q.length ? l.filter(e => !q.includes(e)) : l; };
    if (World.zoneAt(x, z)) return; const step = frame.n++ % 4;   // each kind has its own frame, so they never come together
    if (frame.n % 40 < 4 || all) for (let i = made.length; i--;) { const o = made[i]; if (Math.max(Math.abs(o.x - x), Math.abs(o.z - z)) > o.r) { made.splice(i, 1); o.off(); } }
    if (all || step === 0) landQ = close(landQ, e => e[2], e => e[3], touch ? 100 : 124, raiseLand); if (all || step === 1) { const c = all ? null : townQ.filter(c => c.part && Math.hypot(c.x - x, c.z - z) < 150).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0]; if (!c || !Town.warm(c)) townQ = close(townQ, c => c.x, c => c.z, 112, raise); } if (all || step === 2) siteQ = close(siteQ, c => c.x, c => c.z, 125, raiseSite);
    if (!all) { if (step === 3) grassQ = close(grassQ, e => (e[0] + .5) * CELL, e => (e[1] + .5) * CELL, 112, grass); return; }
    const q = grassQ.map((e, i) => [Math.hypot((e[0] + .5) * CELL - x, (e[1] + .5) * CELL - z), i]).filter(e => e[0] < 112).sort((a, b) => a[0] - b[0]).slice(0, all ? 99 : 1); for (const [, i] of q.sort((a, b) => b[1] - a[1])) grass(grassQ.splice(i, 1)[0]);
  }
  // fences around meadows and yards, with an opening on one side
  for (const f of World.fences) { const A = []; for (const [x, z, ry] of f.posts) A.push([Town.once('fence', () => Town.fence), x, H(x, z), z, ry]); const m = new THREE.Mesh(Town.join(A), Models.MAT); m.castShadow = m.receiveShadow = true; open3.add(m); far.push([m, f.x, f.z, 90]); }
  for (const l of World.lairs) { const c = l.id === 'dragon' ? null : TIERS[TIER_OF[l.d]].col, P = [], y = H(l.x, l.z); for (let i = 0; i < 10; i++) { const a = i * .628 + .3; P.push(Models.spike(i % 2 ? '#4a4450' : c || TIERS[1 + i % 8].col, Math.sin(a) * l.r, Math.cos(a) * l.r, i % 2 ? 2.2 : 1.5, i % 2 ? .5 : .28, .1, i % 2 ? 'rock' : 'crystal')); } const m = Models.mesh(P); m.position.set(l.x, y, l.z); open3.add(m); far.push([m, l.x, l.z, 80]); }
  for (const e of World.ents) if (e.type === 'stone') { const m = new THREE.Mesh(Town.once('stone' + e.d, () => Town.stone(e.d)), Models.MAT); m.castShadow = true; m.position.set(e.x, e.y, e.z); m.rotation.y = e.ry; open3.add(m); far.push([m, e.x, e.z, 60]); }
  const cacheG = Models.merge([['oct', '#fff2b0', [0, .5, 0], [.2, .32, .2], , 'glow'], Shape.L('#8a6238', [[0, .26, .2], [.14, .24, .18], [.2, .05]], { n: 6, k: 'leather' })]);
  for (const e of World.ents) if (e.type === 'cache') { const m = e.m3 = new THREE.Mesh(cacheG, Models.MAT); m.position.set(e.x, e.y, e.z); m.visible = false; scene.add(m); }

  // ---- under the ground: the rooms are made when you first go in ----
  const caves = {}; let cave = null; const torches = [0, 1].map(() => { const l = new THREE.PointLight('#ffb066', 0, 13, 1.5); scene.add(l); return l; });
  function enter(k) {
    const up = World.zones[k]; if (up && up.sky) { const a = World.siteOf[up.id].keep, b = up.house; off.set(b.x - a.x, -(a.y + .11 + up.no * Castle.H), b.z - a.z); if (!keep) raiseNear(a.x, a.z, true); } else off.set(0, 0, 0);
    if (cave) cave.g.visible = false; cave = k ? caves[k] || (caves[k] = up.vale ? (lit.push(Valley.lit), Valley.scene(up)) : up.sky ? { g: new THREE.Group(), k, sky: up } : up.nest ? Nest.build(up) : up.delve ? Delve.build(up) : Site.cave(up)) : null; if (cave) { if (!cave.g.parent) scene.add(cave.g); cave.g.visible = true; } land.visible = !cave || !!cave.sky; frame.on = 0; if (cave) { const Z = World.zones[k]; mg.fillStyle = '#0c0a0c'; mg.fillRect(Z.x + HALF - 3, Z.z + HALF - 3, Z.s + 6, Z.s + 6); mg.fillStyle = Z.tint; for (let z = 0; z < Z.s; z++) for (let x = 0; x < Z.s; x++) if (Z.floor[z * Z.s + x]) mg.fillRect(Z.x + x + HALF, Z.z + z + HALF, 1, 1); if (Z.vale) Valley.paint(); } }
  for (const e of World.ents) if (/^(portal|chest|lever|lock)$/.test(e.type)) { const o = Site.thing(e); e.o3 = o; if (!o) continue; o.position.set(e.x, e.y, e.z); if (e.ry) o.rotation.y = e.ry; scene.add(o); if (e.vale) { const l = sized(stamp(e.name)); l.position.y = 4.3; o.add(l); } }
  // what has been opened, pulled or taken; play.js calls this
  function thing(e, on) { if (e.o3) Site.turn(e, on); }

  // ---- actors ----
  const blobG = new THREE.CircleGeometry(.5, 14).rotateX(-Math.PI / 2), blobM = new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: .28, depthWrite: false });
  function actor(model, size) { const g = new THREE.Group(), b = new THREE.Mesh(blobG, blobM); b.scale.setScalar(size); b.position.y = .06; g.add(b, model.g); scene.add(g); return { ...model, root: g, yaw: 0, phase: Math.random() * 6 }; }
  const MLOOK = { horse: 'quad', stag: 'quad', scrap: 'golem', sprite: 'imp', fox: 'quad', kit: 'quad', sala: 'quad', cat: 'quad', rooster: 'bird' }, movers = World.ents.filter(e => /^(mob|npc|mystic|soul)$/.test(e.type));
  // a name in the world never grows bigger on your screen than this, however close you stand: towns a bit bigger than the rest
  const modestAt = new THREE.Vector3(); function modest(s, x, z) { const b = s.userData.w || (s.userData.w = [s.scale.x, s.scale.y]), d = Math.hypot(x - cam.position.x, s.getWorldPosition(modestAt).y - cam.position.y, z - cam.position.z), k = Math.min(1, (b[0] > 7 ? .36 : .28) * d / b[0]); s.scale.set(b[0] * k, b[1] * k, 1); }
  // names that would cover each other are stacked: the nearest one keeps its place, the next one moves up a line
  function stack(l, dt) {
    const px = d => vh / (2 * Math.tan(cam.fov * Math.PI / 360) * d), done = []; for (const e of l) e.nd = Math.hypot(e.px - cam.position.x, e.pz - cam.position.z); l.sort((a, b) => a.nd - b.nd);
    for (const e of l) { const n = e.a.name, y0 = n.userData.y ?? (n.userData.y = n.position.y), q = project(e.px, e.a.root.position.y + y0, e.pz); let up = 0; if (q) { const k = px(e.nd), w = n.scale.x * (n.userData.part || 1) * k / 2, h = n.scale.y * k * .52; let y = q[1]; for (let i = 0; i < 3 && done.some(o => Math.abs(o[0] - q[0]) < o[2] + w && Math.abs(o[1] - y) < (o[3] + h) / 2); i++) { y -= h; up += h / k; } done.push([q[0], y, w, h]); } const go = (y0 + up - n.position.y) * Math.min(1, dt * 6); for (const s of [n, e.a.new, e.a.done]) if (s.position) s.position.y += go; }
  }
  function tag(txt, col, w) { const s = label(txt, col); s.scale.multiplyScalar(w); return s; }
  // models are made when somebody first comes near, one per frame
  function body(e) {
    if (e.type === 'soul') { const m = new THREE.Group(); if (!e.m) { const q = new THREE.Mesh(Models.merge(Clue.PROP[e.s.who]()), Models.MAT); q.castShadow = true; m.add(q); } const a = e.m ? actor(Models.mob(e.m), 1.1 * e.m.scale) : { ...actor({ g: m }, .9), prop: 1 }; a.name = tag(e.s.name, '#fff2b0', .62); a.name.position.y = e.h + .7; a.new = {}; a.done = {}; a.root.add(a.name); return a; }
    if (e.type === 'mob') return actor(Models.mob(e.m), 1.1 * e.m.scale); if (e.type === 'mystic') return actor(Models.mob({ ...e.q, look: MLOOK[e.q.id], t: e.q.id === 'scrap' ? 2 : TIER_OF[e.q.d], fairy: e.q.id === 'sprite' }), e.q.scale);
    const a = actor(Models.hum(e.n.look), 1); if (e.n.look.small) a.g.scale.setScalar(.72); a.name = tag(e.n.name, '#ffe9b0', .62); a.name.position.y = e.h + .45; a.new = tag('!', '#ffd23a', 1.25); a.done = tag('?', '#8dffa8', 1.25); a.new.position.y = a.done.position.y = e.h + 1.05; a.new.visible = a.done.visible = false; a.root.add(a.new, a.done); if (!e.clerk) a.root.add(a.name); return a;
  }
  let pl = null, plKey = '';
  // a player, you or somebody else: look, worn gear by tier, and what is in the hand
  // the clothes over your own: cloth with the staff in hand, leather with the bow. A piece of metal shows where there is none.
  function outfit(G, o, mode) {
    const F = OUTFIT[mode]; if (!F) return o; const c = i => TIERS[G[F[i]]], has = i => G[F[i]] != null, magic = mode === 'staff';
    if (magic) {
      if (has('body')) Object.assign(o, { plate: null, tunic: Models.shade(c('body').col, .62), skirt: Models.shade(c('body').col, .62), trim: G.robe ? '#f2d58a' : '#e8e0cc', sash: c('body').dark, cuff: c('body').dark });
      if (has('helm')) Object.assign(o, { helm: null, hat: Models.shade(c('helm').col, .62), hood: null, wizard: 1 });
      if (has('shield')) Object.assign(o, { shield: null, tome: [c('shield').dark, c('shield').col] });
    } else {
      const skin = i => Models.blend ? Models.blend('#6b4a2e', c(i).col, G[F[i]] ? .42 : .06) : c(i).col;
      if (has('body')) Object.assign(o, { plate: null, tunic: skin('body'), sash: Models.shade(skin('body'), .6), cuff: Models.shade(skin('body'), .55), belt: '#3c2a1c', jerkin: 1 });
      if (has('helm')) Object.assign(o, { helm: null, hat: null, hood: Models.shade(skin('helm'), .85), bald: 1, long: 0, tail: 0 });
      if (has('shield')) o.shield = null;
    } return o;
  }
  function wear(look, G, hue, mode, x) {
    setPrism(hue);
    const l = cleanLook(look), p = t => t != null ? [METALS[t].col, METALS[t].dark] : null, fem = l[3] === 1;
    const n = k => l[LOOK_KEYS.indexOf(k)], v = k => LOOKS[k][n(k)], hat = n('hat'), hood = !G.helm && G.helm !== 0 && hat === 2, cape = v('cape'), hc = n('hatc') ? v('hatc') : null, kind = [null, 'hat', null, 'band', 'scarf', 'straw', 'circlet'][hat];
    const o = outfit(G, { style: 1, quiver: 1, tunic: v('top'), hair: v('hair'), skin: v('skin'), eye: v('eyes'), fem, face: n('face'), cut: n('cut'), jaw: n('beard'), shirt: n('shirt'), sleeve: n('sleeve'), hands: n('hands'), trouser: n('trouser'), feet: n('feet'), second: v('second'), hatKind: kind,
      hat: G.helm == null && kind ? hc || { hat: '#7a5a34', band: '#a13d35', scarf: '#a13d35', straw: '#d9b766', circlet: '#e2b93f' }[kind] : null, hood: hood ? hc || (cape === 'None' ? v('top') : cape) : null, pants: v('legs'), boot: v('boots'), plate: p(G.body), helm: p(G.helm), shield: p(G.shield), cape: cape === 'None' ? null : cape }, mode); return x ? Deco.under(Deco.cape(Deco.colours(o, x[1]), x[2]), x[3]) : o;
  }
  function person(look, G, tool, hue, mode, x) { const a = actor(Models.hum(wear(look, G, hue, mode, x)), 1); Deco.body(a, x, mode !== 'staff' && (G.body != null || G.coat != null)); wield(a, G, tool); return a; }
  // a small picture of a look for the character screen: the head, the chest, the legs and so on. Gives a canvas.
  const AIM = { hat: [.36, 1.79, .42], bustL: [.43, 1.56, -.5], bustR: [.43, 1.56, .5], head: [.265, 1.75, .5], body: [1.02, .98, .3], top: [.44, 1.17, .35], arms: [.4, 1.2, .8], hands: [.27, .94, 1.1], legs: [.56, .5, .4], feet: [.24, .13, .7], cape: [1.02, .98, 2.75] }; let booth = null;
  // somebody from the chest up, in what they wear; side -1 or 1: which way they look. p comes from Net.read
  const bust = (p, side, px) => { const x = Treasure.seen(p.x2, p.f), m = Models.hum(wear(p.o, worn(p), p.c, p.y, x)); Deco.body(m, x && x[3] ? [0, 0, 0, x[3], 0] : null); for (const g of m.worn || []) if (g.live) for (const f of g.live) f(3); return portrait(p.o, x && x[3] ? 'hat' : side < 0 ? 'bustL' : 'bustR', px, m); };
  function portrait(look, aim, px, made) {
    if (!booth) { const s = new THREE.Scene(), l = new THREE.DirectionalLight('#fff4e0', .7); l.position.set(-2, 4, 5); booth = { s, l, c: new THREE.PerspectiveCamera(20, 1, .1, 30), t: new THREE.WebGLRenderTarget(px * 2, px * 2), a: new Uint8Array(px * px * 16), k: document.createElement('canvas') }; booth.k.width = booth.k.height = px * 2; s.add(l, l.target, new THREE.HemisphereLight('#e8eef6', '#8a8070', .7)); }
    const { s, l, c, t, a, k } = booth, [r, y, q] = AIM[aim], m = made || Models.hum(wear(look, {}, null)), g = new THREE.Group(), d = r / Math.tan(.1745); g.add(m.g); s.add(g); Anim.pose({ ...m, root: g, yaw: 0, phase: 1, seed: .3 }, 'idle', .03, { swing: 0 }, 3);
    l.position.set(Math.sin(q - .5) * 5, 4, Math.cos(q - .5) * 5); c.position.set(Math.sin(q) * d, y + d * .1, Math.cos(q) * d); c.lookAt(0, y, 0); const bg = R.getClearAlpha(), col = R.getClearColor(new THREE.Color()).clone(), sh = R.shadowMap.enabled; R.setClearColor(0, 0); R.shadowMap.autoUpdate = false; R.setRenderTarget(t); R.clear(); R.render(s, c); R.readRenderTargetPixels(t, 0, 0, px * 2, px * 2, a); R.setRenderTarget(null); R.setClearColor(col, bg); R.shadowMap.autoUpdate = sh || true; s.remove(g); g.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.skeleton) o.skeleton.dispose(); });
    const x = k.getContext('2d'), im = x.createImageData(px * 2, px * 2), w = px * 8; for (let i = 0; i < px * 2; i++) im.data.set(a.subarray(i * w, i * w + w), (px * 2 - 1 - i) * w); x.putImageData(im, 0, 0); const o = document.createElement('canvas'); o.width = o.height = px; const z = o.getContext('2d'); z.imageSmoothingQuality = 'high'; z.drawImage(k, 0, 0, px, px); return o;
  }
  // what is in the hand: worn gear, or the tool of the craft
  const wield = (a, G, tool) => { const t = tool === 'sword' ? G.weapon : tool === 'staff' ? G.staff ?? 0 : tool === 'life' ? G.life ?? 0 : /^(hammer|saw|ladle|pestle)$/.test(tool) ? 0 : tool ? G[tool] : null; const was = a.toolKey, col = Deco.colOf(a, tool); Anim.wield(a, t == null ? null : tool, t ?? 0, col); if (a.toolKey !== was) Deco.hand(a, tool); };
  const discard = a => { scene.remove(a.root); a.root.traverse(o => { if (o.isSprite) { o.material.map.dispose(); o.material.dispose(); } else if (o.geometry && o.geometry !== blobG) o.geometry.dispose(); if (o.skeleton) o.skeleton.dispose(); }); };
  // other people in the same world; the list is kept by net.js
  const players = [], idlers = [], folk = () => idlers.length ? players.concat(idlers) : players;      // idlers: people who closed the game, kept by afk.js
  function dropPlayer(e) { if (e.a) discard(e.a); e.a = null; }
  const worn = p => ({ weapon: p.g[0], helm: p.g[1], body: p.g[2], shield: p.g[3], pick: p.g[4], axe: p.g[5], rod: p.g[6], bow: p.g[7], staff: p.g[8], ...(p.u ? { hat: p.u[0], robe: p.u[1], tome: p.u[2], cap: p.u[3], coat: p.u[4], quiver: p.u[5] } : {}), ...(p.h != null ? { [p.t]: p.h } : {}) });   // u: robes and leather, y: which of the three sets is worn
  function dress(e) { const old = e.a, a = person(e.p.o, worn(e.p), e.p.t, e.p.c, e.p.y, Treasure.seen(e.p.x2, e.p.f)); a.name = tag(`${e.p.n} (${e.p.l})`, e.say ? '#c9ccde' : Party.has(e.id) ? '#8dffa8' : '#a8ecff', .62); a.name.position.y = e.say ? 2.72 : 2.45; a.root.add(a.name); if (e.say) { const w = tag(`Idle · ${e.say}`, '#e2c27a', .46); w.position.y = -.42; a.name.add(w); w.scale.set(.74 * 1.0, .74, 1); } if (old) { a.yaw = old.yaw; a.phase = old.phase; discard(old); } e.a = a; e.worn = e.wear; e.tool = e.p.t; }
  function player(S, tool) {
    const x = Treasure.own(S), G = S.gear, mode = S.style ? Core.mode(S) : 'sword', key = JSON.stringify([x, G.body, G.helm, G.shield, S.look, S.prism, ...Object.values(OUTFIT[mode] || {}).map(k => G[k])]); setPrism(S.prism); if (key === plKey) return wield(pl, G, tool); plKey = key;
    const old = pl; pl = person(S.look, S.gear, tool, S.prism, mode, x); if (old) { pl.yaw = old.yaw; pl.phase = old.phase; discard(old); }
  }
  const turn = (a, to, k) => { let d = (to - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return a + d * k; };
  // people move with anim.js; this is for everything else. b: swing 1..0, or pre and post: seconds to the next blow and since the last
  const bend = (g, x, z = 0, low = 0) => { g.rotation.set(x, 0, z + (g.rest || 0)); if (g.low) g.low.rotation.x = low; };
  function pose(a, act, dt, b, T) {
    if (a.chibi) return Chibi.pose(a, act, dt, b, T); if (a.fx) Grown.tick(a, act, T);
    if (a.prop) { const w = act === 'walk'; a.g.position.y = w ? Math.abs(Math.sin(T * 9)) * .12 : 0; a.g.rotation.z = w ? Math.sin(T * 9) * .07 : Math.sin(T * 1.3) * .02; return; }
    if (a.person) { Anim.pose(a, act, dt, b, T); if (a.look) Deco.tick(a, T); if (a.wings || a.tailLinks) Fauna.wings(a, act, dt, T, b); return; } if (a.beast) return Beast.pose(a, act, dt, b, T, H); if (a.rig) return Fauna.pose(a, act, dt, b, T, H);
    const w = act === 'walk'; a.phase += dt * (w ? 8.5 : 2); const s = Math.sin(a.phase), c = Math.cos(a.phase), big = w ? 1 : 0, two = a.arms.length > 1 && a.legs.length === 2;
    a.legs.forEach((l, i) => {
      if (l.side) { l.rotation.z = big * Math.sin(a.phase * 1.6 + i * 2.1) * .28; return; } const p = a.phase + (l.quad ? [0, 3.14, .5, 3.64][i] : i * 3.14), q = Math.sin(p);
      bend(l, -q * (l.quad ? .55 : a.robe ? .34 : .62) * big, 0, big * Math.max(0, Math.cos(p)) * (l.quad ? .7 : a.robe ? .4 : 1.05) + (l.quad || a.robe ? 0 : .04));
    });
    a.body.position.y = (w ? Math.abs(c) * .045 - (two ? .03 : 0) : Math.sin(a.phase) * .008) + (a.hover ? a.hover + Math.sin(T * 2 + a.root.position.x) * .12 : 0); a.body.rotation.set(w && two ? .07 : 0, w && two ? -s * .09 : 0, 0); if (a.head) a.head.rotation.set(w ? -.04 : Math.sin(a.phase * .4) * .04, w && two ? s * .07 : Math.sin(a.phase * .23) * .16, 0);
    if (a.cape) a.cape.rotation.x = act === 'dodge' ? .6 : w ? .3 + s * s * .1 : .04 + Math.sin(T * 1.3) * .025;
    if (a.rotor) a.rotor.rotation.y = T * 16;
    if (a.wings) a.wings.forEach((g, i) => { const f = Math.sin(T * (a.slow ? 2 : a.quick ? 13 : a.kind === 'dragon' ? 2.4 : w ? 10 : 6) + a.root.position.z); g.rotation.z = (i ? 1 : -1) * f * (a.slow ? .3 : a.kind === 'dragon' ? .22 : .6); });
    if (a.arms.length > 1) { const [l, r] = a.arms, pinch = a.kind === 'crab'; bend(l, pinch ? 0 : s * .6 * big, 0, -.22 - big * .35); bend(r, pinch ? 0 : -s * .6 * big, 0, -.22 - big * .35); }
    // a creature leans back before it strikes, then throws its weight forward; k < 0 is drawing back
    let k = 0, side = a.combo || 0; if (b.pre != null) k = b.pre < .5 ? -Math.sin(Math.min(1, (.5 - b.pre) / .38) * 1.571) * (b.pre < .1 ? b.pre / .1 : 1) : b.post < .5 ? Math.pow(1 - b.post / .5, 2) : 0; else if (b.swing > 0) k = b.swing > .7 ? -(1 - b.swing) / .3 : b.swing / .7;
    if (b.swing > 0) a.hit = 1; else if (a.hit) { a.hit = 0; a.combo = 1 - side; }
    if (a.arms.length > 1 && k) { const g = a.arms[side], o = a.arms[1 - side]; if (two && g.low) { bend(g, k < 0 ? 2.5 * k : -1.5 * k - .3, 0, k < 0 ? 1.1 * k : -.25); bend(o, -.4 * Math.abs(k), 0, -.6); a.body.rotation.y += (side ? -1 : 1) * -.4 * k; } else { g.rotation.x = k < 0 ? 1.2 * k : -.7 * k; o.rotation.x = g.rotation.x * .6; } }
    a.body.rotation.x += (two ? .22 : .14) * k; a.body.position.z = (two ? .16 : .42) * k; if (!two && k < 0) a.body.position.y += .05 * -k;
    if (a.flinch > 0) { a.flinch -= dt * 3.6; const f = Math.sin(Math.max(0, a.flinch) * Math.PI); a.body.rotation.x -= f * .16; a.body.position.z -= f * .14; }
    // legs hang on their own, so the hips follow every move of the body; the legs themselves lean the other way to keep the feet down
    a.body.updateMatrix(); for (const l of a.legs) if (l.parent === a.g) { l.hip = l.hip || l.position.clone(); l.position.copy(l.hip).applyMatrix4(a.body.matrix); if (!l.side) l.rotation.x += Math.atan2(a.body.position.z, l.hip.y || 1) * .6; }
  }
  // arrows and spells in the air: a small pool of shapes
  const shotP = Array.from({ length: 8 }, () => { const g = new THREE.Group(), a = Models.mesh([['cyl', '#8a6238', [0, 0, 0], [.05, .8, .05], [1.571, 0, 0]], ['pyr', '#d8dde6', [0, 0, .46], [.11, .16, .11], [1.571, 0, 0], 'metal'], ['box', '#f4efe6', [0, 0, -.36], [.16, .02, .16]], ['box', '#f4efe6', [0, 0, -.36], [.02, .16, .16]]]), b = new THREE.Mesh(new THREE.OctahedronGeometry(.24), new THREE.MeshBasicMaterial({ color: '#fff' })), c = new THREE.Mesh(new THREE.OctahedronGeometry(.42), new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: .35, depthWrite: false })); a.castShadow = false; g.add(a, b, c); g.visible = false; scene.add(g); return { g, a, b, c, n: 0 }; });
  function flying(l) { shotP.forEach((p, i) => { const s = l[i]; p.g.visible = !!s; if (!s) return; const e = s.e, ty = H(e.px, e.pz) + e.h * .55, q = s.q, arrow = s.kind === 'arrow', at = q => [s.x + (e.px - s.x) * q, s.y + (ty - s.y) * q + (arrow ? Math.sin(q * Math.PI) * .5 : 0), s.z + (e.pz - s.z) * q]; p.a.visible = arrow; p.b.visible = p.c.visible = !arrow; p.g.position.set(...at(q)); p.g.lookAt(...at(q + .05)); if (!arrow) { p.b.material.color.set(TIERS[s.tier].col).lerp(c1.set('#ffffff'), .35); p.c.material.color.set(TIERS[s.tier].col); p.c.rotation.z += .3; if (++p.n % 2) burst(...at(q), TIERS[s.tier].col, 1, .6); } }); }
  const mark = new THREE.Mesh(new THREE.TorusGeometry(.42, .06, 4, 18).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffe27a', transparent: true })); mark.visible = false; scene.add(mark); let markT = 0;
  function setMark(x, z, red) { mark.position.set(x, H(x, z) + .1, z); mark.material.color.set(red ? '#ff5a4a' : '#ffe27a'); markT = .7; }
  const sel = new THREE.Mesh(new THREE.RingGeometry(.62, .72, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffe27a', transparent: true, opacity: .8 })); sel.visible = false; scene.add(sel);

  // marked ground before a boss attack lands: a ring, and a disc that fills up as the time runs out
  const zoneP = Array.from({ length: 26 }, () => { const a = new THREE.Mesh(new THREE.RingGeometry(.93, 1, 36).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ff5a3a', transparent: true, opacity: .95, depthWrite: false })), b = new THREE.Mesh(new THREE.CircleGeometry(1, 30).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ff3a20', transparent: true, opacity: .4, depthWrite: false })); a.visible = b.visible = false; scene.add(a, b); return [a, b]; });
  function zones(l) { zoneP.forEach(([a, b], i) => { const z = l[i]; a.visible = b.visible = !!z; if (!z) return; const y = H(z.x, z.z) + .12, k = 1 - Math.max(0, z.t) / z.t0; a.position.set(z.x, y + .01, z.z); b.position.set(z.x, y, z.z); a.scale.setScalar(z.r); b.scale.setScalar(Math.max(.05, z.r * k)); b.material.opacity = .28 + k * .3; }); }

  // ---- pets: something small that walks along behind its owner ----
  const pals = new Map();
  // f = the form: 0 the baby, 1 and 2 the stronger ones. Their sizes: chibi.js
  const petSize = (p, f = 0) => p.size * .92 * Chibi.SCALE[f];
  function petBody(p, f = 0) { const m = Chibi.make(p.id, f); if (f) { m.g.scale.setScalar(m.s); return actor(m, m.w * .55); } const b = new THREE.Box3().setFromObject(m.g), s = b.getSize(new THREE.Vector3()), k = petSize(p, f) / Math.max(s.y * .8, s.z * .5, s.x * .5, .1), G = new THREE.Group(); G.add(m.g); G.scale.setScalar(k); m.inner = G; const a = actor({ ...m, g: G }, petSize(p, f) * .42); a.g = m.g; return a; }
  // babies grow a little; in a fight a pet that is old enough takes its stronger form, and it is a baby again afterwards
  const growth = l => .84 + .16 * Math.min(1, (l - 1) / 7), CALM = 7, starG = new THREE.OctahedronGeometry(1);
  function radiant(q, p) { const g = q.ring = new THREE.Group(); for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(starG, new THREE.MeshBasicMaterial({ color: i % 2 ? p.col2 : '#ffe27a', transparent: true, opacity: .9, depthWrite: false, blending: THREE.AdditiveBlending })); m.scale.setScalar(.035); g.add(m); } g.ring = 1; q.a.root.add(g); }
  function pal(o, id, x, z, yaw, dt, T, show, l = 1, hot) {
    let q = pals.get(o); if (q && q.id !== id) { scene.remove(q.a.root); pals.delete(o); q = null; } if (!id || !show && !q) return; if (!q) { q = { id, a: petBody(Wild.PET[id]), x: x - Math.sin(yaw) * 1.6 + .6, z: z - Math.cos(yaw) * 1.6, yaw, sit: 0 }; q.a.root.scale.setScalar(.01); q.f = 0; q.heat = 0; q.forms = [q.a]; pals.set(o, q); }
    const P0 = Wild.PET[id]; q.heat = hot ? CALM : Math.max(0, q.heat - dt); const form = q.heat > 0 ? Wild.stage(l) : 0;
    if (show && form !== q.f) { const up = form > q.f, was = Chibi.SCALE[q.f] * q.a.root.scale.x; q.ring = null; q.a.root.children.filter(c => c.ring).forEach(c => q.a.root.remove(c)); scene.remove(q.a.root); q.f = form; q.a = q.forms[form] = q.forms[form] || petBody(P0, form); scene.add(q.a.root); q.a.root.visible = true; q.a.root.scale.setScalar(Math.max(.2, was / Chibi.SCALE[form])); burst(q.x, H(q.x, q.z) + P0.size * .6, q.z, [P0.col, P0.col2, '#fff4c0'], up ? 30 : 10, up ? 3.6 : 1.6); }
    // it goes for a spot beside and behind its owner, hurries when it is late, and appears again when it has lost you
    const s = Math.sin(yaw), c = Math.cos(yaw), bk = q.f ? .35 : 1.25, sd = q.f ? .9 + q.a.w * .75 : 1.1, tx = x - s * bk + c * sd, tz = z - c * bk - s * sd, dx = tx - q.x, dz = tz - q.z, d = Math.hypot(dx, dz); q.a.root.visible = show; if (d > 14) { q.x = tx; q.z = tz; return; }
    if (d > 1.1) q.go = 1; if (d < .3) q.go = 0; if (q.go) { const v = Math.min(d, dt * Math.min(9, 1.6 + d * 2.4)); q.x += dx / d * v; q.z += dz / d * v; q.yaw = turn(q.yaw, Math.atan2(dx, dz), Math.min(1, dt * 9)); } else q.yaw = turn(q.yaw, q.f ? yaw : Math.atan2(x - q.x, z - q.z), Math.min(1, dt * 2));
    if (!show) return; const k = q.a.root.scale.x, big = q.f ? 1 : growth(l); if (Math.abs(k - big) > .002) q.a.root.scale.setScalar(k + Math.max(-dt * 2, Math.min(dt * 2.5, big - k))); if (l >= Wild.TOP) { const p = P0, w = Chibi.SCALE[q.f]; if (!q.ring) radiant(q, p); q.ring.children.forEach((m, i) => { const b = T * 1.1 + i * 1.047; m.position.set(Math.sin(b) * p.size * .75 * w, p.size * w * (.45 + Math.sin(T * 1.6 + i * 2) * .28), Math.cos(b) * p.size * .75 * w); m.rotation.y = b; }); } q.a.root.position.set(q.x, H(q.x, q.z), q.z); q.a.root.rotation.y = q.a.yaw = q.yaw; if (q.nip > 0) { q.nip -= dt * 2; const u = Math.sin(Math.max(0, q.nip) * Math.PI); q.a.root.position.y += u * .35; q.a.root.position.x += Math.sin(yaw) * u * 1.1; q.a.root.position.z += Math.cos(yaw) * u * 1.1; } pose(q.a, q.nip > 0 ? 'fight' : q.go ? 'walk' : q.f ? 'fight' : 'idle', dt, { swing: Math.max(0, q.nip || 0) }, T);
  }
  function petPic(p, px, f = 0) {
    const a = petBody(p, f), s = new THREE.Scene(), l = new THREE.DirectionalLight('#fff4e0', .75), c = new THREE.PerspectiveCamera(22, 1, .05, 30), t = new THREE.WebGLRenderTarget(px * 2, px * 2), buf = new Uint8Array(px * px * 16); scene.remove(a.root); a.root.children[0].visible = false; s.add(a.root, l, l.target, new THREE.HemisphereLight('#e8eef6', '#8a8070', .75)); l.position.set(3, 4, 4); for (let i = 0; i < (f ? 30 : 1); i++) pose(a, f ? 'fight' : 'idle', .04, { swing: 0 }, 1 + i * .04); a.root.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(a.g), o = b.getCenter(new THREE.Vector3()), r = b.getSize(new THREE.Vector3()).length() * .5, d = r / Math.tan(.192) * (f ? .62 : .8); c.position.set(o.x + Math.sin(.6) * d, o.y + d * .22, o.z + Math.cos(.6) * d); c.lookAt(o); const bg = R.getClearAlpha(), col = R.getClearColor(new THREE.Color()).clone(); R.setClearColor(0, 0); R.shadowMap.autoUpdate = false; R.setRenderTarget(t); R.clear(); R.render(s, c); R.readRenderTargetPixels(t, 0, 0, px * 2, px * 2, buf); R.setRenderTarget(null); R.setClearColor(col, bg); R.shadowMap.autoUpdate = true; t.dispose();
    const k = document.createElement('canvas'); k.width = k.height = px * 2; const x = k.getContext('2d'), im = x.createImageData(px * 2, px * 2), w = px * 8; for (let i = 0; i < px * 2; i++) im.data.set(buf.subarray(i * w, i * w + w), (px * 2 - 1 - i) * w); x.putImageData(im, 0, 0); return k;
  }
  // ---- farm beds: earth in a wooden frame, and what grows in it in four stages. b: null = empty, 0 = still closed ----
  function plot(e, b) {
    const g = b ? Wild.grown(b) : 0, st = b ? g >= 1 ? 3 : g > .55 ? 2 : g > .15 ? 1 : 0 : -1, key = b === 0 ? 'x' : b ? b.p + ':' + st + ':' + b.w : 'o'; if (e.key === key) return; e.key = key; if (e.o3) { scene.remove(e.o3); e.o3.traverse(o => { if (o.geometry) o.geometry.dispose(); }); }
    const o = Models.mesh([...Props.bed(b === 0, b && b.w), ...(b ? Props.crop(SEEDS[b.p], st) : [])]); o.position.set(e.x, H(e.x, e.z), e.z); if (e.vale) { o.position.y = Vale.BASE; o.rotation.y = e.ry; } o.visible = Math.hypot(e.x - view.x, e.z - view.z) < 44; scene.add(o); e.o3 = o; frame.show = null;
  }

  // ---- particles ----
  const PN = 160, pg = new THREE.BufferGeometry(), pp = new Float32Array(PN * 3).fill(-99), pc = new Float32Array(PN * 3), pv = []; pg.setAttribute('position', new THREE.BufferAttribute(pp, 3)); pg.setAttribute('color', new THREE.BufferAttribute(pc, 3)); const pts = new THREE.Points(pg, new THREE.PointsMaterial({ size: .16, vertexColors: true })); pts.frustumCulled = false; scene.add(pts); let pi = 0;
  function burst(x, y, z, col, n = 8, up = 2.4) { if (calm) return; for (let i = 0; i < n; i++) { const k = pi++ % PN, c = c1.set(Array.isArray(col) ? col[i % col.length] : col); pp.set([x, y, z], k * 3); pc.set([c.r, c.g, c.b], k * 3); pv[k] = [(Math.random() - .5) * 3, Math.random() * up + 1, (Math.random() - .5) * 3, .9]; } pg.attributes.color.needsUpdate = true; }

  // ---- camera ----
  const view = { yaw: Math.PI, pitch: .6, dist: touch ? 14 : 13, x: 0, y: 1, z: 5 };
  const ray = new THREE.Raycaster(), v2 = new THREE.Vector2(), v3 = new THREE.Vector3();
  function pick(px, py) { // returns {ents: nearest first, ground: [x,z] | null}
    const b = cv.getBoundingClientRect(); v2.set((px - b.left) / b.width * 2 - 1, 1 - (py - b.top) / b.height * 2); ray.setFromCamera(v2, cam); const o = ray.ray.origin, d = ray.ray.direction, hits = [];
    let ground = null, gt = 90; for (let t = 1; t < 90; t += .4) { const x = o.x + d.x * t, z = o.z + d.z * t; if (o.y + d.y * t < H(x, z)) { let a = t - .4, c = t; for (let i = 0; i < 7; i++) { const m = (a + c) / 2; o.y + d.y * m < H(o.x + d.x * m, o.z + d.z * m) ? c = m : a = m; } gt = c; ground = [o.x + d.x * c, o.z + d.z * c]; break; } }
    for (const e of players.length || idlers.length ? World.ents.concat(players, idlers) : World.ents) { if (e.dead > 0) continue; const mv = e.px !== undefined, x = e.px ?? e.x, z = e.pz ?? e.z; if (Math.abs(x - view.x) > 40 || Math.abs(z - view.z) > 40) continue; v3.set(x, (mv ? H(x, z) : e.y) + e.h / 2, z); const t = v3.clone().sub(o).dot(d); if (t < 0 || t > gt + 2.5) continue; const dx = o.x + d.x * t - x, dy = (o.y + d.y * t - v3.y) / Math.max(1, e.h / 2 / e.rad), dz = o.z + d.z * t - z, q = Math.hypot(dx, dy, dz); if (q < e.rad * (touch ? 1.2 : 1)) hits.push([t + q * 3 - (mv || e.type === 'cache' ? 1.5 : 0), e]); }
    hits.sort((a, b) => a[0] - b[0]); return { ents: hits.map(h => h[1]), ground };
  }
  function project(x, y, z) { v3.set(x, y, z).project(cam); return v3.z > 1 ? null : [(v3.x + 1) / 2 * vw, (1 - v3.y) / 2 * vh]; }

  // hills between the camera and the player: look over them from higher up
  // how far the camera can move back at this pitch before a house or a town wall gets in between
  let inside = null;
  function roomFor(p, town) {
    if (!town) return view.dist; const cp = Math.cos(p), up = Math.sin(p), sy = Math.sin(view.yaw), cw = Math.cos(view.yaw);
    for (let q = 2; q < view.dist + 1; q += .5) {
      const x = view.x - sy * cp * q, z = view.z - cw * cp * q, h = view.y + 1.2 + up * q - H(x, z);
      if (town.walls.length && h < 4.2 && Math.abs(Math.hypot(x - town.x, z - town.z) - World.wallR(town, (Math.atan2(x - town.x, town.z - z) - town.a) * 57.29578)) < .9 && World.isBlocked(Math.round(x), Math.round(z))) return Math.max(3.2, q - .8);
      if ((town.keep ? [town.keep] : town.houses).some(o => { if (o === inside) return false; const dx = x - o.x, dz = z - o.z, s = Math.sin(o.ry), c = Math.cos(o.ry), u = Math.abs(dx * c - dz * s), v = dx * s + dz * c; if (o.castle) return h < 11.5 && u < 10.6 && Math.abs(v) < 7.6 || h < 17 && Math.hypot(u - 11, Math.abs(v) - 8) < 2.9; return u < o.w / 2 + .7 && Math.abs(v) < o.l / 2 + .8 && h < (o.kind ? 5.2 : 6.6) - Math.abs(v) * .9 || o.shop && u < o.w / 2 + .5 && v > 0 && v < o.l / 2 + 1.9 && h < 3.2; })) return Math.max(3.2, q - .8);
    }
    return view.dist;
  }
  // from which height the player can be seen: hills and close walls lift the camera
  // fireworks: everybody looks up, the camera too, and a while after the last one it comes down by itself. Whoever walks, works, fights, turns the camera or has a window open is left alone
  const sky3 = { k: 0, s: 0, end: 0, off: 0, from: 0, still: 0 }; let was = null;
  function lookUp(x, y, z, show) { const t = performance.now() / 1000, d = Math.hypot(x - view.x, z - view.z); if (d > (show ? 60 : 32) || t < sky3.off) return; if (t > sky3.end + 1) { sky3.from = t; sky3.show = 0; sky3.x = x; sky3.y = y; sky3.z = z; sky3.aim = null; } if (show) sky3.show = 1; else if (!sky3.show && t - sky3.from > 10) { sky3.off = t + 15; return; } sky3.end = Math.max(sky3.end, t + 3.4); }
  function gaze(P, dt) {
    const t = performance.now() / 1000, calm = P.act === 'idle' && !P.path.length && !Play.S.task && !view.at && !view.face && !inside && !(cave && !cave.vale && !cave.sky) && !UI.isOpen(), hand = was && (Math.abs(view.yaw - was[0]) > .004 || Math.abs(view.pitch - was[1]) > .004); was = [view.yaw, view.pitch]; sky3.still = calm ? sky3.still + dt : 0;
    if (sky3.end > t && (hand || P.act === 'walk')) { sky3.end = t; sky3.off = t + 8; }
    const on = sky3.end > t && sky3.still > .35; sky3.k = Math.max(0, Math.min(1, sky3.k + (on ? dt / 1.5 : -dt / (calm ? 1.7 : .7)))); sky3.s = sky3.k * sky3.k * (3 - 2 * sky3.k); if (!sky3.k) { sky3.aim = null; return; }
    if (sky3.aim === null) { const dx = sky3.x - P.x, dz = sky3.z - P.z, d = Math.hypot(dx, dz); sky3.aim = d < 1 ? P.yaw : Math.atan2(dx, dz); sky3.far = d; }
    if (on) P.yaw = turn(P.yaw, sky3.aim, Math.min(1, dt * 3));
  }
  const nod = a => { if (sky3.s && a.head) a.head.rotation.x -= .62 * sky3.s; };
  let camP = .6; function pitchFor(town) { let p = inside ? Math.max(.72, view.pitch) : view.pitch; const s = Math.sin(view.yaw), c = Math.cos(view.yaw), want = Math.min(6, view.dist); for (; p < 1.38; p += .08) { const u = Math.sin(p), v = Math.cos(p); let ok = true; for (let q = 1.5; q <= view.dist && ok; q += 1) if (H(view.x - s * v * q, view.z - c * v * q) > view.y + .9 + u * q) ok = false; if (ok && roomFor(p, town) >= want) break; } camP += (p - camP) * (p > camP ? .16 : .05); if (Math.abs(p - camP) < .004) camP = p; return camP; }
  let camD = 13; const lantern = new THREE.PointLight('#ffb866', 0, 15, 1.4); scene.add(lantern);
  const lk = { sky: C(LOOK.N[2]), sun: C(LOOK.N[3]), warm: C('#f0935a'), moon: C('#8ea6e0') };
  // where the float lies, seen from the person
  const floatAt = (a, x, z, e) => { if (!e) return null; const dx = e.x - x, dz = e.z - z, c = Math.cos(a.yaw), s = Math.sin(a.yaw); return [dx * c - dz * s, e.wy + .06 - H(x, z), dx * s + dz * c]; };
  // no sky below: darkness, your lantern and the nearest torches
  function underground(P, y, T) {
    const t = cave.tint; scene.background = scene.fog.color; scene.fog.color.copy(cave.dark); scene.fog.near = 12; scene.fog.far = 40; sky.copy(cave.dark); hemi.color.copy(t); hemi.intensity = .62; sun.intensity = .2; sun.color.copy(t); lantern.intensity = .95; lantern.position.set(P.x, y + 2.4, P.z); night.value = 1;
    const near = cave.lights.map(l => [Math.hypot(l[0] - P.x, l[2] - P.z), l]).sort((a, b) => a[0] - b[0]); torches.forEach((o, i) => { const l = near[i]; o.intensity = l ? .9 + Math.sin(T * 9 + i * 2) * .07 + Math.sin(T * 23 + i) * .05 : 0; if (l) o.position.set(...l[1]); o.color.copy(cave.flame); });
    for (const [m, x, z, t0] of cave.traps) { const q = ((T + t0) % 4) / 4; m.position.y = q < .12 ? -.9 + q / .12 * .9 : q < .4 ? 0 : -.9; } cave.dim = 1; if (cave.tick) { scene.fog.near = cave.fog[0]; scene.fog.far = cave.fog[1]; hemi.intensity = cave.hemi; hemi.color.copy(cave.up); sun.intensity = cave.sun; lantern.intensity = .55; cave.tick(T, cam); }
  }
  // take the roof off the house you are in, and the walls that stand between you and the camera
  function open(h) {
    const c = Shape.cut, p = Play.P; c.eye.value.copy(cam.position); c.who.value.set(p.x, World.heightAt(p.x, p.z) + 1.1, p.z, h || World.zoneAt(p.x, p.z) && !(cave && cave.vale) || view.at ? 0 : 1); if (!h) { c.size.value.x = 0; return; } const big = h.castle; c.edge.value.set(big ? 3.8 : .45, big ? 1.15 : .34); const s = Math.sin(h.ry), q = Math.cos(h.ry), x = -Math.sin(view.yaw), z = -Math.cos(view.yaw), u = x * q - z * s, v = x * s + z * q;
    c.at.value.set(h.x, h.z, s, q); c.size.value.set(h.w / 2, h.l / 2, h.y + (big ? h.floor > 2 ? 99 : 2.9 : Math.min(2.9, Town.tallOf(h.shop ? 1 : h.kind))) + .11, h.y + Town.LOW + (big ? .115 : .005)); c.side.value.set(Math.abs(u) > .3 ? Math.sign(u) : 0, Math.abs(v) > .3 ? Math.sign(v) : 0);
  }
  // the castle: only the floor you are on is drawn, and the fires near you give light
  function indoors(P, T, day) {
    keep.odd.visible = oddOn; const h = inside && inside.castle ? inside : null, f = h ? h.floor : 0; keep.floors.forEach((o, i) => { o.visible = i === f || i === 3 && !f; }); if (!h) return;
    const s = Math.sin(h.ry), q = Math.cos(h.ry), near = keep.lights[f].map(([u, y, v]) => [h.x + q * u + s * v, h.y + y, h.z - s * u + q * v]).map(l => [Math.hypot(l[0] - P.x, l[2] - P.z), l]).sort((a, b) => a[0] - b[0]);
    torches.forEach((o, i) => { const l = near[i]; o.intensity = l ? (f > 2 ? .9 * (1 - day) : .75 - day * .3) + Math.sin(T * 9 + i * 2) * .05 : 0; if (l) o.position.set(...l[1]); o.color.set('#ffb066'); });
  }
  const seen = new THREE.Frustum(), eyeM = new THREE.Matrix4(), ball = new THREE.Sphere(new THREE.Vector3(), 42);
  // three.js works out the place of every object, also of what is hidden: skip those until they are shown again
  { const all = THREE.Object3D.prototype.updateMatrixWorld; THREE.Object3D.prototype.updateMatrixWorld = function (force) { if (drawing && !this.visible) { if (force) this.matrixWorldNeedsUpdate = true; return; } all.call(this, force); }; }
  let drawing = false;
  function frame(P, dt, T) {
    const y = H(P.x, P.z), k = Math.min(1, dt * 9); const at = view.at || [P.x, P.z]; view.x += (at[0] - view.x) * k; view.z += (at[1] - view.z) * k; view.y += (y - view.y) * k;
    // keep houses and town walls out of the view: come closer until nothing stands in between
    inside = World.roomAt(P.x, P.z); open(inside);
    gaze(P, dt); const hold = [view.yaw, view.pitch, view.dist], s = sky3.s; if (s) { let w = sky3.aim - view.yaw; w -= Math.round(w / 6.283185) * 6.283185; view.yaw += w * s; view.pitch += (.16 - view.pitch) * s; view.dist += (Math.max(12, Math.min(16, view.dist)) - view.dist) * s; }
    const town = World.towns.find(c => Math.hypot(c.x - view.x, c.z - view.z) < c.r + 26) || World.marks.find(c => c.keep && Math.hypot(c.x - view.x, c.z - view.z) < 46), lift = pitchFor(town), cp = Math.cos(lift), sy = Math.sin(view.yaw), cw = Math.cos(view.yaw), up = Math.sin(lift); let D = view.dist;
    D = roomFor(lift, town);
    camD += (D - camD) * Math.min(1, dt * (D < camD || view.quick > 0 ? 14 : 3)); view.quick = Math.max(0, (view.quick || 0) - dt);
    let rise = 0; if (s) { const e = Math.atan2(sky3.y - view.y - 1.2 - camD * Math.sin(lift), camD * cp + sky3.far) - cam.fov * .0058; rise = s * camD * (cp * Math.tan(Math.max(0, e)) + Math.sin(lift)); }
    const cx = view.x - sy * cp * camD, cz = view.z - cw * cp * camD, cy = Math.max(view.y + 1.2 + up * camD, H(cx, cz) + .8); view.shake = Math.max(0, (view.shake || 0) - dt * 4.5); const sh = view.shake * view.shake * .07; cam.position.set(cx, cy, cz); cam.lookAt(view.x + Math.sin(T * 71) * sh, view.y + 1.2 + (view.lift || 0) + rise + Math.sin(T * 93) * sh, view.z + Math.cos(T * 67) * sh); if (s) [view.yaw, view.pitch, view.dist] = hold;
    // while you make your character: stand close by, and leave room for the window (under the character on a phone, beside it on a pc)
    if (view.face) { const w = cv.clientWidth, h = cv.clientHeight, tall = w <= 760, to = { head: [.32, 1.7], top: [.62, 1.22], legs: [.66, .56], feet: [.5, .34] }[view.face] || [1, .98], k = view.aim ? Math.min(1, dt * 7) : 1; view.aim = view.aim || to.slice(); view.aim = view.aim.map((v, i) => v + (to[i] - v) * k); const d = (tall ? 6.4 : 4.6) * view.aim[0], at = y + view.aim[1]; cam.position.set(view.x - sy * d, at + d * .08, view.z - cw * d); cam.lookAt(view.x, at, view.z); cam.setViewOffset(w, h, tall ? 0 : Math.min(230, w * .2), tall ? h * .27 : 0, w, h); } else if (cam.view && cam.view.enabled) cam.clearViewOffset(); dome.position.copy(cam.position); dome.visible = !(cave && cave.tick); Shape.time.value = calm ? 0 : T;
    // day and night: full light from 8 to 17, dark from 21 to 5
    const hr = view.face ? 12 : hourOf(Date.now()), day = Math.max(0, Math.min(1, hr < 12 ? (hr - 4.5) / 3 : (21 - hr) / 3.5)), dusk = Math.max(0, 1 - Math.abs(day - .45) * 2.4), L = LOOK[World.sandAt(P.x, P.z) > 0 ? 'D' : P.region]; night.value = 1 - day;
    lk.sky.set(L[2]).multiplyScalar(.2 + day * .8); lk.sky.lerp(lk.warm, dusk * .35); lk.sky.b += (1 - day) * .1; lk.sun.set(L[3]).lerp(lk.moon, (1 - day) * .8).lerp(lk.warm, dusk * .5); const kk = frame.on ? Math.min(1, dt * 1.5) : 1; frame.on = 1;
    if ((!cave || cave.sky) && torches[0].intensity) { torches.forEach(l => { l.intensity = 0; }); scene.background = sky; scene.fog.near = seeFar / 3; scene.fog.far = seeFar; } sky.lerp(lk.sky, kk); scene.fog.color.copy(sky); sun.color.lerp(lk.sun, kk); sun.intensity = .42 + day * .36; hemi.intensity = .5 + day * .14; lantern.intensity = Math.max(inside ? .4 : 0, (1 - day) * .75); lantern.position.set(P.x, y + 2.6, P.z); hemi.color.set('#cfe0f2').lerp(lk.moon, (1 - day) * .5); for (const w of lit) w.visible = day < .55;
    sun.position.set(view.x + 14, view.y + 26, view.z + 10); sun.target.position.set(view.x, view.y, view.z); { const far = Math.hypot(P.x - (frame.x ?? 1e6), P.z - (frame.z ?? 1e6)) > 40; raiseNear(P.x - off.x, P.z - off.z, far); frame.x = P.x; frame.z = P.z; } const zk = World.zoneAt(P.x, P.z); if (zk !== (cave ? cave.k : 0)) enter(zk); if (cave && !cave.sky) underground(P, y, T); if (keep) indoors(P, T, day);
    // the feet go to the right distance from the work, within a step of where the player is
    const st = P.stand, want = st && P.act !== 'walk' ? [st[0] - P.x, st[1] - P.z] : [0, 0], q0 = Math.min(1, dt * 7), wl = Math.hypot(...want), cap = wl > 1.4 ? 1.4 / wl : 1; pl.off = pl.off || [0, 0]; pl.off = pl.off.map((v, i) => v + (want[i] * cap - v) * q0);
    const X = P.x + pl.off[0], Z = P.z + pl.off[1]; if (P.flinch) { P.flinch = 0; pl.flinch = 1; } pl.root.position.set(X, H(X, Z), Z); pl.yaw = turn(pl.yaw, P.yaw, Math.min(1, dt * 12)); if (P.spin > 0) P.spin -= dt; pl.root.rotation.y = pl.yaw + (P.spin > 0 ? P.spin / .5 * 6.2832 : 0); const B = P.beat || {}; pose(pl, P.act, dt, { ...B, swing: B.pre == null ? P.swing : 0, water: floatAt(pl, X, Z, B.fish) }, T); if (P.act === "idle") nod(pl); stepNodes(dt);
    let made = 0; const reach = Math.min(touch ? 38 : 50, seeFar - 12), here = cave ? cave.k : 0;   // the zones lie at sea: nobody may see into them from the shore
    for (const e of movers) {
      const q = Math.hypot(e.px - view.x, e.pz - view.z), near = q < reach && !(Fest.on && Fest.blind(e)) && !(e.dead > 0 && !(e.fall > 0)) && !(view.face && q < 7) && World.zoneAt(e.px, e.pz) === here; if (!near) { if (e.a) e.a.root.visible = false; continue; } if (!e.a) { if (made++) continue; e.a = body(e); }
      const a = e.a; a.root.visible = true; a.root.position.set(e.px, H(e.px, e.pz), e.pz); a.yaw = turn(a.yaw, e.yaw || 0, Math.min(1, dt * 8)); a.root.rotation.y = a.yaw; const over = e.fall > 0 ? Math.min(1, (FALL - e.fall) / .85) : 0; a.g.rotation.z = over * over * 1.5; a.g.position.y = over * over * (a.beast ? .16 : .1) * a.g.scale.x - (e.fall > 0 && e.fall < .5 ? (.5 - e.fall) * 1.2 : 0); { let act = e.moving ? 'walk' : e.act || 'idle', b = { swing: e.swing || 0, fall: e.fall > 0 }; if (e.flinch) { e.flinch = 0; a.flinch = 1; }
        if (e.type === 'npc') { const w = e.moving || !e.act ? null : { forge: 'hammer', range: 'ladle', lab: 'pestle', pond: 'rod', wood: 'axe' }[e.place] || e.spot && e.spot.tool; Anim.wield(a, w, w ? 1 : 0, null, true); b.at = e.place; { const x = P.x - e.px, z = P.z - e.pz, d = Math.hypot(x, z); let r = Math.atan2(x, z) - a.yaw; r -= Math.round(r / 6.2832) * 6.2832; b.npc = { talk: !!e.talk, look: d < 5 && Math.abs(r) < 1.5 ? Math.max(-.9, Math.min(.9, r)) : null }; if (!e.talk && !e.moving && !e.act && d >= 5) { const o = e.pal && (T < e.pal.until) ? e.pal.o : (e.pal = { until: T + 3 + Math.random() * 2, o: World.npcs.find(o => o !== e && !o.moving && !o.act && !(o.dead > 0) && Math.hypot(o.px - e.px, o.pz - e.pz) < 3.2) }).o; if (o) { let r = Math.atan2(o.px - e.px, o.pz - e.pz) - a.yaw; r -= Math.round(r / 6.2832) * 6.2832; b.npc = { talk: Math.sin(T * .35 + (e.px + o.px) * 3) * (e.px < o.px ? 1 : -1) > 0, look: Math.max(-1, Math.min(1, r)) }; } } } if (e.spot && e.spot.up && !e.moving) a.root.position.y += e.spot.up; if (act === 'chop') act = 'split'; if (act === 'fish') { const t = (T + a.seed) % 14; b.el = t; b.left = 14 - t; const o = World.ponds.find(o => Math.hypot(o.x - e.px, o.z - e.pz) < 14); b.water = [0, o ? o.y + .06 - H(e.px, e.pz) : -.3, 2.6]; } if (act === 'craft' && e.place === 'range') { const d = Math.hypot(e.spot.fx - e.px, e.spot.fz - e.pz) || 1, k = 1 - .85 / d; a.root.position.x += (e.spot.fx - e.px) * k; a.root.position.z += (e.spot.fz - e.pz) * k; } }
        else if (e.fight > 0 && !e.moving && !(e.swing > 0 && e.m.manual)) { act = 'fight'; const n = (e.at || 0); b = Math.hypot(e.px - P.x, e.pz - P.z) < strikeFrom(e.m) ? { pre: 2.8 - n, post: e.struck ? n : 9, swing: e.swing } : { pre: 9, post: 9, swing: 0 }; }
        const low = e.act === 'sleep' && !e.moving ? 2 : e.act === 'sit' && !e.moving ? 1 : 0; if (low || a.low) { a.low = low; a.g.rotation.x = low === 2 ? -1.52 : 0; a.root.children[0].visible = !low; if (low === 1) a.root.position.y -= .36 * a.g.scale.y; if (low === 2) { a.root.position.y = H(e.px, e.pz) + .62; a.g.rotation.z = 0; } }
        pose(a, act, dt, b, T); if (e.type === 'npc' && !e.moving) nod(a); } if (a.name) { a.name.visible = q < 11 && Math.hypot(e.px - cam.position.x, e.pz - cam.position.z) > 5; a.new.visible = e.mark === '!'; a.done.visible = e.mark === '?'; }
    }
    stack(movers.filter(e => e.a && e.a.root.visible && e.a.name && e.a.name.visible), dt);
    for (const e of folk()) {
      const near = Math.hypot(e.px - view.x, e.pz - view.z) < reach + 8; if (!near) { if (e.a) e.a.root.visible = false; continue; } if (!e.a || e.worn !== e.wear) { if (made++) { if (!e.a) continue; } else dress(e); } if (e.tool !== e.p.t) { e.tool = e.p.t; wield(e.a, worn(e.p), e.tool); }
      const a = e.a; a.root.visible = true; a.root.position.set(e.px, H(e.px, e.pz), e.pz); a.yaw = turn(a.yaw, e.yaw, Math.min(1, dt * 10)); a.root.rotation.y = a.yaw; pose(a, e.moving ? 'walk' : e.p.a, dt, { swing: e.swing, at: { ladle: 'range', pestle: 'lab' }[e.p.t] || 'forge' }, T); if (!e.moving) nod(a); a.name.visible = Math.hypot(e.px - cam.position.x, e.pz - cam.position.z) > 4;
    }
    { const all = [[P, Play.S.pet, P.x, P.z, P.yaw, !view.face, Play.S.pet ? Wild.lvOf(Play.S, Play.S.pet) : 1, P.act === 'fight'], ...folk().map(e => [e, e.p.k, e.px, e.pz, e.yaw || 0, !!e.a && Math.hypot(e.px - view.x, e.pz - view.z) < reach, e.p.kl, e.p.a === 'fight'])]; for (const [o, id, x, z, yaw, show, l, hot] of all) pal(o, id, x, z, yaw, dt, T, show, l, hot); if (pals.size > all.length) for (const [o, q] of pals) if (o !== P && !players.includes(o) && !idlers.includes(o)) { scene.remove(q.a.root); pals.delete(o); } }
    if (!frame.show || frame.k++ % 30 === 0) { frame.k = frame.k || 1; frame.show = World.ents.filter(e => e.o3 || e.m3); }
    for (const e of frame.show) if (e.o3 && e.type !== 'portal') e.o3.visible = !(e.vale && e.dead) && (e.zone || 0) === here && Math.abs(e.x - view.x) < 44 && Math.abs(e.z - view.z) < 44; else if (e.o3) { e.o3.visible = (e.zone || 0) === here && Math.hypot(e.x - view.x, e.z - view.z) < 60; } for (const e of frame.show) if (e.m3) { e.m3.visible = !e.dead && Math.abs(e.x - view.x) < 50 && Math.abs(e.z - view.z) < 50; if (e.m3.visible) { e.m3.rotation.y = T; e.m3.position.y = e.y + Math.sin(T * 2 + e.x) * .06; } }
    // beyond the mist nothing can be seen, so nothing is drawn there
    const deep = !cave || !!cave.sky; const wide = cave && cave.vale ? Math.max(104, seeFar) : seeFar; if (wide > seeFar || scene.fog.vale) { scene.fog.near = wide / 3 + (wide > seeFar ? 12 : 0); scene.fog.far = wide; scene.fog.vale = wide > seeFar; } cam.far = deep ? wide + (lv > 2 ? 4 : 24) : 150; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); if (deep) dome.scale.setScalar(Math.min(1, cam.far * .92 / 110)); seen.setFromProjectionMatrix(eyeM.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    for (const d in groups) { const g = groups[d], u = g.userData; const dx = u.x + off.x - cam.position.x, dz = u.z + off.z - cam.position.z, q = Math.hypot(dx, dz); g.visible = cave && !cave.sky ? q < 60 : q < seeFar + 40 && (high && q < 58 || (ball.center.set(u.x + off.x, H(u.x, u.z) + 2, u.z + off.z), seen.intersectsSphere(ball))); if (g.visible && u.lush !== lush + g.children.length) { u.lush = lush + g.children.length; for (const m of g.children) if (m.userData.grass) m.count = Math.ceil(m.userData.grass * lush); } } const inHeart = Math.hypot(cam.position.x, cam.position.z) < 5.5; for (const m of heart) m.visible = !inHeart;
    for (const [g, x, z, r] of far) { g.visible = Math.hypot(x + off.x - view.x, z + off.z - view.z) < r && !(g.isSprite && (off.y || Math.hypot(x - cam.position.x, z - cam.position.z) < 5.5)); if (g.isSprite && g.visible) modest(g, x, z); }
    fair.userData.top.visible = !Bazaar.under(P.x, P.z); fair.userData.warm.visible = day < .95; fair.userData.warm.material.opacity = (1 - day) * .9;
    for (const [g] of far) if (g.visible && g.userData.live) g.userData.live(calm ? 0 : T); for (const e of frame.show) if (e.o3 && e.o3.userData.tick && e.o3.visible) e.o3.userData.tick(T);
    for (const [m, s, b] of spin) { m.rotation.y += dt * s; if (b) m.position.y = b + Math.sin(T * 1.2) * .18; }
    for (const e of (frame.fish = frame.fish || nodes.filter(e => e.rip))) if (Math.abs(e.x - view.x) < 40) e.rip.forEach((m, i) => { const q = (T * .5 + i * .5 + e.i * .13) % 1; m.scale.setScalar(.4 + q * 1.5); m.visible = e.down <= 0; });
    if (markT > 0) { markT -= dt; mark.visible = true; mark.scale.setScalar(.5 + markT); mark.material.opacity = Math.min(1, markT * 2); } else mark.visible = false;
    const t = P.target; sel.visible = !!t && !(t.dead > 0) && t.type !== 'door'; if (t) { const x = t.px ?? t.x, z = t.pz ?? t.z; sel.position.set(x, (t.kind === 'fish' ? t.wy : H(x, z)) + .08, z); sel.scale.setScalar(t.type === 'mob' ? t.m.scale : 1.2); }
    for (let i = 0; i < PN; i++) if (pv[i] && pv[i][3] > 0) { const v = pv[i]; v[3] -= dt; v[1] -= 7 * dt; pp[i * 3] += v[0] * dt; pp[i * 3 + 1] += v[1] * dt; pp[i * 3 + 2] += v[2] * dt; if (v[3] <= 0) pp[i * 3 + 1] = -99; } pg.attributes.position.needsUpdate = true;
    drawing = true; R.render(scene, cam); drawing = false;
  }
  frame.n = 0;
  return { lookUp, sky3, person, petPic, petBody, pose, palOf: o => pals.get(o), growth, nip: o => { const q = pals.get(o); if (q) q.nip = 1; }, plot, portrait, bust, scene, cam, add: o => scene.add(o), den: on => { if (keep) { keep.lid.visible = !on; keep.den.visible = on; } denOn = on; }, oddLight: on => { oddOn = on; }, thing, flying, players, idlers, dropPlayer, raiseNear, zones, cv, view, map, quality, pace, get level() { return lv; }, setLevel: level, size, player, nodeDown, nodeHit, fell, setMark, burst, pick, project, frame, touch, info: () => R.info.render };
})();
