// One continuous skin per creature, with muscles, stretched over bones. The shapes come from the sculpting tool (sculpt/) and live in SKINS.
// make() builds the bones as groups, so beast.js, fauna.js and anim.js move them like any other body.
const Skins = (() => {
  const raw = (s, T) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new T(u.buffer); }, shapes = {};
  // plain vertex colours, no pixel pattern; kind 19 and up shines by itself
  const MAT = (() => { const m = new THREE.MeshLambertMaterial({ vertexColors: true, skinning: true }); m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float kind; varying float vK;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvK = kind;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vK;').replace('#include <color_fragment>', '#include <color_fragment>\nif (vK > 18.) { totalEmissiveRadiance = diffuseColor.rgb; diffuseColor.rgb = vec3(0.); }').replace('#include <fog_fragment>', Shape.GRADE); }; m.customProgramCacheKey = () => 'skin'; return m; })();
  const X = new THREE.Vector3(1, 0, 0), x = new THREE.Vector3(), y = new THREE.Vector3(), z = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  function shape(id) {
    if (shapes[id]) return shapes[id]; const d = SKINS[id], g = new THREE.BufferGeometry(), p = raw(d.p, Int16Array), pos = new Float32Array(p.length); for (let i = 0; i < p.length; i++) pos[i] = p[i] * d.q; const nor = Float32Array.from(raw(d.m, Int8Array), v => v / 127);
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(d.tint || raw(d.c, Uint8Array), 3, true)); g.setAttribute('kind', new THREE.BufferAttribute(Float32Array.from(raw(d.k, Uint8Array)), 1)); g.setAttribute('skinIndex', new THREE.BufferAttribute(Uint16Array.from(raw(d.j, Uint8Array)), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(raw(d.w, Uint8Array), 4, true)); g.setIndex(new THREE.BufferAttribute(raw(d.i, Uint16Array), 1)); g.computeBoundingSphere(); g.boundingSphere.radius *= 1.4;
    // how every bone stood when the skin was laid over it
    const inv = d.b.map(([, , at, dir]) => { const m = new THREE.Matrix4(); if (dir) { y.set(...dir).negate().normalize(); x.copy(X).addScaledVector(y, -y.x).normalize(); z.crossVectors(x, y); m.makeBasis(x, y, z); } return m.setPosition(...at).invert(); }); return shapes[id] = { g, inv, b: d.b };
  }
  // root: the group everything stands in; base: height of the ground under the origin of 'body'. Returns the bones by name
  function make(id, g, body) {
    const s = shape(id), B = { body }; body.home = new THREE.Vector3(); const at = {}; s.b.forEach(([n, , p]) => at[n] = p);
    s.b.forEach(([n, par, p, dir]) => { if (n === 'body') return; const b = B[n] = new THREE.Group(), q = par ? s.b.find(k => k[0] === par) : null, o = q ? q[2] : [0, 0, 0]; if (q && q[3]) b.position.set(0, -Math.hypot(...q[3]), 0); else b.position.set(p[0] - o[0], p[1] - o[1], p[2] - o[2]); b.home = b.position.clone(); (par ? B[par] : g).add(b); });
    const m = new THREE.SkinnedMesh(s.g, MAT); m.castShadow = m.receiveShadow = true; g.add(m); m.bind(new THREE.Skeleton(s.b.map(([n]) => B[n]), s.inv), new THREE.Matrix4()); return { B, at, mesh: m, d: SKINS[id], len: n => Math.hypot(...s.b.find(k => k[0] === n)[3]) };
  }
  // names for the groups of a body made by Models: 'arms.0.u', 'tail.2', 'head' and so on
  function names(r) {
    const m = new Map(), put = (o, n) => { if (o && o.isObject3D) { if (!m.has(o)) m.set(o, n); } else if (o && typeof o === 'object' && !o.isVector3) Object.keys(o).forEach(k => put(o[k], n ? n + '.' + k : k)); };
    put(r.body, 'body'); put(r.head, 'head'); put(r.rig || {}, ''); put(r.wings, 'wings'); put(r.cape, 'cape'); put(r.tailLinks, 'tail'); put(r.rotor, 'rotor'); r.legs.forEach((g, i) => { put(g, 'leg' + i); put(g.low, 'leg' + i + '.low'); put(g.foot, 'leg' + i + '.foot'); }); r.arms.forEach((g, i) => { put(g, 'arm' + i); put(g.low, 'arm' + i + '.low'); put(g.wrist, 'arm' + i + '.wrist'); put(g.fingers, 'arm' + i + '.fingers'); }); return m;
  }
  // lay a skin over such a body: its own loose parts are gone, only the groups that move are left
  function graft(id, r) {
    const s = shape(id), by = {}; names(r).forEach((n, o) => by[n] = o); const old = []; r.g.traverse(o => { if (o.isMesh) old.push(o); }); old.forEach(o => o.parent.remove(o)); r.g.updateMatrixWorld(true);
    const m = new THREE.SkinnedMesh(s.g, MAT); m.castShadow = m.receiveShadow = true; const bones = s.b.map(([n]) => by[n]); if (bones.includes(undefined)) console.error('skin ' + id + ': no bone ' + s.b.filter(([n]) => !by[n]).map(q => q[0])); r.g.add(m); m.bind(new THREE.Skeleton(bones), new THREE.Matrix4()); return r;
  }
  // a creature that borrows a skin: the same shape, with every colour moved to its own two; dark stays dark and what shines keeps shining
  function alias(m) {
    if (!m.skin || typeof SKINS === 'undefined' || SKINS[m.id] || !SKINS[m.skin]) return; const d = SKINS[m.skin], a = new THREE.Color(m.col), b = new THREE.Color(m.col2), c = raw(d.c, Uint8Array), k = raw(d.k, Uint8Array), n = c.length / 3; SKINS[m.id] = d.b && { ...d, c: null }; const o = new Uint8Array(c.length); let sum = 0; const lum = i => (c[i * 3] * .35 + c[i * 3 + 1] * .5 + c[i * 3 + 2] * .15) / 255; for (let i = 0; i < n; i++) sum += lum(i); const mid = sum / n;
    for (let i = 0; i < n; i++) { const l = lum(i), hi = Math.max(0, Math.min(1, (l - mid) / (1 - mid) * 1.5)), f = k[i] > 18 ? 1 : Math.min(1.25, .35 + .65 * l / mid), g = k[i] > 18 ? .85 : hi; o[i * 3] = Math.min(255, (a.r + (b.r - a.r) * g) * f * 255); o[i * 3 + 1] = Math.min(255, (a.g + (b.g - a.g) * g) * f * 255); o[i * 3 + 2] = Math.min(255, (a.b + (b.b - a.b) * g) * f * 255); } SKINS[m.id].tint = o;
  }
  const loose = m => typeof SKINS !== 'undefined' && SKINS[m.id] && SKINS[m.id].rig === 'graft';
  // ---- people: parts from the wardrobe (p-...), coloured for this person and joined into one skin ----
  const SLOT = ['skin', 'tunic', 'pants', 'boot', 'hair', 'belt', 'metal', 'metal2', 'trim', 'skirt', 'cape', 'capeTrim', 'cuff', 'eye', 'fur', 'hat', 'hood', 'crown', 'gem', 'gold', 'wing', 'wing2', 'leaf', 'wood', 'dark', 'bone', 'sash', 'flame', 'flame2', 'antler', 'brow', 'fletch', 'white', 'lip', 'second', 'sole'], sewn = new Map();
  const tone = (c, f) => '#' + new THREE.Color(c).multiplyScalar(f).getHexString();
  function colours(o) {
    const t = o.tunic, hair = o.hair || '#5a3a24', pl = o.plate, m = pl || o.helm || o.shield || ['#8d99ae', '#5d677a']; return { skin: o.skin || '#d9a27c', tunic: t, pants: o.pants || tone(t, .5), boot: pl ? pl[1] : o.boot || '#54392a', hair, belt: o.belt || '#6b4a2e', metal: m[0], metal2: m[1], trim: o.trim || tone(o.skirt || t, .7), skirt: o.skirt || t, cape: o.cape || t, capeTrim: o.cape ? o.capeTrim || tone(o.cape, .62) : '#a8322a', cuff: o.cuff || '#6b4a2e', eye: o.eye || '#2a1c16', fur: o.fur || '#e8e0d0', hat: o.hat || '#7a5a34', hood: o.hood || t, crown: o.crown || '#f2c14a', gem: o.gem || '#f4efe6', gold: '#d8b04a', wing: o.wings || o.wing || '#fffaf0', wing2: o.wings2 || '#fffaf0', leaf: o.wreath || '#4f9a3e', wood: '#7a5534', dark: '#1a1318', bone: '#e4dcc4', sash: o.sash || '#6b4a2e', flame: '#ff8a2a', flame2: '#ffd05a', antler: o.antlers || '#a8824a', brow: tone(hair, .7), fletch: '#f4efe6', white: '#ece6da', lip: '#' + new THREE.Color(o.skin || '#d9a27c').multiply(new THREE.Color(.86, .56, .52)).getHexString(), second: o.second || tone(t, .62), sole: '#2c211a' };
  }
  // which pieces make up this person. The numbers are the choices of the character screen; who has none (the townspeople) gets some that always stay the same for them
  const TAILS = { 1: 'tail', 2: 'long', 7: 'braids', 10: 'bob' }, FLAP = [0, 5, 7, 8, 9], LEGS = ['legs', 'leg1', 'leg2', 'leg3', 'leg4', 'leg5', 'leg6'], FEET = ['boots', 'boot1', 'boot2', 'boot3', 'boot4'], HANDS = [1, 0, 2, 3];
  function fill(o) {
    if (o.style) return o; let h = 7; for (const c of String(o.tunic) + o.hair + o.skin + o.pants) h = (h * 31 + c.charCodeAt(0)) >>> 0; const of = (l, k) => l[(h >>> k) % l.length];
    return { ...o, style: 1, face: of([0, 1, 2], 2), cut: o.bald ? 3 : o.tail ? 1 : o.long ? 2 : of([0, 13, 5, 0, 11, 4], 5), jaw: o.beard ? of([1, 1, 3, 5], 9) : 0, shirt: o.skirt || o.jerkin ? 0 : of([0, 1, 2, 9, 0, 7], 12), sleeve: o.skirt ? 5 : of([0, 0, 4, 1], 15), hands: 0, trouser: 0, feet: 0, second: o.second || (o.skirt || o.jerkin ? null : of(['#d8cfb8', '#c9b48a', '#8d8d92', '#e4dcc8'], 18)) };
  }
  function parts(o) {
    if (o.bone) { const l = ['bones']; if (o.skirt && !o.fairy) l.push('robe'); for (const n of ['helm', 'fur', 'cape', 'hat', 'hood', 'crown', 'antlers', 'flame']) if (o[n]) l.push(n); return l; }
    const k = o.fem ? 'f.' : 'm.', robe = o.skirt && !o.fairy, gown = !robe && (o.trouser === 3 || o.trouser === 4), shirt = robe || o.jerkin ? 0 : o.shirt, l = [k + 'head' + o.face, k + 'top' + shirt, k + 'arm' + (o.plate ? 0 : robe ? 5 : o.jerkin ? 0 : o.sleeve), k + 'hand' + (o.plate || robe ? 0 : o.jerkin ? 1 : HANDS[o.hands]), robe || o.plate ? 'legs' : LEGS[o.trouser], o.plate ? 'boots' : FEET[o.feet]];
    if (o.plate) l.push(k + 'plate'); else { if (!robe && !gown && FLAP.includes(shirt)) l.push('flap'); if (robe || shirt !== 4) l.push('belt'); if (o.sash) l.push('sash'); }
    if (robe) l.push('robe'); if (o.jaw) l.push('beard' + o.jaw); const kind = o.hat && !o.wizard ? o.hatKind || 'hat' : null, open = kind === 'band' || kind === 'circlet';
    if (o.cut !== 3 && !o.helm) l.push(o.hood ? 'hair1' : (o.hat && !open && o.cut !== 4) || o.crown && 0 ? 'hairhat' : [1, 2, 7].includes(o.cut) || SKINS['p-hair' + o.cut] ? 'hair' + o.cut : 'hair0'); if (TAILS[o.cut] && !o.hood) l.push(TAILS[o.cut]); if (kind) l.push(kind);
    for (const n of ['helm', 'fur', 'cape', 'hood', 'crown', 'antlers', 'flame', 'fairy']) if (o[n]) l.push(n); if (o.wings) l.push('wings'); return l;
  }
  // joins shapes; every corner gets its colour from its slot and its shade. Helm and shield keep their own metal, whatever the plate is made of
  function sew(list, o) {
    const col = colours(o), own = SLOT.map(n => new THREE.Color(col[n])), worn = list.map(n => o[n] && /^(helm|shield)$/.test(n) ? own.map((c, i) => SLOT[i] === 'metal' ? new THREE.Color(o[n][0]) : SLOT[i] === 'metal2' ? new THREE.Color(o[n][1]) : c) : o.shirt === 2 && !o.skirt && !o.jerkin && /arm\d/.test(n) ? own.map((c, i) => SLOT[i] === 'tunic' ? own[SLOT.indexOf('second')] : SLOT[i] === 'second' ? own[SLOT.indexOf('second')].clone().multiplyScalar(.8) : c) : own), S = list.map(n => shape('p-' + n)), n = S.reduce((s, q) => s + q.g.attributes.position.count, 0), size = { position: 3, normal: 3, kind: 1, skinIndex: 4, skinWeight: 4 }, g = new THREE.BufferGeometry(), out = {};
    for (const k in size) { const T = S[0].g.attributes[k].array.constructor, a = new T(n * size[k]); let i = 0; for (const q of S) { a.set(q.g.attributes[k].array, i); i += q.g.attributes[k].array.length; } g.setAttribute(k, new THREE.BufferAttribute(a, size[k], k === 'skinWeight')); }
    const c = new Uint8Array(n * 3); let i = 0; S.forEach((q, no) => { const c3 = worn[no], a = q.g.attributes.color.array; for (let j = 0; j < a.length; j += 3, i += 3) { const k = c3[a[j + 1]], f = a[j] / 128; c[i] = Math.min(255, k.r * f * 255); c[i + 1] = Math.min(255, k.g * f * 255); c[i + 2] = Math.min(255, k.b * f * 255); } }); g.setAttribute('color', new THREE.BufferAttribute(c, 3, true));
    const ix = []; let at = 0; for (const q of S) { const a = q.g.index.array; for (let j = 0; j < a.length; j++) ix.push(a[j] + at); at += q.g.attributes.position.count; } g.setIndex(ix); g.computeBoundingSphere(); g.boundingSphere.radius *= 1.5; return g;
  }
  // takes the loose parts off a person made by Models.hum and puts the skin on
  function clothe(r, o) {
    o = fill(o);     const by = {}, old = []; names(r).forEach((n, q) => by[n] = q); r.g.traverse(q => { if (q.isMesh) old.push(q); }); old.forEach(q => q.parent.remove(q)); r.g.updateMatrixWorld(true);
    const list = parts(o), key = JSON.stringify([list, colours(o), o.helm, o.shirt === 2]); let g = sewn.get(key); if (!g) { g = sew(list, o); sewn.set(key, g); if (sewn.size > 60) { const k = sewn.keys().next().value; sewn.delete(k); } }
    const m = new THREE.SkinnedMesh(g, MAT); m.castShadow = m.receiveShadow = true; const none = r.body; r.g.add(m); m.bind(new THREE.Skeleton(shape('p-legs').b.map(([n]) => by[n] || none)), new THREE.Matrix4());
    const hard = (id, to) => { const q = new THREE.Mesh(sew([id], o), HARD); q.castShadow = q.receiveShadow = true; to.add(q); return q; };
    if (o.shield) { const q = hard('shield', by['arm1.low']); q.position.set(.08, -.12, .03); q.rotation.y = 1.45; r.shield = r.body.shield = q; } if (o.quiver) { r.quiver = hard('quiver', r.body); r.quiver.visible = false; } return r;
  }
  const wardrobe = () => typeof SKINS !== 'undefined' && !!SKINS['p-legs'];
  // something held or worn: a small shape without bones of its own
  const HARD = MAT.clone(); HARD.skinning = false; HARD.onBeforeCompile = MAT.onBeforeCompile; HARD.customProgramCacheKey = () => 'prop';
  const prop = (id, to, p, rot = [0, 0, 0]) => { const m = new THREE.Mesh(shape(id).g, HARD); m.castShadow = m.receiveShadow = true; m.position.set(...p); m.rotation.set(...rot); to.add(m); return m; };
  const ARMS = [['w-club', 1], ['w-blade', 0], ['w-spear', 0], ['w-blade', 1], ['w-club', 0]]; let nth = 0;
  const v3 = p => new THREE.Vector3(...p);
  const RIG = {
    dragon(r, K) {
      const { B, at, len } = K; r.head = B.head; r.legs = [0, 1, 2, 3].map(i => { B['u' + i].low = B['l' + i]; return B['u' + i]; });
      r.rig = { kind: 'dragon', long: 1, chest: B.chest, neck: [B.n0, B.n1, B.n2], jaw: B.jaw, tail: [0, 1, 2, 3, 4, 5].map(i => B['t' + i]), legs: r.legs.map((u, i) => ({ s: i === 0 || i === 3 ? -1 : 1, front: i < 2, u, foot: B['f' + i], at: v3(at['u' + i]), a: len('u' + i), b: len('l' + i), ankle: at['f' + i][1] })), wings: ['L', 'R'].map((w, i) => ({ s: i ? 1 : -1, sh: B['w' + w], el: B['e' + w], mid: B['m' + w], tip: B['p' + w] })), beat: 5.5 / Math.pow(r.size || 1, .4) };
    },
    beast(r, K) {
      const { B, at, len } = K; r.head = B.head; const h = at.body[1] / .97; r.legs = [0, 1, 2, 3].map(i => { B['u' + i].low = B['l' + i]; return B['u' + i]; });
      r.beast = { h, hips: B.hips, chest: B.chest, neck: B.neck, jaw: B.jaw, ears: [B.e0, B.e1], tail: [B.t0, B.t1, B.t2], droop: K.d.droop || [-.35, -.42, -.12], legs: r.legs.map((u, i) => ({ u, p: B['p' + i], toe: B['f' + i], a: len('u' + i), b: len('l' + i), c: len('p' + i), at: v3(at['u' + i]).setY(at['u' + i][1] - at.body[1]), stand: at['f' + i][2] })), wide: at.f1[0], style: K.d.style || 'bite' };
    },
    biped(r, K) {
      const { B, at, len } = K, S = [-1, 1]; r.head = B.head; r.legs = [B.u0, B.u1]; r.arms = [B.a0, B.a1]; [0, 1].forEach(i => { B['u' + i].low = B['l' + i]; B['a' + i].low = B['b' + i]; });
      r.rig = { kind: 'biped', chest: B.chest, jaw: B.jaw, ears: [B.e0, B.e1], arms: S.map((s, i) => ({ s, u: B['a' + i], l: B['b' + i], hand: B['h' + i], fingers: [0, 1, 2].map(j => B['g' + i + j]) })), legs: S.map((s, i) => ({ s, u: B['u' + i], foot: B['f' + i], at: v3(at['u' + i]), a: len('u' + i), b: len('l' + i), ankle: at['f' + i][1] })), gape: .15, stoop: .52, slump: .36, bob: 1, gait: .34, lift: .12 };
      // every goblin picks a weapon, some carry a shield as well
      const [w, sh] = ARMS[(r.arm ?? nth++) % ARMS.length]; r.rig.armed = w === 'w-spear' ? 'stab' : 'swing'; r.rig.shield = sh; prop(w, B.h1, [-.022, -.075, .03]); if (sh) prop('w-shield', B.b0, [-.06, -.14, 0], [0, Math.PI, 0]);
    },
  };
  // fills r (g, body, legs, arms) for creature m; false when it has no skin of its own yet
  function dress(m, r, g, body) { if (typeof SKINS === 'undefined' || !SKINS[m.id] || loose(m)) return false; r.size = m.scale; r.arm = m.arm; RIG[SKINS[m.id].rig || m.look](r, make(m.id, g, body)); return true; }
  return { alias, dress, make, RIG, graft, names, loose, clothe, wardrobe };
})();
