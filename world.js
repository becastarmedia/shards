// The map: blocked tiles, where everything stands, and path finding. The land itself (heights, coast, rivers, roads) was surveyed
// beforehand and comes from land.js. Free of rendering and always the same, so every client and a server have the same world.
const World = (() => {
  const SEED = 1207, HALF = 952, N = HALF * 2, WALL = 29, TAU = Math.PI * 2, W = N + 1;
  let sd = LAND.sd; const rand = () => { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; };
  const hash = (x, z) => { let h = (x * 374761393 + z * 668265263 + SEED) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const sm = t => t * t * (3 - 2 * t), mix = (a, b, t) => a + (b - a) * t, cl = (v, a, b) => Math.min(b, Math.max(a, v)), st = (a, b, v) => sm(cl((v - a) / (b - a), 0, 1));
  function noise(x, z) { const X = Math.floor(x), Z = Math.floor(z), u = sm(x - X), v = sm(z - Z); return mix(mix(hash(X, Z), hash(X + 1, Z), u), mix(hash(X, Z + 1), hash(X + 1, Z + 1), u), v); }
  const fbm = (x, z) => noise(x, z) * .65 + noise(x * 2.3 + 9, z * 2.3 + 4) * .35, angOf = i => (i + .5) * TAU / 8, at = (a, r, side = 0) => [Math.sin(a) * r + Math.cos(a) * side, -Math.cos(a) * r + Math.sin(a) * side];
  // ---- unpack the survey: every number is the difference with its neighbour, see tools/bake.js ----
  function unpack(s, A, w, q) {
    const B = atob(s), up = new Int32Array(w); let p = 0, run = 0, left = 0, i = 0;
    for (let o = 0; o < A.length; o++) { if (!i) left = 0; let d = 0; if (run) run--; else { d = B.charCodeAt(p++); if (d === 128) { run = B.charCodeAt(p++) - 1; d = 0; } else if (d === 127) { d = B.charCodeAt(p) | B.charCodeAt(p + 1) << 8; p += 2; if (d > 32767) d -= 65536; } else if (d > 127) d -= 256; } const v = (o < w || !i ? i ? left : up[0] : Math.round((left + up[i]) / 2)) + d; A[o] = v * q; left = up[i] = v; if (++i === w) i = 0; }
    return A;
  }
  const hv = unpack(LAND.hv, new Float32Array(W * W), W, .04), SH = unpack(LAND.SH, new Int16Array(W * W), W, 1), RD = unpack(LAND.RD, new Int16Array(W * W), W, 1), RO = unpack(LAND.RO, new Int16Array(W * W), W, 1), REG = unpack(LAND.REG, new Uint8Array(N * N), N, 1), NAMES = ['N', ...RING];  for (const k of ['hv', 'SH', 'RD', 'RO', 'REG']) LAND[k] = '';
  const { RIVERS, lakes, ponds, ends, cities, villages, marks, roads, bridges } = JSON.parse(JSON.stringify(LAND)), towns = [...cities, ...villages], cityOf = {}, siteOf = {}; towns.forEach(c => { cityOf[c.id] = c; c.name = CITY[c.id] || c.id; });
  marks.forEach(c => { const s = SITES.find(s => s[0] === c.id); c.name = s[4]; c.lv = s[5]; siteOf[c.id] = c; }); siteOf.lantern.a = 1.87;   // its door looks at the road, not over the cliff
  // the lairs of the dragons are worlds of their own, see nest(). In the open there is only a way in, on ground that is made level here
  const lairs = LAND.lairs.filter(l => !Object.values(NESTS).some(n => n.boss === l.id)).map(l => ({ ...l })), nests = Object.entries(NESTS).map(([id, D]) => {
    const l = LAND.lairs.find(l => l.id === D.boss), [x, z] = D.at || [l.x, l.z], t = D.look ? { x: D.look[0], z: D.look[1] } : towns.reduce((a, c) => Math.hypot(c.x - x, c.z - z) < Math.hypot(a.x - x, a.z - z) ? c : a), c = { id, kind: 'nest', x, z, r: D.r, name: D.name, lv: D.lv, a: Math.atan2(x - t.x, t.z - z), d: D.d }, y = hv[Math.round(z + HALF + .5) * W + Math.round(x + HALF + .5)];
    for (let b = -14; b <= 14; b++) for (let a = -14; a <= 14; a++) { const o = (Math.round(z) + b + HALF) * W + Math.round(x) + a + HALF, q = Math.hypot(a, b); if (q < 13) hv[o] = mix(y, hv[o], Math.max(0, Math.min(1, (q - D.r) / (13 - D.r)))); }
    marks.push(c); return siteOf[id] = c;
  });
  const regionAt = (x, z) => NAMES[REG[cl(Math.round(z) + HALF, 0, N - 1) * N + cl(Math.round(x) + HALF, 0, N - 1)]], grid = (A, x, z) => A[cl(Math.round(z + HALF + .5), 0, N) * W + cl(Math.round(x + HALF + .5), 0, N)];
  const loc = (c, deg, r) => { const [x, z] = at(c.a + deg * Math.PI / 180, r); return [c.x + x, c.z + z]; };                            // place in a town: 0 degrees points away from the hub
  // town walls follow an uneven polygon, different for every town
  for (const c of cities) { const P = CITYPLAN[c.id]; if (!P) continue; const l = P.wall.map(([u, v]) => [(Math.atan2(u, v) * 180 / Math.PI + (P.turn || 0) + 360) % 360, Math.hypot(u, v)]).sort((a, b) => a[0] - b[0]), a = l[0], b = l[l.length - 1]; c.corner = [[b[0] - 360, b[1]], ...l, [a[0] + 360, a[1]]]; c.great = P; }
  // docks and canals of the cities: dug out with steep quays, so that the sea comes in
  for (const c of cities) for (const [a, b, d, e, half] of c.great && c.great.water || []) {
    const [ax, az] = loc(c, Math.atan2(a, b) * 180 / Math.PI, Math.hypot(a, b)), [bx, bz] = loc(c, Math.atan2(d, e) * 180 / Math.PI, Math.hypot(d, e)), u = bx - ax, v = bz - az, R = half + 2;
    for (let z = Math.floor(Math.min(az, bz) - R); z <= Math.max(az, bz) + R; z++) for (let x = Math.floor(Math.min(ax, bx) - R); x <= Math.max(ax, bx) + R; x++) { const o = (z + HALF) * W + x + HALF, X = x - .5, Z = z - .5, t = cl(((X - ax) * u + (Z - az) * v) / (u * u + v * v), 0, 1), q = Math.hypot(X - ax - u * t, Z - az - v * t); if (q < half) hv[o] = Math.min(hv[o], -2); }
  }
  const wallR = (c, deg) => { deg = (deg % 360 + 360) % 360; const i = c.corner.findIndex((q, k) => k && deg < q[0]), [a, p] = c.corner[i - 1], [b, q] = c.corner[i], A = (deg - a) * Math.PI / 180, B = (b - deg) * Math.PI / 180; return p * q * Math.sin(A + B) / (p * Math.sin(A) + q * Math.sin(B)); };
  const edgeOf = (p, x, z) => { const a = Math.atan2(x - p.x, z - p.z); return p.r * (.88 + .3 * noise(Math.sin(a) * 1.6 + p.x, Math.cos(a) * 1.6 + p.z)); };
  // the Glass Desert: 1 in the middle, 0 at its edge, below 0 outside
  const sandAt = (x, z) => regionAt(x, z) !== 'N' ? -1 : 1 - Math.hypot((x - 439) / 192, (z + 133) / 197) + (noise(x * .016 + 9, z * .016) - .5) * .5;
  // bridges carry you over the water; caves and crypts lie out at sea under a roof of their own, see dig()
  const deck = new Map(), UG = new Uint8Array(N * N), heightAt = (x, z) => {
    const X = Math.round(x), Z = Math.round(z), k0 = (Z + HALF) * N + X + HALF; if (UG[k0] && X >= -HALF && X < HALF) { const Z = zones[UG[k0]]; if (Z.vale) return deck.get(Math.round(z) * 4096 + X) ?? Vale.lift(x - Z.mid[0], z - Z.mid[1]); return Z.nest ? nestAt(Z.nest, x - Z.x, z - Z.z)[0] : 0; } if (deck.size) { const y = deck.get(Z * 4096 + X); if (y !== undefined) return y; }
    const fx = cl(x + HALF + .5, 0, N - .001), fz = cl(z + HALF + .5, 0, N - .001), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, k = j * W + i; return mix(mix(hv[k], hv[k + 1], u), mix(hv[k + W], hv[k + W + 1], u), v);
  };
  const hvAt = (x, z) => { const i = cl(Math.round(x + HALF + .5), 0, N), j = cl(Math.round(z + HALF + .5), 0, N); return hv[j * W + i]; };
  const roadDist = (x, z) => grid(RO, x, z) * .1, riverDist = (x, z) => grid(RD, x, z) * .1;
  // share of stone paving on the ground (0..1)
  const paveAt = (x, z) => { let p = 0; for (const c of towns) { const far = c.great ? 66 : 20; if (Math.abs(x - c.x) > far || Math.abs(z - c.z) > far) continue; if (c.great && c.corner) { const q = Math.hypot(x - c.x, z - c.z), e = q < 40 ? 9 : wallR(c, (Math.atan2(x - c.x, c.z - z) - c.a) * 180 / Math.PI) - q; p = Math.max(p, cl(e * .5, 0, c.great.floor ?? .62)); } if (c.great) for (const [ax, az, bx, bz, w] of c.pave || []) { const u = bx - ax, v = bz - az, t = cl(((x - ax) * u + (z - az) * v) / (u * u + v * v || 1), 0, 1); p = Math.max(p, Math.min(1, (w - Math.hypot(x - ax - u * t, z - az - v * t)) * .8)); } if (c.v) { for (const [ax, az, bx, bz, w] of c.pave || []) { const u = bx - ax, v = bz - az, t = cl(((x - ax) * u + (z - az) * v) / (u * u + v * v || 1), 0, 1); p = Math.max(p, Math.min(1, (w - Math.hypot(x - ax - u * t, z - az - v * t)) * .8)); } continue; } p = Math.max(p, Math.min(1, ((c.d === 'N' ? 7.2 : 8.6) - Math.hypot(x - c.x, z - c.z)) * .8)); } if (yard && Math.abs(x - yard.x) < 40 && Math.abs(z - yard.z) < 40) { const [u, v] = inHouse(yard, x, z); if (v > 5) p = Math.max(p, Math.min(1, Math.max(2.3 - Math.abs(u) - Math.max(0, v - 24), 3.6 - Math.hypot(Math.abs(u) - 9.5, v - 15), Math.min(1.3 - Math.abs(v - 15), 9.5 - Math.abs(u))) * .8)); } return Math.max(0, p); };
  let yard = null;   // the court of the castle

  const POOLS = [...ponds, ...lakes], blocked = new Uint8Array(N * N), idx = (x, z) => (z + HALF) * N + x + HALF, inside = (x, z) => x >= -HALF && z >= -HALF && x < HALF && z < HALF;
  const isBlocked = (x, z) => !inside(x, z) || blocked[idx(x, z)] === 1;
  // water and slopes too steep to climb
  for (let z = -HALF; z < HALF; z++) { const k0 = (z + HALF) * W + HALF, o0 = (z + HALF) * N + HALF; for (let x = -HALF; x < HALF; x++) { const k = k0 + x, a = hv[k], b = hv[k + 1], c = hv[k + W], d = hv[k + W + 1]; if (a < -1.5 && d < -1.5 || (a + b + c + d) / 4 < .12 || Math.max(a, b, c, d) - Math.min(a, b, c, d) > 1.35 && RO[k + W + 1] > 20 || (RD[k] + RD[k + 1] + RD[k + W] + RD[k + W + 1]) / 4 < 1.5) blocked[o0 + x] = 1; } }
  for (const p of POOLS) for (let z = Math.floor(p.z - p.r * 1.3); z <= p.z + p.r * 1.3; z++) for (let x = Math.floor(p.x - p.r * 1.3); x <= p.x + p.r * 1.3; x++) if (Math.hypot(x - p.x, z - p.z) < edgeOf(p, x, z) - .1) blocked[idx(x, z)] = 1;
  for (const b of bridges) { const [ax, az] = b.a, [bx, bz] = b.b, n = Math.ceil(Math.hypot(bx - ax, bz - az) * 2); for (let i = 0; i <= n; i++) { const x = mix(ax, bx, i / n), z = mix(az, bz, i / n); for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) { const X = Math.round(x) + u, Z = Math.round(z) + v; if (Math.hypot(X - x, Z - z) > 1.25 || !inside(X, Z)) continue; blocked[idx(X, Z)] = 0; if (riverDist(X, Z) < 1.5 || hvAt(X, Z) < b.y - .3) deck.set(Z * 4096 + X, b.y); } } }

  const ents = [], used = [], decor = [], beds = [];
  const block = (x, z, s = 0) => { for (let b = -s; b <= s; b++) for (let a = -s; a <= s; a++) if (inside(x + a, z + b)) blocked[idx(x + a, z + b)] = 1; };
  const add = e => { e.i = ents.length; e.y = heightAt(e.x, e.z); ents.push(e); used.push([e.x, e.z, e.type === 'node' ? 0 : 2]); return e; };
  const station = (id, x, z, s, extra) => { x = Math.round(x); z = Math.round(z); block(x, z, s); return add({ type: 'station', st: id, x, z, reach: s + 1, h: 2.4, rad: 1.3 + s * .5, ry: Math.atan2(-x, -z), ...extra }); };
  const face = (c, x, z) => Math.atan2(c.x - x, c.z - z);
  // block every tile under a turned rectangle
  const blockRect = (x, z, ry, w, l) => { const s = Math.sin(ry), c = Math.cos(ry), R = Math.ceil(Math.hypot(w, l) / 2) + 1; for (let b = -R; b <= R; b++) for (let a = -R; a <= R; a++) { const X = Math.round(x) + a, Z = Math.round(z) + b, dx = X - x, dz = Z - z, u = dx * c - dz * s, v = dx * s + dz * c; if (Math.abs(u) < w / 2 + .3 && Math.abs(v) < l / 2 + .3 && inside(X, Z)) blocked[idx(X, Z)] = 1; } };

  // ---- houses you can walk into. First they stand as closed blocks; raiseHouses lets them grow backwards and sideways
  // where nothing is in the way, opens the door and puts the furniture in ----
  const room = new Map(), key = (x, z) => z * 4096 + x, trigOf = new WeakMap(), trig = h => { let t = trigOf.get(h); if (!t || t[0] !== h.ry) trigOf.set(h, t = [h.ry, Math.sin(h.ry), Math.cos(h.ry)]); return t; }, spotIn = (h, u, v) => { const [, s, q] = trig(h); return [h.x + q * u + s * v, h.z - s * u + q * v]; }, inHouse = (h, x, z) => { const dx = x - h.x, dz = z - h.z, [, s, q] = trig(h); return [dx * q - dz * s, dx * s + dz * q]; };
  const OUT = .36, IN = .65, tilesOf = (h, m) => { const l = [], R = Math.ceil(Math.hypot(h.w, h.l) / 2) + 2, [, s, q] = trig(h), hw = h.w / 2 + m, hl = h.l / 2 + m, rx = Math.round(h.x), rz = Math.round(h.z); for (let b = -R; b <= R; b++) for (let a = -R; a <= R; a++) { const X = rx + a, Z = rz + b, dx = X - h.x, dz = Z - h.z, u = dx * q - dz * s, v = dx * s + dz * q; if (Math.abs(u) < hw && Math.abs(v) < hl && inside(X, Z)) l.push([X, Z, u, v]); } return l; };
  function raiseHouses(c) {
    c.houses.forEach((h, i) => {
      const barn = h.kind === 'barn' || h.kind === 'stable', inn = h.kind === 0, y0 = heightAt(h.x, h.z), other = c.doors.filter((_, j) => j !== i), mine = new Set(tilesOf(h, OUT).map(t => key(t[0], t[1])));
      const fits = o => tilesOf(o, OUT + .25).every(([x, z]) => mine.has(key(x, z)) || !blocked[idx(x, z)] && !deck.has(key(x, z)) && Math.abs(heightAt(x, z) - y0) < .4 && roadDist(x, z) > 1.1 && other.every(d => Math.hypot(d[0] - x, d[1] - z) > 1.5)) && (c.props || []).every(p => { const [u, v] = inHouse(o, p.x, p.z); return Math.abs(u) > o.w / 2 + .5 || Math.abs(v) > o.l / 2 + .5; });
      const grow = (dw, dl) => { const o = { ...h, w: h.w + dw, l: h.l + dl, x: h.x - Math.sin(h.ry) * dl / 2, z: h.z - Math.cos(h.ry) * dl / 2 }; if (!fits(o)) return false; Object.assign(h, { w: +o.w.toFixed(1), l: +o.l.toFixed(1), x: o.x, z: o.z }); return true; };
      if (!barn) { const W = inn ? 9 : 5.8, D = inn ? 7 : h.shop ? 5.6 : 5.6; for (let n = 0, a = true, b = true; n < 8 && (a || b); n++) { b = b && h.l < D - .1 && grow(0, .6); a = a && h.w < W - .1 && grow(.6, 0); } }
      for (const [x, z] of tilesOf(h, OUT)) blocked[idx(x, z)] = 1;
      h.no = i; h.at = c.id; h.y = Math.max(...[-1, 0, 1].flatMap(a => [-1, 0, 1].map(b => heightAt(...spotIn(h, a * h.w / 2, b * h.l / 2))))); h.door = barn ? 2.2 : Rooms.DOOR; const floor = h.y + .11;
      const lay = (x, z) => { deck.set(key(x, z), floor); room.set(key(x, z), h); }; for (const [x, z, u, v] of tilesOf(h, OUT)) { if (Math.abs(u) < h.w / 2 - IN && Math.abs(v) < h.l / 2 - IN) blocked[idx(x, z)] = 0; if (Math.abs(u) < h.w / 2 && Math.abs(v) < h.l / 2) lay(x, z); }
      // the way through the door, tile by tile
      const way = []; let p = null; for (let v = h.l / 2 - 1.3; v <= h.l / 2 + 1.15; v += .05) { const [x, z] = spotIn(h, 0, v).map(Math.round); if (p && p[0] === x && p[1] === z) continue; if (p && p[0] !== x && p[1] !== z) way.push([x, p[1]]); way.push([x, z]); p = [x, z]; } for (const [x, z] of way) blocked[idx(x, z)] = 0;
      const free = tilesOf(h, -.3).filter(([x, z]) => !blocked[idx(x, z)]), all = free.length, seen = () => { const s = new Set([key(...way[0])]), q = [key(...way[0])]; while (q.length) { const k0 = q.pop(); for (const k of [k0 + 1, k0 - 1, k0 + 4096, k0 - 4096]) { const zz = Math.round(k / 4096), xx = k - zz * 4096; if (room.get(k) === h && !blocked[idx(xx, zz)] && !s.has(k)) { s.add(k); q.push(k); } } } return s; };
      const n = c.homes.includes(i) ? Math.ceil(NPCS.filter(p => p.at === c.id && !p.shop).length / c.homes.length) : 1, R = h.room = Rooms.furnish(h, n, i * 3 + c.id.charCodeAt(0) + (c.id.charCodeAt(1) || 0)); h.beds = R.beds; h.who = [];
      // furniture stands in the way, but never so that part of the room is cut off
      for (const f of R.L) { [f.x, f.z] = spotIn(h, f.u, f.v); f.ry = h.ry + f.t * Math.PI / 180; if (!f.size) continue; const s = Math.sin(f.ry), q = Math.cos(f.ry), l = tilesOf(h, 0).filter(([x, z]) => { const dx = x - f.x, dz = z - f.z; return !blocked[idx(x, z)] && Math.abs(dx * q - dz * s) < f.size[0] / 2 + .12 && Math.abs(dx * s + dz * q) < f.size[1] / 2 + .12; }), full = seen().size; if (!l.length) continue; for (const [x, z] of l) blocked[idx(x, z)] = 1; const left = seen().size; if (left < full - l.length - (h.shop || inn ? 3 : 0) || left < Math.min(4, all)) for (const [x, z] of l) blocked[idx(x, z)] = 0; }
      const ok = [...seen()].map(k => { const z = Math.round(k / 4096), x = k - z * 4096; return [x, z]; }), close = (u, v) => { const [x, z] = spotIn(h, u, v); return ok.reduce((b, t) => Math.hypot(t[0] - x, t[1] - z) < Math.hypot(b[0] - x, b[1] - z) ? t : b); }; h.in = close(0, 0); h.free = ok; h.front = R.front ? close(...R.front) : h.in;
      const e = ents.find(e => e.type === 'door' && e.at === c.id && e.no === i); e.front = h.shop ? h.front : h.in; if (R.till) { const [x, z] = spotIn(h, ...R.till); add({ type: 'till', d: c.d, at: c.id, no: i, shop: h.shop, x, z, front: h.front, reach: 1, h: 1.5, rad: .9, name: inn ? 'Bar' : undefined }).y = floor; h.keep = R.keep && spotIn(h, ...R.keep); }
      used.push([Math.round(h.x), Math.round(h.z), Math.hypot(h.w, h.l) / 2 + 1.2]); if (c.lamps) { const s = Math.sin(h.ry), q = Math.cos(h.ry), e = i % 2 ? 1 : -1; c.lamps.push([...spotIn(h, e * (h.w / 2 - .3), h.l / 2 + .9), h.ry]); }
    });
    // where a palisade runs into a house, the house is the wall
    if (c.lines) c.lines = c.lines.filter(w => !/stakes|ice/.test(w.k) || !c.houses.some(h => { for (let t = -w.l / 2; t <= w.l / 2; t += .4) { const [u, v] = inHouse(h, w.x + Math.cos(w.ry) * t, w.z - Math.sin(w.ry) * t); if (Math.abs(u) < h.w / 2 + .2 && Math.abs(v) < h.l / 2 + .2) return true; } return false; }));
  }
  // the castle: floor 0 stands in the world, the others are laid out at sea by raiseFloors. Its tiles lie straight, so a floor is a plain table
  function layFloor(h, f, wall) {
    const F = Castle.FLOORS[f], s = Math.round(Math.sin(h.ry)), q = Math.round(Math.cos(h.ry)), tile = (u, v) => [h.x + q * u + s * v, h.z - s * u + q * v], shut = (u, v, on) => { const [x, z] = tile(u, v); blocked[idx(x, z)] = on ? 1 : 0; };
    h.tile = tile; h.free = []; F.map.forEach((r, j) => [...r].forEach((m, i) => { const u = i - Castle.U, v = j - Castle.V, [x, z] = tile(u, v); shut(u, v, m === '#' || m === 'X'); room.set(key(x, z), h); if (wall) deck.set(key(x, z), h.y + .11); }));
    furnish(h, F.L); for (const e of [F.up, F.down]) if (e) for (let v = -6; v <= -3; v++) for (const u of [-.5, .5]) shut(e[0] + u, v, 1);
    for (let v = -Castle.V; v <= Castle.V; v++) for (let u = -Castle.U; u <= Castle.U; u++) { const [x, z] = tile(u, v); if (!blocked[idx(x, z)]) h.free.push([x, z]); }
  }
  const furnish = (h, L) => { for (const f of L) if (f.size) { const t = f.t % 180, [w, l] = t ? [f.size[1], f.size[0]] : f.size; for (let v = Math.floor(f.v - l / 2) - 1; v <= f.v + l / 2 + 1; v++) for (let u = Math.floor(f.u - w / 2) - 1; u <= f.u + w / 2 + 1; u++) if (Math.abs(u - f.u) < w / 2 + .15 && Math.abs(v - f.v) < l / 2 + .15) { const [x, z] = h.tile(u, v); blocked[idx(x, z)] = 1; } } };
  function raiseCastle(c) {
    const ry = Math.round(-c.a / (Math.PI / 2)) * Math.PI / 2, [x, z] = [Math.round(c.x - Math.round(Math.sin(ry)) * 6), Math.round(c.z - Math.round(Math.cos(ry)) * 6)]; c.a = -ry;
    const h = yard = c.keep = { kind: 'castle', castle: 1, at: c.id, no: 0, floor: 0, x, z, ry, w: Castle.W, l: Castle.L }; h.y = Math.max(...[-1, 0, 1].flatMap(a => [-1, 0, 1].map(b => heightAt(...spotIn(h, a * 10, b * 7))))); layFloor(h, 0, true);
    const t = h.tile; for (let v = -10; v <= 10; v++) for (let u = -13; u <= 13; u++) if ((Math.abs(u) > Castle.U || Math.abs(v) > Castle.V) && Math.abs(u) < 10.5 && Math.abs(v) < 7.5 || Math.hypot(Math.abs(u) - 11, Math.abs(v) - 8) < 2.4) blocked[idx(...t(u, v))] = 1;
    for (const u of [-1, 0, 1]) { const k = key(...t(u, 7)); blocked[idx(...t(u, 7))] = 0; deck.set(k, h.y + .11); room.set(k, h); } furnish(h, Castle.YARD);
    { const [x, z] = t(-7, -6); c.st.range = station('range', x, z, 0, { d: c.d, ry }); } c.floors = [{ k: 0, h }]; c.door = t(0, 9); c.spot = (n, i) => { const l = n === 'hall' ? [0, (i || 0) % 7 - 3, 4, 0, 0] : Castle.SPOTS[n]; if (!l) return null; const F = c.floors[Math.max(0, l[0])].h, [x, z] = F.tile(l[1], l[2]), [fx, fz] = F.tile(l[3], l[4]), o = l[5] || {}, r = { x, z, fx, fz }; if (o.bed) r.bed = [...F.tile(o.bed[0], o.bed[1]), ry + o.bed[2] * Math.PI / 180]; if (o.seat) r.seat = F.tile(...o.seat); if (o.front) r.front = F.tile(...o.front); return r; };
  }
  function raiseFloors(c) {
    const S = 24, h0 = c.keep; for (let f = 1; f < Castle.FLOORS.length; f++) {
      const [X0, Z0] = atSea('floor ' + f), k = zones.length, F = Castle.FLOORS[f], h = { ...h0, x: X0 + 12, z: Z0 + 12, y: -.11, floor: f }, Z = { id: c.id, k, name: F.name, look: 'castle', sky: 1, no: f, d: c.d, tint: '#d8c8a0', x: X0, z: Z0, s: S, floor: new Uint8Array(S * S), rooms: [], lights: [], house: h, door: c.door, start: h.tile ? [X0 + 12, Z0 + 12] : 0 }; zones.push(Z);
      for (let z = 0; z < S; z++) for (let x = 0; x < S; x++) { const o = idx(X0 + x, Z0 + z); UG[o] = k; REG[o] = NAMES.indexOf(c.d); blocked[o] = 1; } layFloor(h, f); for (const [x, z] of h.free) Z.floor[(z - Z0) * S + x - X0] = 1; c.floors.push({ k, h }); if (F.shut) { for (let v = 3; v <= 6; v++) for (let u = -2; u <= 2; u++) blocked[idx(...h.tile(u, v))] = 1; h.free = h.free.filter(([x, z]) => !blocked[idx(x, z)]); for (let i = 0; i < S * S; i++) if (blocked[idx(X0 + i % S, Z0 + Math.floor(i / S))]) Z.floor[i] = 0; }
      // the windows of the bank: part of the counter, so they have no model of their own
      for (const u of F.tills || []) { const [x, z] = h.tile(u, -3); station('bank', x, z, 0, { zone: k, d: c.d, desk: 1, ry: h.ry, front: h.tile(u, -2) }).y = 0; }
      if (F.box) { const [x, z] = h.tile(...F.box); blocked[idx(x, z)] = 1; add({ type: 'chest', zone: k, id: c.id, no: 0, x, z, reach: 1, h: 1, rad: .9, ry: h.ry }); }
    }
    { const h = c.floors[3].h; places['site:roof'] = { x: h.x, z: h.z, r: 11 }; }
    c.floors.forEach(({ k, h }, f) => { for (const [up, n] of [[Castle.FLOORS[f].up, 1], [Castle.FLOORS[f].down, -1]]) if (up) { const o = c.floors[f + n], u = up[0] > 0 ? 8 : -8, [x, z] = h.tile(u, -3), p = add({ type: 'portal', stair: n, zone: k, to: o.k, x, z, reach: 1, h: 1.6, rad: 1.3, name: Castle.FLOORS[f + n].name, site: c.id, go: o.h.tile(u, -2) }); if (n < 0) zones[k].out = [x, z]; p.y = k ? 0 : h.y + .11; } });
  }
  // the one door in the castle that stays shut, most of the time
  function openDen(on) { const c = siteOf.castle, { k, h } = c.floors[2], Z = zones[k]; for (let v = 2; v <= 6; v++) for (let u = v === 2 ? 0 : -2; u <= (v === 2 ? 0 : 2); u++) { const [x, z] = h.tile(u, v); blocked[idx(x, z)] = on ? 0 : 1; } if (on) furnish(h, Castle.FLOORS[2].shut.L); for (let v = 2; v <= 6; v++) for (let u = -2; u <= 2; u++) { const [x, z] = h.tile(u, v); Z.floor[(z - Z.z) * Z.s + x - Z.x] = blocked[idx(x, z)] ? 0 : 1; } }
  // ---- towns ----
  const landmarks = [], outposts = {}, places = {}, npcs = [];
  station('heart', 0, 0, 1, { d: 'N', h: 6, rad: 2.4 });
  // a house with its door; shops and homes know their door by its number
  const build = (c, deg, r, i, w, l, kind, shop) => { const [x, z] = loc(c, deg, r), ry = face(c, x, z), s = Math.sin(ry), q = Math.cos(ry); blockRect(x, z, ry, w, l); add({ type: 'door', d: c.d, at: c.id, no: i, shop, x: x + s * l / 2, z: z + q * l / 2, reach: 1.6, h: 2.2, rad: .8, ry }); c.houses.push({ x, z, ry, w, l, kind, shop }); c.doors.push([x + s * (l / 2 + 1.1), z + q * (l / 2 + 1.1)]); used.push([Math.round(x), Math.round(z), 4]); if (i && !shop) c.homes.push(i); };
  // what lies around the heart of a great city: walls with towers, four gates, streets lined with houses. It is drawn in parts of about 40 tiles
  function quarters(c) {
    const P = c.great, tn = P.turn || 0, A0 = c.a + tn * Math.PI / 180, pt = (u, v) => loc(c, Math.atan2(u, v) * 180 / Math.PI + tn, Math.hypot(u, v)), dir = (u, v) => Math.atan2(u * Math.cos(A0) + v * Math.sin(A0), u * Math.sin(A0) - v * Math.cos(A0)), look = deg => dir(Math.sin(deg * Math.PI / 180), Math.cos(deg * Math.PI / 180)), parts = {}, dist = (u, v, [a, b, d, e]) => { const x = d - a, z = e - b, t = cl(((u - a) * x + (v - b) * z) / (x * x + z * z || 1), 0, 1); return Math.hypot(u - a - x * t, v - b - z * t); };
    const part = (u, v) => { const k = Math.floor((u + 20) / 40) + ',' + Math.floor((v + 20) / 40); if (!parts[k]) { const [x, z] = pt(Math.floor((u + 20) / 40) * 40, Math.floor((v + 20) / 40) * 40); parts[k] = { c, id: c.id + k, x, z, houses: [], walls: [], towers: [], gates: [], props: [], lamps: [], halls: [] }; } return parts[k]; };
    c.pave = [...P.streets.map(([a, b, d, e, w]) => [...pt(a, b), ...pt(d, e), w]), ...(P.pave || []).map(([u, v, w]) => [...pt(u, v), ...pt(u, v), w])]; c.props = []; const ring = P.wall.map((p, i) => [p, P.wall[(i + 1) % P.wall.length]]), GATE = 4.6;
    // the wall: pieces of about five tiles between the towers; a gate where a main street goes through
    for (const [no, [[au, av], [bu, bv]]] of ring.entries()) {
      const none = P.bare || (P.skip || []).includes(no), corner = !none || !P.bare && !(P.skip || []).includes((no + ring.length - 1) % ring.length);
      const l = Math.hypot(bu - au, bv - av), du = (bu - au) / l, dv = (bv - av) / l, cuts = [[0, 0]], ry = dir(av > 0 || bv > 0 || 1 ? -dv : 0, du), out = ((au + bu) / 2 * -dv + (av + bv) / 2 * du) > 0 ? 1 : -1, face = dir(-dv * out, du * out);
      const at = t => [au + du * t, av + dv * t]; for (const [a, b] of [[au * bu < 0 || !au || !bu, 0], [av * bv < 0 || !av || !bv, 1]]) if (a) { const t = b ? -av / dv : -au / du, [u, v] = at(t); if (Math.abs(b ? v : u) < .01 && t > 6 && t < l - 6) { cuts.push([t - GATE, t + GATE]); const [x, z] = pt(u, v); part(u * .96, v * .96).gates.push({ x, z, ry: face, l: GATE * 2 }); for (const s of [-1, 1]) { const [X, Z] = pt(u + du * s * GATE, v + dv * s * GATE); for (let q = -3; q <= 3; q++) for (let p = -3; p <= 3; p++) if (Math.hypot(p, q) < 2.7) block(Math.round(X) + p, Math.round(Z) + q); } } }
      cuts.sort((a, b) => a[0] - b[0]); cuts.push([l, l]); if (corner) { const [x, z] = pt(au, av); part(au * .93, av * .93).towers.push({ x, z, ry: face, big: 1 }); for (let q = -3; q <= 3; q++) for (let p = -3; p <= 3; p++) if (Math.hypot(p, q) < 3.1) block(Math.round(x) + p, Math.round(z) + q); }
      // where a canal goes through, the wall stops at a tower on either side
      if (!none) for (const [a, b, d, e, half] of P.water || []) { const D = (d - a) * dv - (e - b) * du, t = D ? ((d - a) * (b - av) - (e - b) * (a - au)) / D : -1, s = D ? (du * (b - av) - dv * (a - au)) / D : -1; if (t < 4 || t > l - 4 || s < 0 || s > 1) continue; const g = half / Math.abs(Math.sin(Math.atan2(dv, du) - Math.atan2(e - b, d - a))) + 1.4; cuts.splice(cuts.length - 1, 0, [t - g, t + g]); cuts.sort((a, b) => a[0] - b[0]); for (const q of [t - g, t + g]) { const [u, v] = at(q), [x, z] = pt(u, v); part(u * .93, v * .93).towers.push({ x, z, ry: face, big: 1, lamp: 1 }); for (let q = -3; q <= 3; q++) for (let p = -3; p <= 3; p++) if (Math.hypot(p, q) < 3.1) block(Math.round(x) + p, Math.round(z) + q); } }
      if (!none) for (let i = 1; i < cuts.length; i++) { const a = cuts[i - 1][1], b = cuts[i][0], n = Math.max(1, Math.round((b - a) / 5)), m = (b - a) / n; for (let k = 0; k < n; k++) { const t = a + (k + .5) * m, [u, v] = at(t), [x, z] = pt(u, v); part(u * .93, v * .93).walls.push({ x, z, ry: face, l: m }); if (k && k % 4 === 0 && n - k > 2) { const [u, v] = at(a + k * m), [x, z] = pt(u, v); part(u * .93, v * .93).towers.push({ x, z, ry: face }); for (let q = -3; q <= 3; q++) for (let p = -3; p <= 3; p++) if (Math.hypot(p, q) < 2.3) block(Math.round(x) + p, Math.round(z) + q); } } for (let t = a; t <= b; t += .4) for (const q of [-1.1, -.5, 0, .5, 1.1]) { const [u, v] = at(t), [x, z] = pt(u - dv * q, v + du * q); blocked[idx(Math.round(x), Math.round(z))] = 1; } }
    }
    for (const [k, u, v, deg, w, l] of [P.hall, ...(P.halls || [])]) if (k) { const [x, z] = pt(u, v), ry = look(deg); blockRect(x, z, ry, w, l); part(u, v).halls.push({ k, x, z, ry, w, l }); used.push([Math.round(x), Math.round(z), Math.max(w, l) / 2 + 1]); }
    for (const [k, u, v, deg = 0, size = 1, no] of P.p || []) { const [x, z] = pt(u, v), ry = look(deg), B = no !== 'sea' && SOLID[k]; if (B) blockRect(x, z, ry, B[0] * size, B[1] * size); part(u, v).props.push({ k, x, z, ry, s: size, no }); }
    // houses along the streets, wherever there is room
    const inside_ = (u, v, m) => Math.hypot(u, v) < wallR(c, Math.atan2(u, v) * 180 / Math.PI + tn) - m; let i = c.houses.length;
    for (const [n, [a, b, d, e, hw, both = 1]] of P.streets.entries()) if (both) { const l = Math.hypot(d - a, e - b), du = (d - a) / l, dv = (e - b) / l; for (const s of [-1, 1]) for (let t = 1.5; t < l - 2;) {
      const k = Math.floor(hash(i * 7 + n, s * 5 + 40) * 3), w = [4.6, 5.4, 5][k], h = 4, q = hw + .9 + h / 2, u = a + du * (t + w / 2) - dv * s * q, v = b + dv * (t + w / 2) + du * s * q, fits = () => { if (Math.hypot(u, v) < 28 + h / 2) return false; for (let y = -h / 2 - 1.4; y <= h / 2 + .01; y += .9) for (let x = -w / 2 - .5; x <= w / 2 + .5; x += .9) { const U = u + du * x - dv * s * y * -1 * -1, V = v + dv * x + du * s * y, [X, Z] = pt(U, V); if (blocked[idx(Math.round(X), Math.round(Z))] || !inside_(U, V, 3.4) || Math.hypot(U, V) < 26 || (P.free || []).some(f => Math.hypot(f[0] - U, f[1] - V) < f[2]) || P.streets.some((o, m) => m !== n && dist(U, V, o) < o[4] + .5)) return false; } return true; };
      if (!fits()) { t += .8; continue; } const [x, z] = pt(u, v), ry = dir(dv * s, -du * s), S = Math.sin(ry), C = Math.cos(ry); blockRect(x, z, ry, w, h); add({ type: 'door', d: c.d, at: c.id, no: i, x: x + S * h / 2, z: z + C * h / 2, reach: 1.6, h: 2.2, rad: .8, ry }); const H = { x, z, ry, w, l: h, kind: k + 1, part: 1 }; c.houses.push(H); c.doors.push([x + S * (h / 2 + 1.1), z + C * (h / 2 + 1.1)]); used.push([Math.round(x), Math.round(z), 4]); c.homes.push(i); part(u, v).houses.push(H); i++; t += w + 1.7; }
      for (let t = 6; t < l; t += 11) { const s = t / 11 & 1 ? 1 : -1, u = a + du * t - dv * s * (hw - .1), v = b + dv * t + du * s * (hw - .1), [x, z] = pt(u, v); if (Math.hypot(u, v) > 27 && inside_(u, v, 4) && P.streets.every((o, m) => m === n || dist(u, v, o) > o[4])) part(u, v).lamps.push([x, z, dir(-dv * s, du * s)]); } }
    // stone quays along docks and canals, as far as the land is higher than the beach
    { const D = P.water || [], off = (u, v, [a, b, d, e, half]) => dist(u, v, [a, b, d, e]) - half; D.forEach((q, n) => { const [a, b, d, e, half] = q, l = Math.hypot(d - a, e - b), du = (d - a) / l, dv = (e - b) / l, h = half + .5, edge = []; for (const s of [-1, 1]) for (let t = .6; t < l; t += 1.2) edge.push([a + du * t - dv * s * h, b + dv * t + du * s * h, -dv * s, du * s]); for (const [U, V, s] of [[a, b, -1], [d, e, 1]]) for (let i = 0; i <= Math.round(h * 2.6); i++) { const w = -Math.PI / 2 + i / Math.round(h * 2.6) * Math.PI, x = du * Math.cos(w) * s - dv * Math.sin(w), z = dv * Math.cos(w) * s + du * Math.sin(w); edge.push([U + x * h, V + z * h, x, z]); }
      for (const [u, v, x, z] of edge) { if (D.some((o, m) => m !== n && off(u, v, o) < .3)) continue; const [X, Z] = pt(u, v), [ox, oz] = pt(u + x * 1.6, v + z * 1.6), y = heightAt(ox, oz); if (y < .9) continue; const w = part(u, v); (w.quays = w.quays || []).push({ x: X, z: Z, ry: dir(x, z), y }); block(Math.round(X), Math.round(Z)); } }); }
    for (const [u, v] of P.fish || []) c.fish = [...(c.fish || []), pt(u, v).map(Math.round)];
    c.parts = Object.values(parts);
  }
  for (const c of cities) {
    const hub = c.d === 'N', S = hub ? [['way', 45], ['forge', 90], ['range', 135], ['lab', 225], ['bank', 270], ['shop', 315]] : [['bank', 40], ['forge', 88], ['shop', 138], ['lab', -138], ['range', -92], ['way', -42]]; c.st = {}; c.houses = []; c.walls = []; c.doors = []; c.homes = [];
    for (const [id, deg] of S) { const [x, z] = loc(c, deg, hub ? 10 : 12.5); c.st[id] = station(id, x, z, id === 'way' ? 0 : 1, { d: c.d, big: 1, ry: face(c, x, z) }); }
    if (!hub) { block(c.x, c.z, 1); add({ type: 'monument', d: c.d, x: c.x, z: c.z, reach: 2, h: 3.4, rad: 1.5, name: 'Shard of ' + TIERS[TIER_OF[c.d]].name }); }
    // houses in the outer ring; the first is the inn
    (hub ? [180, 45, 90, 135, 0, 225, 270, 315] : [-65, 25, 64, 112, 153, -153, -112, -25]).forEach((deg, i) => { const shop = { 1: 'weapon', 4: 'armour', 7: 'fish' }[i]; const core = c.great && c.great.core; build(c, core ? core[i][0] : deg, core ? core[i][1] : hub ? 20.5 : 21.5, i, i ? 4.6 : 6.6, i ? 3.8 : 4.4, i ? shop || 1 + (i + TIER_OF[c.d]) % 3 : 0, shop); });
    if (c.great) quarters(c); else if (!hub) { const n = 40; for (let i = 0; i < n; i++) { const deg = (i + .5) * 360 / n, g = Math.min(...[0, 90, 180, 270].map(q => Math.abs((deg - q + 540) % 360 - 180))); if (g < 6) continue; const [ax, az] = loc(c, i * 360 / n, wallR(c, i * 360 / n)), [bx, bz] = loc(c, (i + 1) * 360 / n, wallR(c, (i + 1) * 360 / n)); c.walls.push({ x: (ax + bx) / 2, z: (az + bz) / 2, ry: Math.atan2(bz - az, bx - ax), l: Math.hypot(bx - ax, bz - az), tower: g < 16 }); for (let k = 0; k <= 12; k++) { const X = Math.round(mix(ax, bx, k / 12)), Z = Math.round(mix(az, bz, k / 12)); if (inside(X, Z)) blocked[idx(X, Z)] = 1; } } }
    { const [x, z] = loc(c, hub ? 22 : 172, hub ? 7.8 : 9.6).map(Math.round); block(x, z); c.board = add({ type: 'board', d: c.d, x, z, reach: 1, h: 2, rad: 1, ry: face(c, x, z) }); }
    { const [x, z] = loc(c, hub ? -22 : -168, hub ? 8.4 : 9.6).map(Math.round); block(x, z); c.well = { x, z, ry: face(c, x, z) }; used.push([x, z, 1]); }
    { const [x, z] = loc(c, hub ? 158 : 13, hub ? 9 : 14).map(Math.round); block(x, z); c.sign = add({ type: 'sign', d: c.d, x, z, reach: 1, h: 2.4, rad: .9, ry: face(c, x, z) }); }
    raiseHouses(c); places['city:' + c.d] = { x: c.x, z: c.z, r: 14 };
  }
  // small towns and villages: every one has a plan of its own, see plans.js. TOWN_KIT in places.js says who has what
  const piers = [];
  for (const c of villages) {
    const K = TOWN_KIT[c.id], P = PLAN[c.id], H = P.h || K.houses.map(([deg, kind, q = 9]) => [Math.sin(deg * Math.PI / 180) * q, Math.cos(deg * Math.PI / 180) * q, deg + 180, kind]), pt = (u, v) => loc(c, Math.atan2(u, v) * 180 / Math.PI, Math.hypot(u, v)), look = deg => Math.PI - c.a - deg * Math.PI / 180;
    c.kit = K; c.style = K.style || c.d; c.st = {}; c.houses = []; c.walls = []; c.doors = []; c.homes = []; c.props = []; c.lines = []; c.lamps = []; if (c.m) c.pave = (P.pave || []).map(([a, b, d, e, w]) => [...pt(a, b), ...pt(d, e), w]);
    H.forEach(([u, v, deg, kind, w = kind === 0 ? 6.6 : 4.6, l = kind === 0 ? 4.4 : 3.8], i) => {
      const shop = typeof kind === 'string' && SHOPS[kind] ? kind : undefined, [x, z] = pt(u, v), ry = look(deg), s = Math.sin(ry), q = Math.cos(ry); blockRect(x, z, ry, w, l); add({ type: 'door', d: c.d, at: c.id, no: i, shop, x: x + s * l / 2, z: z + q * l / 2, reach: 1.6, h: 2.2, rad: .8, ry });
      c.houses.push({ x, z, ry, w, l, kind, shop }); c.doors.push([x + s * (l / 2 + 1.1), z + q * (l / 2 + 1.1)]); used.push([Math.round(x), Math.round(z), 4]); if (i && !shop && (!P.h || kind !== 'barn')) c.homes.push(i);
    });
    const ST = P.st || Object.fromEntries(K.st.map(([id, deg, q]) => [id, [Math.sin(deg * Math.PI / 180) * q, Math.cos(deg * Math.PI / 180) * q, deg + 180]]));
    for (const id in ST) { const [u, v, deg] = ST[id], [x, z] = pt(u, v); c.st[id] = station(id, x, z, c.m ? 1 : 0, { d: c.d, big: c.m ? 1 : 0, ry: look(deg), at: c.id }); }
    if (P.board) { const [x, z] = pt(...P.board).map(Math.round); block(x, z); c.board = add({ type: 'board', d: c.id, x, z, reach: 1, h: 2, rad: 1, ry: face(c, x, z) }); }
    { const [x, z] = pt(...(P.well || [0, 0])).map(Math.round); block(x, z, K.pool ? 2 : 0); c.well = { x, z, ry: c.a }; used.push([x, z, 1]); }
    { const [u, v, q] = P.sq || [0, 0, 3], [x, z] = pt(u, v); c.sq = [x, z, q]; }
    for (const [k, u, v, deg = 0, size = 1, no] of P.p || []) {
      const [x, z] = pt(u, v), ry = look(deg); c.props.push({ k, x, z, ry, s: size, no }); if (no === 'sea') continue; const B = SOLID[k]; if (B) blockRect(x, z, ry, B[0] * size, B[1] * size);
      const lay = (U, V, on, y) => { const [X, Z] = [Math.round(x + Math.cos(ry) * U + Math.sin(ry) * V), Math.round(z - Math.sin(ry) * U + Math.cos(ry) * V)]; blocked[idx(X, Z)] = on; if (y !== undefined) deck.set(Z * 4096 + X, y); };
      if (k === 'mere') { for (let b = -7; b <= 7; b++) for (let a = -7; a <= 7; a++) if (Math.hypot(a, b) < size) block(Math.round(x) + a, Math.round(z) + b); } if (k === 'brook') for (let q = -14; q <= 14; q += .5) for (const e of [-.6, .6]) lay(q, e, 1);
      if (k === 'boards') for (let q = -6; q <= 6; q += .5) for (const e of [-.5, .5]) lay(e, q, 0, c.y + .3); if (k === 'footbridge') for (let q = -2; q <= 2; q += .5) for (const e of [-.9, 0, .9]) lay(e, q, 0, c.y + .3);
      if (k === 'rink') for (let b = -6; b <= 6; b++) for (let a = -6; a <= 6; a++) if (Math.hypot(a, b) < 6.2) deck.set((Math.round(z) + b) * 4096 + Math.round(x) + a, c.y + .09);
      if (/toll|ribs|gatehouse/.test(k)) for (const e of [-2.4, 2.4]) lay(e, 0, 1);
    }
    for (const [k, ...L] of P.lines || []) for (let i = 1; i < L.length; i++) { const [ax, az] = pt(...L[i - 1]), [bx, bz] = pt(...L[i]), n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 2)), ry = Math.atan2(-(bz - az), bx - ax); if (k === 'pipe') { c.lines.push({ k, x: (ax + bx) / 2, z: (az + bz) / 2, ry, l: Math.hypot(bx - ax, bz - az) }); continue; } for (let q = 0; q < n; q++) { const t = (q + .5) / n; c.lines.push({ k, x: mix(ax, bx, t), z: mix(az, bz, t), ry, l: Math.hypot(bx - ax, bz - az) / n }); } for (let q = 0; q <= n * 4; q++) block(Math.round(mix(ax, bx, q / n / 4)), Math.round(mix(az, bz, q / n / 4))); }
    // a pier runs from the last firm ground to well over the water, and you can walk on it
    if (P.pier) { const [deg, over] = P.pier, at = q => loc(c, deg, q); let q = c.r - 3; while (heightAt(...at(q + 1)) > .5 && q < 60) q++; const r0 = Math.max(c.r - 3, q - 3), r1 = q + over, y0 = Math.max(.7, heightAt(...at(r0)) + .08), wet = q, pr = { c: c.id, ry: look(deg), l: [] }; const y = k => mix(y0, .75, cl((k - r0) / 5, 0, 1)); for (let k = r0; k <= r1; k += .5) for (const e of [-1, -.5, 0, .5, 1]) { const [x, z] = at(k), X = Math.round(x + Math.cos(pr.ry) * e), Z = Math.round(z - Math.sin(pr.ry) * e), h = Math.max(y(k), hvAt(X, Z) + .04); if (h - hvAt(X, Z) < .05 && k < wet - 1) { blocked[idx(X, Z)] = 0; continue; } blocked[idx(X, Z)] = 0; deck.set(Z * 4096 + X, h); used.push([X, Z, 1]); }
      for (let k = r0; k <= r1; k += 1) { const [x, z] = at(k); pr.l.push([x, Math.max(y(k), hvAt(x, z) + .04), z]); } piers.push(pr); c.pier = pr; }
    raiseHouses(c); places['city:' + c.id] = { x: c.x, z: c.z, r: c.m ? 13 : 10 };
  }
  // a place along the road: what is solid, where you can work and what stands around. Its creatures and plants follow later, in peopled()
  const localOf = (c, x, z) => spotIn({ x: c.x, z: c.z, ry: -c.a }, x, z);
  function wayside(c) {
    const K = WAY[c.id]; c.way = K; c.props = []; c.lamps = []; used.push([Math.round(c.x), Math.round(c.z), 1]);
    for (const [a, b, r] of K.solid || []) { const [x, z] = localOf(c, a, b), R = Math.ceil(r); for (let q = -R; q <= R; q++) for (let p = -R; p <= R; p++) if (Math.hypot(Math.round(x) + p - x, Math.round(z) + q - z) <= r) block(Math.round(x) + p, Math.round(z) + q); used.push([Math.round(x), Math.round(z), Math.ceil(r)]); }
    for (const [id, a, b] of K.st || []) { const [x, z] = localOf(c, a, b); c.st[id] = station(id, x, z, 0, { d: c.d, ry: Math.atan2(c.x - x, c.z - z), at: c.id }); }
    for (const [k, a, b, deg = 0, size = 1, no] of K.p) { const [x, z] = localOf(c, a, b), ry = -c.a + deg * Math.PI / 180, B = SOLID[k]; c.props.push({ k, x, z, ry, s: size, no }); if (B) blockRect(x, z, ry, B[0] * size, B[1] * size); used.push([Math.round(x), Math.round(z), B ? Math.ceil(Math.max(...B) / 2 * size) : 0]); }
  }
  // the other places: towers, camps, caves and crypts. What they look like is in site.js
  for (const c of marks) {
    c.st = {}; c.houses = []; c.walls = []; c.doors = []; c.homes = []; c.well = { x: c.x, z: c.z }; c.d = SITE_LAND[c.id] || c.d; c.solid = []; places['site:' + c.id] = { x: Math.round(c.x), z: Math.round(c.z), r: c.r + 1 };
    const solid = (deg, q, r) => { const [x, z] = loc(c, deg, q); for (let b = -Math.ceil(r); b <= r; b++) for (let a = -Math.ceil(r); a <= r; a++) if (Math.hypot(a, b) <= r) block(Math.round(x) + a, Math.round(z) + b); };
    if (c.kind === 'wiz') { solid(0, 1, 3.4); const [x, z] = loc(c, 180, 2.8); c.gate = [x, z]; for (const [id, deg] of [['lab', c.id === 'lantern' ? -118 : 118]]) { const [x, z] = loc(c, deg, 6.4); c.st[id] = station(id, x, z, 0, { d: c.d, ry: face(c, x, z) }); } }
    if (c.kind === 'camp') { for (const deg of [-58, 0, 58]) solid(deg, 5.6, 1.7); const [x, z] = loc(c, 180, .5); c.st.range = station('range', x, z, 0, { d: c.d, ry: c.a }); }
    if (c.kind === 'cave') { solid(0, 3, 2.6); solid(-52, 3.6, 1.6); solid(52, 3.6, 1.6); }
    if (c.kind === 'crypt') { solid(0, 3, 2.6); solid(40, 3.8, .9); solid(-40, 3.8, .9); }
    if (c.kind === 'ruin') { solid(0, 2, 3); }
    if (c.kind === 'pyramid') { for (let b = -9; b <= 9; b++) for (let a = -9; a <= 9; a++) { const [x, z] = [c.x + Math.sin(c.a) * (b + 2.5) + Math.cos(c.a) * a, c.z - Math.cos(c.a) * (b + 2.5) + Math.sin(c.a) * a]; block(Math.round(x), Math.round(z)); } }
    if (c.kind === 'nest') { solid(0, 2.6, c.id === 'prism' ? 1 : 2.6); for (const deg of c.id === 'prism' ? [-38, 38, -76, 76, -114, 114] : [-48, 48]) solid(deg, c.id === 'prism' ? 6 : 4, c.id === 'prism' ? .6 : 1.8); }
    if (c.kind === 'castle') raiseCastle(c);
    if (WAY[c.id]) { wayside(c); continue; }
    used.push([Math.round(c.x), Math.round(c.z), c.r]);
  }
  // where people go: every place becomes a free tile, spread out a little per person
  function spotFor(c, place, i, door = 1, post) {
    if (c.spot) return c.spot(place === 'home' ? 'hall' : place, i) || c.spot('hall', i);
    if (SPOTS[place]) { const [x, z, fx, fz] = SPOTS[place], [a, b] = nearestFree(x, z); return { x: a, z: b, fx, fz }; }
    if (place === 'post' || !c.v && !c.corner) { const [deg, q] = post || [180 + i * 40, 5], [x, z] = loc(c, deg, q), [a, b] = nearestFree(x, z), f = post && post[2] === 'out' ? -1 : 1; return { x: a, z: b, fx: a + (c.x - a) * f, fz: b + (c.z - b) * f }; }
    if (place === 'home' && !c.doors[door]) place = 'inn'; if (place === 'monument' && c.v) place = 'square'; if (/forge|range|lab|bank|shop/.test(place) && !c.st[place]) place = place === 'shop' || place === 'bank' ? 'square' : Object.keys(c.st).find(k => /forge|range|lab/.test(k)) || 'well';
    const st = c.st[place], tn = c.great && c.great.turn || 0, P = [180, 0, 90, 170, -12].map((a, i) => [a + tn, c.corner ? wallR(c, a + tn) + (i < 3 ? -5 : 9) : 60]); if (c.v) P.splice(0, 5, ...[[180, 0], [180, 2], [180, 1], [150, 4], [-30, 4]].map(([a, q]) => [a, c.r + q])); let p;
    if (st) { const q = (c.v ? st.ry : Math.atan2(c.x - st.x, c.z - st.z)) + (i % 3 - 1) * .7; p = [st.x + Math.sin(q) * 2.3, st.z + Math.cos(q) * 2.3, st.x, st.z]; } else if (place === 'home') { const h = c.houses[door], b = h.who.includes(i) ? h.who.indexOf(i) : h.who.push(i) - 1, B = h.beds[b]; if (h.shop) return { x: h.in[0], z: h.in[1], fx: h.x, fz: h.z }; if (B) { const [x, z] = spotIn(h, ...B), [a, q] = h.free.reduce((m, t) => Math.hypot(t[0] - x, t[1] - z) < Math.hypot(m[0] - x, m[1] - z) ? t : m); return { x: a, z: q, fx: x, fz: z, bed: [...spotIn(h, B[0], B[1] + .86), h.ry] }; } const t = h.free[b * 3 % h.free.length]; return { x: t[0], z: t[1], fx: h.x, fz: h.z }; }
    else if (place === 'counter') { const h = c.houses[door]; return { x: h.front[0], z: h.front[1], fx: h.front[0], fz: h.front[1], at: h.keep, ry: h.ry }; }
    else if (place === 'inn') { const h = c.houses[0], S = h.room.seats; if (i < S.length) { const [x, z] = spotIn(h, S[i][0], S[i][1]), [fx, fz] = spotIn(h, S[i][2], S[i][3]), t = h.free.reduce((m, t) => Math.hypot(t[0] - x, t[1] - z) < Math.hypot(m[0] - x, m[1] - z) ? t : m); return { x: t[0], z: t[1], fx, fz, seat: [x, z] }; } const d = c.doors[0], k = (i % 5 - 2) * 1.25, s = Math.sin(h.ry), q = Math.cos(h.ry); p = [d[0] + q * k + s * .9, d[1] - s * k + q * .9, c.x, c.z]; } else if (place === 'square') { const R = Math.floor(i / 5), w = i * 1.257 + R * .628, [x, z] = c.sq ? [c.sq[0] + Math.sin(w + .6) * (c.sq[2] + R * 1.7), c.sq[1] + Math.cos(w + .6) * (c.sq[2] + R * 1.7)] : loc(c, i * 72 + R * 36 + 36, 5.2 + R * 1.7); p = c.sq ? [x, z, c.sq[0], c.sq[1]] : [x, z, c.x, c.z]; } else if (place === 'monument') { const [x, z] = loc(c, i * 50 + 200, 3.4); p = [x, z, c.x, c.z]; }
    else if (place === 'well') { const q = i * 1.3; const w = c.kit && c.kit.pool ? 3.6 : 1.6; p = [c.well.x + Math.sin(q) * w, c.well.z + Math.cos(q) * w, c.well.x, c.well.z]; } else if (place === 'pond') { const o = ponds.reduce((a, b) => Math.hypot(a.x - c.x, a.z - c.z) <= Math.hypot(b.x - c.x, b.z - c.z) ? a : b), q = Math.atan2(c.x - o.x, c.z - o.z) + i * .3; p = [o.x + Math.sin(q) * (o.r * 1.15 + .8), o.z + Math.cos(q) * (o.r * 1.15 + .8), o.x, o.z]; }
    else { const [deg, r] = P[['gateA', 'gateB', 'gateC', 'field', 'wood'].indexOf(place)], [x, z] = loc(c, deg + (/gate/.test(place) ? 4 : i % 3 * 3), r); p = [x, z, c.x + (x - c.x) * 2, c.z + (z - c.z) * 2]; }
    const [x, z] = nearestFree(p[0], p[1]); return { x, z, fx: p[2], fz: p[3] };
  }
  // ---- outposts, landmarks, lairs ----
  outposts.N = [0, 5];
  for (const d of RING) {
    const c = cityOf[d], e = ends[d], f = e.front, [x, z] = loc(c, -42, 10); outposts[d] = [Math.round(x), Math.round(z)];
    { const [x, z] = nearestFree(f.x - e.fz * 5, f.z + e.fx * 5); station('bank', x, z, 0, { d, ry: face(f, x, z) }); }
    // where a village came to stand at the end of the road, the great tree and the volcano keep some distance
    const m = null, [X, Z, u, v] = [e.x, e.z, f.x, f.z]; landmarks.push({ d, x: X, z: Z, a: Math.atan2(m ? X - u : -e.fx, m ? v - Z : e.fz) }); block(Math.round(X), Math.round(Z), 4); used.push([X, Z, 8]); places['land:' + d] = { x: Math.round(u), z: Math.round(v), r: 6 };
  }
  lairs.forEach(l => { used.push([l.x, l.z, l.r + 2]); if (!places['lair:' + l.d]) places['lair:' + l.d] = { x: l.x, z: l.z, r: l.r + 4 }; });
  // nobody can end up on a ledge without a way down: whatever cannot be reached from the hub is closed
  { const seen = new Uint8Array(N * N), q = new Int32Array(N * N); let qn = 0; const s0 = idx(0, 5); seen[s0] = 1; q[qn++] = s0; while (qn) { const k = q[--qn], x = k % N; if (x + 1 < N && !blocked[k + 1] && !seen[k + 1]) { seen[k + 1] = 1; q[qn++] = k + 1; } if (x > 0 && !blocked[k - 1] && !seen[k - 1]) { seen[k - 1] = 1; q[qn++] = k - 1; } if (k + N < N * N && !blocked[k + N] && !seen[k + N]) { seen[k + N] = 1; q[qn++] = k + N; } if (k >= N && !blocked[k - N] && !seen[k - N]) { seen[k - N] = 1; q[qn++] = k - N; } } for (let k = 0; k < N * N; k++) if (!seen[k]) blocked[k] = 1; }

  const townMemo = new Map(), inTown = (x, z) => { const k = (x + HALF) * N + z + HALF; let v = townMemo.get(k); if (v === undefined) { v = towns.some(c => Math.abs(x - c.x) < c.r + 2 && Math.hypot(x - c.x, z - c.z) < c.r + 2) || marks.some(c => Math.abs(x - c.x) < c.r + 1 && Math.hypot(x - c.x, z - c.z) < c.r + 1); townMemo.set(k, v); } return v; };
  const open = (x, z) => { for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (isBlocked(x + a, z + b)) return false; return true; };       // nothing may close off a corner
  const free = (x, z, gap) => open(x, z) && !inTown(x, z) && !busy(x, z, gap);
  // who already stands near a spot: looked up in squares of 16 tiles
  const near16 = new Map(); let sorted = 0; const busy = (x, z, gap) => { for (; sorted < used.length; sorted++) { const u = used[sorted], k = (Math.floor(u[0] / 16) + 128) * 256 + Math.floor(u[1] / 16) + 128; near16.has(k) ? near16.get(k).push(u) : near16.set(k, [u]); } const a = Math.floor(x / 16) + 128, b = Math.floor(z / 16) + 128; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) for (const u of near16.get((a + i) * 256 + b + j) || []) if (Math.max(Math.abs(u[0] - x), Math.abs(u[1] - z)) < Math.max(gap, u[2] + 1)) return true; return false; };
  // the free tiles of every land, for finding places to put things. The hub land is large; what a beginner needs stays in a ring around the town.
  // `by`: only the strip along the roads, so that a traveller meets something on the way
  const KIND = [...NAMES, 'D', 'near'], lot = {}, strip = {};
  { const kindOf = (x, z) => { const k = REG[idx(x, z)]; return NAMES[k] === 'N' && x > 200 && sandAt(x, z) > -.06 ? NAMES.length : k; }, count = new Uint32Array(NAMES.length + 1), roadside = new Uint32Array(NAMES.length + 1), key = new Uint8Array(N * N).fill(255); let near = 0; const hub = (x, z) => { const q = x * x + z * z; return q > 66 * 66 && q < 128 * 128; }, beside = (x, z) => { const q = RO[(z + HALF + 1) * W + x + HALF + 1]; return q > 20 && q < 120; };
    for (let z = -HALF; z < HALF; z++) for (let x = -HALF; x < HALF; x++) { const o = idx(x, z); if (blocked[o] || UG[o]) continue; const k = key[o] = kindOf(x, z); count[k]++; if (beside(x, z)) roadside[k]++; if (!k && hub(x, z)) near++; }
    KIND.forEach((d, i) => { lot[d] = new Uint32Array(d === 'near' ? near : count[i]); if (d !== 'near') strip[d] = new Uint32Array(roadside[i]); }); const at = new Uint32Array(KIND.length), at2 = new Uint32Array(KIND.length);
    for (let o = 0; o < N * N; o++) { const k = key[o]; if (k === 255) continue; const x = o % N - HALF, z = Math.floor(o / N) - HALF, d = KIND[k]; lot[d][at[k]++] = o; if (beside(x, z)) strip[d][at2[k]++] = o; if (!k && hub(x, z)) lot.near[at[KIND.length - 1]++] = o; } }
  function spot(d, gap, wide, by) { const T = d === 'N' && !wide ? lot.near : by && strip[d].length > 400 ? strip[d] : lot[d]; for (let k = 0; k < 600; k++) { const o = T[Math.floor(rand() * T.length)], x = o % N - HALF, z = Math.floor(o / N) - HALF; if (free(x, z, gap) && roadDist(x, z) > 2) return [x, z]; } return null; }
  const node = (kind, t, x, z, d = TIERS[t].d) => { if (kind !== 'fish') block(x, z); return add({ type: 'node', kind, t, d, x, z, reach: kind === 'fish' ? 2 : 1, h: kind === 'tree' ? 3 : 1, rad: kind === 'tree' ? 1.2 : .9, left: 0, down: 0, s: .85 + rand() * .35, ry: rand() * TAU }); };
  const mob = (m, x, z) => add({ type: 'mob', m, x, z, hx: x, hz: z, px: x, pz: z, reach: 1, h: 1.4 * m.scale * (m.look === 'quad' ? .9 : m.look === 'tree' ? 2.4 : m.look === 'elder' ? 1.6 : 1.3), rad: .55 + .45 * m.scale, hp: 0, dead: 0 });
  // what the first lessons need: a grove, a quarry and a practice yard just outside Riftgate, and goblins near Lanternspire
  const DICE = seed => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }, fences = [], // a fence stands on whole tiles and closes them off; three tiles in the middle of the side towards `to` stay open
    fence = (x, z, w, l, to) => { const a = Math.ceil(w / 2), b = Math.ceil(l / 2), g = to < z ? -b : b, posts = []; for (let i = -a; i <= a; i++) for (const k of [-b, b]) if (k !== g || Math.abs(i) > 1) block(x + i, z + k); for (let i = -b; i <= b; i++) for (const k of [-a, a]) block(x + k, z + i); for (let i = -a + 1; i <= a; i += 2) for (const k of [-b, b]) { const X = Math.min(i, a - 1); if (k !== g || Math.abs(X) > 2) posts.push([x + X, z + k, 0]); } for (let i = -b + 1; i <= b; i += 2) for (const k of [-a, a]) posts.push([x + k, z + Math.min(i, b - 1), Math.PI / 2]); fences.push({ x, z, posts }); };
  const cluster = (x, z, q, n, seed, f, near) => { const dice = DICE(seed); for (let i = 0, k = 0; i < n && k < 500; k++) { const a = dice() * TAU, d = Math.sqrt(dice()) * q, X = Math.round(x + Math.cos(a) * d), Z = Math.round(z + Math.sin(a) * d); if ((near ? open(X, Z) && !busy(X, Z, 2) : free(X, Z, 2)) && roadDist(X, Z) > 1.6) { f(X, Z, i); i++; } } };
  const caches = {}; let quarry = 2;   // rocks of one quarry (and trees of one grove) share its number: they come back together, see play.js
  { const l = []; cluster(-43, -65, 11, 60, 11, (x, z) => { if (l.length < 7 && l.every(p => Math.hypot(p[0] - x, p[1] - z) > 5) && Math.hypot(x + 35, z + 60) > 5) { l.push([x, z]); node('tree', 0, x, z).cl = -1; } }); used.push([-43, -65, 13]); } cluster(-79, 5, 5.5, 10, 12, (x, z, i) => node('ore', i % 2 ? 9 : 0, x, z, 'N').cl = 1 + i % 2);
  { const X = 66, Z = -36; used.push([X, Z, 7]); fence(X, Z, 11, 8, 0); for (const [a, b] of [[-3, -2], [3, -2]]) mob(MOB.dummy, X + a, Z + b); for (const [a, b] of [[-1, 1], [2, 1], [0, -2]]) mob(MOB.mouse, X + a, Z + b).pen = [X - 4, Z - 3, X + 4, Z + 3]; }
  { const c = cityOf.Nf, pen = (deg, q, w, l, m, n) => { const [x, z] = loc(c, deg, q).map(Math.round); fence(x, z, w + 2, l + 2, c.z); for (let i = 0; i < n; i++) mob(MOB[m], x + (i * 3 % (w - 3)) - (w >> 1) + 2, z + (i * 2 % (l - 3)) - (l >> 1) + 2).pen = [x - w / 2 + 1, z - l / 2 + 1, x + w / 2 - 1, z + l / 2 - 1]; }; pen(115, 11, 12, 9, 'cow', 5); pen(-125, 11, 9, 7, 'hen', 5); c.fields = [loc(c, 178, 12)];
    // the beds where the player farms: plain things with a number, what grows in them is in the save
    for (let i = 0; i < 6; i++) { const x = c.x + 4 + i % 3 * 4, z = c.z + 17 + (i / 3 | 0) * 4; used.push([x, z, 2]); beds.push(add({ type: 'bed', at: 'farm', no: i, x, z, reach: 2, h: .8, rad: 1.3, dead: 0 })); } }
  cluster(77, 7, 7, 6, 13, (x, z) => node('herb', 0, x, z)); cluster(SITES[0][2] - 13, SITES[0][3] - 10, 6, 5, 14, (x, z) => mob(MOB.goblin, x, z)); { const c = siteOf.hunter; cluster(c.x - 14, c.z - 8, 9, 6, 15, (x, z) => mob(MOB.crow, x, z)); }
  TIERS.forEach((T, t) => {
    const d = T.d, hub = d === 'N';
    for (const p of ponds) if (p.d === d) for (const a of [.6, 2.4, 4.2]) { const e = edgeOf(p, p.x + Math.cos(a), p.z + Math.sin(a)) - 1.1; node('fish', t, Math.round(p.x + Math.cos(a) * e), Math.round(p.z + Math.sin(a) * e)).wy = p.y; }
    for (const [x, z] of cityOf[d].fish || []) Object.assign(node('fish', t, x, z), { wy: -.1, reach: 3 });
    const ms = MOBS.filter(m => m.t === t && !m.manual && !m.camp && !m.site);
    for (const m of ms) if (m.champ) { const { x, z } = places['land:' + d]; mob(m, x, z); used.push([x, z, 4]); }
    // quarries: rocks sit together in clusters
    for (const [nq, Q] of (d === 'N' ? [...QUARRY.N, ...QUARRY.N, ...QUARRY.N, ...QUARRY.N] : [...QUARRY[d], ...QUARRY[d], ...QUARRY[d], ...QUARRY[d]]).entries()) { const far = nq > 3, c = spot(d, 5, far, nq & 1) || spot(d, 3, far); quarry += Q.length; for (let n = 0, k = 0; c && n < (hub ? 9 : 7) && k < 300; k++) { const x = c[0] + Math.round((rand() - .5) * 11), z = c[1] + Math.round((rand() - .5) * 11); if (free(x, z, 2) && roadDist(x, z) > 1.6 && regionAt(x, z) === d) { node('ore', Q[n % Q.length], x, z, d).cl = quarry - n % Q.length; n++; } } }
    for (const m of ms) if (!m.champ) for (let n = 0; n < (hub ? 44 : 36); n++) { const s = spot(d, 3, n > 8, n % 5 < 3); if (s) mob(m, ...s); }
    caches[d] = []; for (let n = 0; n < 10; n++) { const s = spot(d, 2); if (s) { add({ type: 'cache', d, no: caches[d].length, x: s[0], z: s[1], reach: 1, h: .8, rad: .8, dead: 1 }); caches[d].push(s); } }
    for (const k of [d, d + '2']) { const s = spot(d, 3); if (s) { block(...s); add({ type: 'stone', key: k, d, x: s[0], z: s[1], reach: 1, h: 1.8, rad: 1, ry: rand() * TAU }); } }
    { const s = spot(d, 3), q = MYSTIC.find(m => m.d === d); if (s && q) add({ type: 'mystic', q, x: s[0], z: s[1], hx: s[0], hz: s[1], px: s[0], pz: s[1], reach: 5, h: 1.2 * q.scale, rad: .9, dead: 1 }); }
    for (let n = 0; n < 84; n++) { const s = spot(d, 2, n > 13, n % 5 < 3); if (s) node('herb', t, ...s); }
    for (let n = 0; n < (hub ? 230 : 190); n++) { const s = spot(d, 2, n > 24, n & 1), q = 3 + Math.floor(rand() * 5); if (s) { node('tree', t, ...s); cluster(s[0], s[1], 5.5, q, Math.floor(rand() * 1e6), (x, z) => regionAt(x, z) === d && sandAt(x, z) < -.05 && node('tree', t, x, z)); } }
    for (let n = 0; n < (hub ? 620 : 540); n++) { const s = spot(d, 2, n > 45, n % 5 < 3); if (s) { block(...s); used.push([s[0], s[1], 0]); decor.push({ d, x: s[0], z: s[1], s: .7 + rand() * .7, ry: rand() * TAU }); } }
  });
  // trees stand in groves of about five, which come back together just like the rocks of a quarry
  TIERS.forEach((T, t) => {
    let left = ents.filter(e => e.kind === 'tree' && e.t === t && !e.cl); const all = left, groves = [], gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
    while (left.length) { const a = left[0], g = left.filter(e => gap(a, e) < 13).sort((p, q) => gap(a, p) - gap(a, q)).slice(0, 5); left = left.filter(e => !g.includes(e)); quarry++; for (const e of g) e.cl = quarry; groves.push(g); }
    for (const g of groves) if (g.length < 3) for (const e of g) { const n = all.filter(o => o.cl !== e.cl && gap(o, e) < 20 && groves.some(h => h.length >= 3 && h.includes(o))).sort((p, q) => gap(e, p) - gap(e, q))[0]; if (n) e.cl = n.cl; }
  });
  lairs.forEach(l => mob(MOB[l.id], l.x, l.z));
  // camps near the hub, with a dice of their own so that nothing else in the land moves
  MOBS.filter(m => m.camp && !m.site).forEach((m, i) => { let s = 77 + i; const dice = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }, C = []; for (let k = 0; k < 4000 && C.length < m.camp[0]; k++) { const o = lot.near[Math.floor(dice() * lot.near.length)], x = o % N - HALF, z = Math.floor(o / N) - HALF, r = Math.hypot(x, z); if (r > 78 && roadDist(x, z) > 5 && free(x, z, 3) && C.every(c => Math.hypot(c[0] - x, c[1] - z) > 40)) C.push([x, z]); }
    for (const [x, z] of C) for (let n = 0, k = 0; n < m.camp[1] && k < 300; k++) { const a = dice() * TAU, r = 1 + dice() * 5, X = Math.round(x + Math.cos(a) * r), Z = Math.round(z + Math.sin(a) * r); if (free(X, Z, 2)) { mob(m, X, Z); n++; } } });

  // the desert: dry trees do not grow here, but there is stone, bone and cactus, ore under the sand, and things that live there
  for (let n = 0; n < 560; n++) { const s = spot('D', 2, 0, n & 1); if (s) { block(...s); decor.push({ d: 'D', v: n % 3, x: s[0], z: s[1], s: .7 + rand() * .7, ry: rand() * TAU }); } } for (const o of [5, 5, 6, 5, 6, 6]) { const c = spot('D', 5, 0, o & 1); if (c) { quarry++; cluster(c[0], c[1], 5.5, 7, 40 + quarry, (x, z) => node('ore', o, x, z, 'N').cl = quarry); } }
  for (const id of ['scorpion', 'duneling', 'vulture']) for (let n = 0; n < 24; n++) { const s = spot('D', 3, 0, n & 1); if (s) mob(MOB[id], ...s); } { const c = siteOf.redsash; cluster(c.x, c.z, 13, 8, 16, (x, z) => mob(MOB.bandit, x, z)); for (const k of [0, 1]) mob(MOB.bandit, ...nearestFree(...loc(c, 150 + k * 60, 4))); }
  for (const [id, l] of Object.entries({ hoar: ['frostling', 'frostling', 'imphoar'], storm: ['stormling', 'stormling', 'sparkeye'], sundial: ['gilded', 'gilded', 'sunmote'] })) { const c = siteOf[id]; cluster(c.x, c.z, 16, 10, 20 + id.length, (x, z, i) => mob(MOB[l[i % 3]], x, z)); }

  // what lives and grows at the places along the roads
  for (const c of marks) if (c.way) {
    const K = c.way, t = TIER_OF[c.d], dice = DICE(c.id.length * 71 + c.id.charCodeAt(0) * 13 + c.id.charCodeAt(1)), put = (n, q, gap, f, from = 0) => { for (let i = 0, k = 0; i < n && k < 700; k++) { const a = dice() * TAU, r = Math.sqrt(from * from + dice() * (q * q - from * from)), x = Math.round(c.x + Math.cos(a) * r), z = Math.round(c.z + Math.sin(a) * r); if (open(x, z) && !busy(x, z, gap) && roadDist(x, z) > 1.7) f(x, z, i++); } };
    for (const [kind, n, q] of K.nodes || []) if (kind === 'ore') for (let g = 0; g < Math.max(1, Math.round(n / 6)); g++) { let m = null; put(1, q - 4, 4, (x, z) => { m = [x, z]; }, 7); if (!m) continue; quarry++; const o = QUARRY[c.d][g % QUARRY[c.d].length], cl = quarry; quarry += o.length; cluster(...m, 5, 6, quarry * 7, (x, z, i) => node('ore', o[i % o.length], x, z, c.d).cl = cl + i % o.length, true); } else put(n, q, 2, (x, z) => node(kind, t, x, z), kind === 'tree' ? 8 : 4);
    for (const [id, n, q] of K.mobs || []) put(n, q, 3, (x, z) => mob(MOB[id], x, z), 4);
    for (let i = 0, r = 3; K.fish && i < K.fish && r < 46; r++) for (let k = 0; k < r * 5 && i < K.fish; k++) { const a = k / r / 5 * TAU + r, x = Math.round(c.x + Math.cos(a) * r), z = Math.round(c.z + Math.sin(a) * r); if (hvAt(x, z) < -.05 && [[2, 0], [-2, 0], [0, 2], [0, -2]].some(([p, q]) => !isBlocked(x + p, z + q)) && !busy(x, z, 4)) { node('fish', t, x, z).wy = .02; i++; } }
  }
  // angry trees around the crypt in the wood
  { const c = siteOf.thorn; cluster(c.x, c.z, 17, 7, 61, (x, z) => mob(MOB.grudge, x, z)); }
  // ---- under the ground: rooms on a grid of three by three, joined by passages. They lie far out at sea, where nobody can walk or look ----
  const DIR = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
  const zones = [null], taken = [];
  function atSea(id, S = 42) {
    let at = null; for (let z = -HALF + 2; z < HALF - S - 2 && !at; z += 6) for (let x = -HALF + 2; x < HALF - S - 2; x += 6) { if (taken.some(t => Math.abs(t[0] - x) < S + 6 && Math.abs(t[1] - z) < S + 6)) continue; let ok = true; for (let b = 0; b <= S && ok; b += 3) for (let a = 0; a <= S; a += 3) if (grid(SH, x + a, z + b) > -10) { ok = false; break; } if (ok) { at = [x, z]; break; } }
    if (!at) throw new Error('no room at sea for ' + id); taken.push(at); return at;
  }
  function dig(id, D) {
    const S = 42, [X0, Z0] = atSea(id), dice = DICE(id.length * 97 + id.charCodeAt(0) * 31 + id.charCodeAt(1)), k = zones.length, floor = new Uint8Array(S * S), pass = new Set(), Z = { id, k, name: D.name, look: D.look, d: D.d, tint: D.tint, x: X0, z: Z0, s: S, floor, rooms: [], lights: [] }, rough = /cave|ice|lava|sand|mine/.test(D.look); zones.push(Z);
    // a walk through the nine cells: the way in is below, the last room at the far end, the rest hangs on the side
    const ROUTES = [[7, 4, 3, 0, 1], [7, 8, 5, 4, 1], [6, 7, 4, 5, 2], [8, 7, 4, 3, 0], [7, 6, 3, 4, 1]], way = ROUTES[Math.floor(dice() * ROUTES.length)], last = way[4], cells = {}, extra = [], side = {}, rest = [0, 1, 2, 3, 4, 5, 6, 7, 8].filter(c => !way.includes(c)).sort(() => dice() - .5);
    // side rooms hang on a neighbour that is already there, never on the last room
    for (let n = 0; n < 3; n++) for (const c of rest) if (!extra.includes(c) && extra.length < D.rooms - 5) { const l = [c - 1, c + 1, c - 3, c + 3].filter(q => q !== last && (way.includes(q) || extra.includes(q)) && (Math.abs(q - c) === 3 || Math.floor(q / 3) === Math.floor(c / 3))); if (l.length) { side[c] = l[Math.floor(dice() * l.length)]; extra.push(c); } }
    const mid = c => [7 + (c % 3) * 14 + Math.round((dice() - .5) * 2), 7 + Math.floor(c / 3) * 14 + Math.round((dice() - .5) * 2)], put = (x, z) => { if (x > 0 && z > 0 && x < S - 1 && z < S - 1) { floor[z * S + x] = 1; if (way.now) pass.add(z * S + x); } };
    for (const c of [...way, ...extra]) { const [x, z] = mid(c), w = c === last ? 5.6 : 3.4 + dice() * 1.6, l = c === last ? 5.6 : 3.4 + dice() * 1.6; cells[c] = { c, x, z, r: Math.min(w, l) }; Z.rooms.push(cells[c]); for (let b = -7; b <= 7; b++) for (let a = -7; a <= 7; a++) if (rough ? Math.hypot(a / w, b / l) < .86 + noise((x + a) * .45 + k * 9, (z + b) * .45) * .42 : Math.abs(a) <= w && Math.abs(b) <= l) !(D.lock && c === last && Math.max(Math.abs(a), Math.abs(b)) > 5) && put(x + a, z + b); }
    const join = (a, b, door) => { const [x0, z0, x1, z1] = [a.x, a.z, b.x, b.z], n = Math.max(Math.abs(x1 - x0), Math.abs(z1 - z0)) * 2; for (let i = 0; i <= n; i++) { const t = i / n, bend = rough ? Math.sin(t * Math.PI) * (dice() - .5) * .6 : 0, x = Math.round(x0 + (x1 - x0) * (rough ? t : Math.min(1, t * 2)) + bend), z = Math.round(z0 + (z1 - z0) * (rough ? t : Math.max(0, t * 2 - 1)) + bend); for (let q = 0; q < 2; q++) for (let p = 0; p < 2; p++) put(x + p, z + q); } };
    for (let i = 0; i < 4; i++) { way.now = i === 3; join(cells[way[i]], cells[way[i + 1]]); } way.now = false; for (const c of extra) join(cells[c], cells[side[c]]);
    // a locked room has one way in
    if (D.lock) for (let z = 1; z < S - 1; z++) for (let x = 1; x < S - 1; x++) if (Math.max(Math.abs(x - cells[last].x), Math.abs(z - cells[last].z)) === 6 && !pass.has(z * S + x)) floor[z * S + x] = 0;
    for (let z = 0; z < S; z++) for (let x = 0; x < S; x++) { const o = idx(X0 + x, Z0 + z); UG[o] = k; REG[o] = NAMES.indexOf(D.d); blocked[o] = floor[z * S + x] ? 0 : 1; }
    // the locked door stands where the passage reaches the last room
    const end = cells[last], before = cells[way[3]], G = p => [X0 + p.x, Z0 + p.z]; Z.end = G(end); Z.start = G(cells[way[0]]);
    if (D.lock) { const l = []; for (let z = 1; z < S - 1; z++) for (let x = 1; x < S - 1; x++) if (floor[z * S + x] && Math.max(Math.abs(x - end.x), Math.abs(z - end.z)) === 6) l.push([X0 + x, Z0 + z]); Z.doors = l; const m = l.reduce((a, [x, z]) => [a[0] + x / l.length, a[1] + z / l.length], [0, 0]); for (const [x, z] of l) block(x, z); const across = l.every(q => q[0] === l[0][0]); Z.lock = add({ type: 'lock', zone: k, id, how: D.lock, x: Math.round(m[0]), z: Math.round(m[1]), reach: 2, h: 2.4, rad: 1.4, ry: across ? Math.PI / 2 : 0, wide: l.length }); }
    // everything you can walk to from the entrance; something solid may only stand where it cuts off nothing
    const flood = () => { const s0 = idx(...Z.start), seen = new Set([s0]), q = [s0]; while (q.length) { const o0 = q.pop(), x = o0 % N - HALF, z = Math.floor(o0 / N) - HALF; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const o = o0 + a + b * N; if (UG[o] === k && !seen.has(o) && (!blocked[o] || Z.doors && Z.doors.some(d => d[0] === x + a && d[1] === z + b))) { seen.add(o); q.push(o); } } } return seen; };
    const fits = p => { if (!p) return false; const o = idx(p[0], p[1]), n = flood().size; blocked[o] = 1; const ok = flood().size === n - 1; blocked[o] = 0; return ok; }, wall = R => { for (let n = 0; n < 12; n++) { const p = edge(R); if (fits(p)) return p; } return null; };
    // everything inside
    const c = siteOf[id], C = Z.rooms.filter(q => q !== end && q !== cells[way[0]]), pick = l => l[Math.floor(dice() * l.length)], inside = (R, gap = 2) => { for (let n = 0; n < 200; n++) { const a = dice() * TAU, q = dice() * R.r, x = X0 + Math.round(R.x + Math.cos(a) * q), z = Z0 + Math.round(R.z + Math.sin(a) * q); if (!isBlocked(x, z) && !busy(x, z, gap)) return [x, z]; } return null; }, edge = R => { let best = null; for (let n = 0; n < 60; n++) { const p = inside(R, 1); if (!p) break; let w = 0; for (const [a, b] of DIR) w += isBlocked(p[0] + a, p[1] + b) ? 1 : 0; if (w < 5 && (!best || w > best[2])) best = [...p, w]; } return best; };
    { const [x, z] = Z.start; Z.gate = c.gate = loc(c, c.kind === 'pyramid' ? 180 : 180, c.kind === 'pyramid' ? 8 : c.kind === 'ruin' ? 5.6 : 1.4).map(Math.round); blocked[idx(...Z.gate)] = 0; const [ox, oz] = nearestFree(...loc(c, 180, c.kind === 'pyramid' ? 10 : 5)); add({ type: 'portal', zone: 0, to: k, x: Z.gate[0], z: Z.gate[1], reach: 2, h: 2.4, rad: 1.5, name: D.name, site: id, go: [x, z] }); let iz = z + 1; while (zoneAt(x, iz + 1) === k && !blocked[idx(x, iz + 1)]) iz++; const ix = x; add({ type: 'portal', zone: k, to: 0, x: ix, z: iz, reach: 2, h: 2.2, rad: 1.1, name: 'Way out', site: id, go: [ox, oz] }); Z.out = [ix, iz]; Z.door = [ox, oz]; }
    mob(MOB[D.boss], ...Z.end).zone = k; used.push([...Z.end, 3]); if (D.lock === 'key') { const R = C.find(q => extra.includes(q.c)) || C[0], p = wall(R) || inside(R); add({ type: 'lever', key: 1, zone: k, id, no: 0, x: p[0], z: p[1], reach: 1, h: 1, rad: .9 }); Z.keys = 1; block(p[0], p[1]); } else if (D.lock) { Z.keys = D.lock === 'order' ? 4 : 3; for (let i = 0; i < Z.keys; i++) { const p = wall(C[i % C.length]) || inside(C[i % C.length]); block(p[0], p[1]); add({ type: 'lever', order: D.lock === 'order', zone: k, id, no: i, x: p[0], z: p[1], reach: 1, h: 1.6, rad: .9 }); } }
    for (let i = 0; i < D.chests; i++) { const p = wall(C[(i + 1) % C.length]); if (p) { block(p[0], p[1]); add({ type: 'chest', zone: k, id, no: i, x: p[0], z: p[1], reach: 1, h: 1, rad: .9, ry: Math.atan2(C[(i + 1) % C.length].x + X0 - p[0], C[(i + 1) % C.length].z + Z0 - p[1]) }); } }
    for (const o of D.ore || []) { quarry++; const R = pick(C); for (let i = 0; i < 5; i++) { const p = wall(R); if (p) node('ore', o, p[0], p[1], D.d).cl = quarry; } }
    for (const m in D.mobs) for (let i = 0; i < D.mobs[m]; i++) { const p = inside(C[i % C.length], 2); if (p) mob(MOB[m], ...p).zone = k; }
    if (D.traps) { Z.traps = []; for (let i = 0; i < 9; i++) { const p = inside(pick(C), 1); if (p) Z.traps.push([...p, dice() * 4]); } } for (const R of Z.rooms) for (let i = 0; i < 2; i++) { const p = edge(R); if (p) Z.lights.push(p.slice(0, 2)); }
    { const seen = flood(); for (let z = 0; z < S; z++) for (let x = 0; x < S; x++) { const o = idx(X0 + x, Z0 + z); if (!seen.has(o)) blocked[o] = 1; } }
  }
  // the lair of a dragon: hand-made, no walls, so what is not floor is simply out of reach
  function nest(id, D) {
    const S = D.s, [X0, Z0] = atSea(id, S), k = zones.length, floor = new Uint8Array(S * S), c = siteOf[id], P = i => [X0 + Math.round(D.isles[i][0]), Z0 + Math.round(D.isles[i][1])], Z = { id, k, name: D.name, look: 'nest', nest: D, d: D.d, tint: D.tint, x: X0, z: Z0, s: S, floor, rooms: [], lights: [], start: P(0), end: P(D.isles.length - 1) }; zones.push(Z);
    for (let z = 0; z < S; z++) for (let x = 0; x < S; x++) { const o = idx(X0 + x, Z0 + z); UG[o] = k; REG[o] = NAMES.indexOf(D.d); if (nestAt(D, x, z)[1]) floor[z * S + x] = 1; blocked[o] = floor[z * S + x] && !D.solid.some(q => Math.hypot(q[0] - x, q[1] - z) <= q[2]) ? 0 : 1; }
    Z.gate = c.gate = loc(c, 180, 1.4).map(Math.round); blocked[idx(...Z.gate)] = 0; Z.door = nearestFree(...loc(c, 180, 5)); Z.out = [Z.start[0] + 2, Z.start[1] + 1];
    add({ type: 'portal', zone: 0, to: k, x: Z.gate[0], z: Z.gate[1], reach: 2, h: 3, rad: 1.8, name: D.name, site: id, go: Z.start }); add({ type: 'portal', zone: k, to: 0, x: Z.out[0], z: Z.out[1], reach: 1, h: 2.4, rad: 1.1, name: 'Way out', ry: 1.05, site: id, go: Z.door });
    const e = mob(MOB[D.boss], ...Z.end); e.zone = k; const l = D.isles.length - 1; places['lair:' + (D.boss === 'dragon' ? 'prism' : D.d)] = { x: Z.end[0], z: Z.end[1] + Math.round(D.isles[l][2]) - 1, r: 6 };
  }
  // where a cave or crypt has its door in the open: the place that counts on the map
  const above = (x, z) => { const Z = zones[zoneAt(x, z)]; return Z ? Z.door : [x, z]; };
  const zoneAt = (x, z) => { x = Math.round(x); z = Math.round(z); return inside(x, z) ? UG[idx(x, z)] : 0; }, unlock = (k, on = true) => { for (const d of zones[k].doors || []) blocked[idx(...d)] = on ? 0 : 1; };

  // A*: 8 directions, stops as soon as the target is within `reach` tiles; otherwise returns the path to the closest tile found.
  const G = new Float32Array(N * N), FROM = new Int32Array(N * N), MARK = new Uint32Array(N * N), DONE = new Uint32Array(N * N); let stamp = 0;
  // is the target walled in? A short look around it tells, so the search does not have to walk everywhere first
  function shut(tx, tz, sx, sz, reach) {
    if (!inside(tx, tz)) return true; stamp++; const l = []; for (let b = -reach; b <= reach; b++) for (let a = -reach; a <= reach; a++) if (!isBlocked(tx + a, tz + b)) { l.push(tx + a, tz + b); MARK[idx(tx + a, tz + b)] = stamp; }
    for (let i = 0; i < l.length && i < 1600; i += 2) { const x = l[i], z = l[i + 1]; if (x === sx && z === sz) return false; for (const [a, b] of DIR) if (!isBlocked(x + a, z + b)) { const q = idx(x + a, z + b); if (MARK[q] !== stamp) { MARK[q] = stamp; l.push(x + a, z + b); } } } return l.length < 1600;
  }
  function path(sx, sz, tx, tz, reach = 0) {
    // a spot between the tiles can never be reached exactly: aim for a whole tile, or the search runs over the whole world (that froze the game at the end of Shardfest)
    sx = Math.round(sx); sz = Math.round(sz); tx = Math.round(tx); tz = Math.round(tz); const most = shut(tx, tz, sx, sz, reach) ? 20000 : 1200000;
    stamp++; const heap = [], push = (f, k) => { let i = heap.length; heap.push([f, k]); while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= f) break; heap[i] = heap[p]; i = p; } heap[i] = [f, k]; };
    const pop = () => { const r = heap[0], l = heap.pop(); if (heap.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= l[0]) break; heap[i] = heap[c]; i = c; } heap[i] = l; } return r; };
    const cheb = (x, z) => Math.max(Math.abs(x - tx), Math.abs(z - tz)), H = (x, z) => { const a = Math.abs(x - tx), b = Math.abs(z - tz); return Math.max(a, b) + .414 * Math.min(a, b); };
    const s = idx(sx, sz); G[s] = 0; FROM[s] = -1; MARK[s] = stamp; push(H(sx, sz), s); let best = s, bh = H(sx, sz), hit = -1, n = 0;
    while (heap.length && n++ < most) {
      const k = pop()[1]; if (DONE[k] === stamp) continue; DONE[k] = stamp; const x = k % N - HALF, z = Math.floor(k / N) - HALF, h = H(x, z);
      if (h < bh) { bh = h; best = k; } if (cheb(x, z) <= reach) { hit = k; break; }
      for (const [a, b, c] of DIR) { const X = x + a, Z = z + b; if (isBlocked(X, Z) || (a && b && (isBlocked(x + a, z) || isBlocked(x, z + b)))) continue; const q = idx(X, Z), g = G[k] + c; if (MARK[q] !== stamp || g < G[q]) { G[q] = g; FROM[q] = k; MARK[q] = stamp; push(g + H(X, Z), q); } }
    }
    const out = []; for (let k = hit >= 0 ? hit : best; k !== s && k >= 0; k = FROM[k]) out.push([k % N - HALF, Math.floor(k / N) - HALF]);
    out.reverse(); out.ok = hit >= 0; return out;
  }
  function nearestFree(x, z) { x = Math.round(x); z = Math.round(z); for (let r = 0; r < 12; r++) for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) if (Math.max(Math.abs(a), Math.abs(b)) === r && !isBlocked(x + a, z + b)) return [x + a, z + b]; return [0, 5]; }
  for (const id in DUNGEONS) dig(id, DUNGEONS[id]); for (const c of marks) if (c.keep) raiseFloors(c); for (const id in NESTS) nest(id, NESTS[id]);
  const vale = Vale.world({ blocked, idx, UG, REG, NAMES, deck, room, key, zones, atSea, add, tilesOf, spotIn, blockRect, nearestFree, N, cityOf, loc, wallR, roadDist, heightAt, isBlocked, ents, path });   // the valley where every player builds, see vale.js
  // the first door on the way from one place to another: doors and stairs can follow one another
  const portals = ents.filter(e => e.type === 'portal'), hop = (a, b) => { if (a === b) return null; const from = { [a]: null }, q = [a]; while (q.length) { const k = q.shift(); for (const p of portals) if (p.zone === k && !(p.to in from)) { from[p.to] = p; if (p.to === b) { let e = p; while (e.zone !== a) e = from[e.zone]; return e; } q.push(p.to); } } return null; };
  // hidden things around the small towns, villages and places of the quests
  // things and creatures of the quests: near a place [place, dx, dz], on a castle floor ['castle', floor, u, v], in a cave ['in:cave', dx, dz], or at [x, z]
  const spotsTaken = [], nookOf = {}, woods = ents.filter(e => e.kind === 'tree').map(e => [e.x, e.z]), near0 = ents.filter(e => /^(station|door|sign|board|till|stone|monument|portal|chest)$/.test(e.type)).map(e => [e.x, e.z]);
  function nook(at) {
    let c = null, x, z; if (at[0] === 'castle' && at.length > 3) { [x, z] = siteOf.castle.floors[at[1]].h.tile(at[2], at[3]); return nearestFree(x, z); }
    if (typeof at[0] === 'number') [x, z] = at; else { const k = at[0].replace('in:', ''), Z = at[0] !== k && zones.find(Z => Z && Z.id === k); c = Z ? { x: Z.start[0], z: Z.start[1], sq: Z.start } : cityOf[k] || siteOf[k] || places[k]; if (!c) throw new Error('nook ' + at); const k2 = c.great && c === cityOf[k] ? 2.1 : 1; x = c.x + (at[1] || 0) * k2; z = c.z + (at[2] || 0) * k2; }     // the spots were written for towns half as wide
    const home = nearestFree(...(c ? c.sq || (c.ends && c.ends[0] ? c.ends : [c.x, c.z]) : [x, z])), here = zoneAt(...home); x = Math.round(x); z = Math.round(z);
    for (let r = 0; r < 16; r++) for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) { if (Math.max(Math.abs(a), Math.abs(b)) !== r) continue; const X = x + a, Z = z + b; if (isBlocked(X, Z) || !here && !open(X, Z) || room.get(key(X, Z)) || zoneAt(X, Z) !== here || spotsTaken.some(q => Math.hypot(q[0] - X, q[1] - Z) < 2) || !here && r < 12 && near0.some(e => Math.hypot(e[0] - X, e[1] - Z) < 1.6) || !here && r < 9 && woods.some(e => Math.hypot(e[0] - X, e[1] - Z) < 2.8)) continue; if (c && !path(X, Z, ...home).ok) continue; return [X, Z]; }
    return nearestFree(x, z);
  }
  for (const d of QUEST_LIST) d.steps.forEach((st, k) => {
    if (st.to) { const p = typeof st.to === 'string' ? places[st.to] : null; st.end = p ? nearestFree(p.x, p.z) : nook(st.to); } if (st.via) st.way = st.via.map(nook);
    (st.spots || []).forEach((s, no) => { const key = JSON.stringify(s.at), [x, z] = nookOf[d.id + key] || (nookOf[d.id + key] = nook(s.at)); spotsTaken.push([x, z]); const m = s.who && MOB[s.who], h = m ? 1.5 * m.scale : 1; ents.push({ type: s.who ? 'soul' : 'clue', i: ents.length, y: heightAt(x, z), q: d.id, k, no, s, st, x, z, reach: 1, h, rad: .9, dead: 1, ...(s.who ? { px: x, pz: z, m, yaw: x % 6 } : {}) }); });
  });
  if (typeof RIDES !== 'undefined') for (const r of RIDES) { const p = [nook(r.a), nook(r.b)]; p.forEach((q, i) => { spotsTaken.push(q); ents.push({ type: 'ride', i: ents.length, y: heightAt(...q), ride: r, s: { prop: r.prop, name: r.name }, to: p[1 - i], x: q[0], z: q[1], reach: 1, h: 1.4, rad: 1, dead: 1 }); }); }
  for (const k of new Set(QUEST_LIST.flatMap(q => q.steps.filter(s => s.do === 'find' && !caches[s.d]).map(s => s.d)))) { const c = cityOf[k] || siteOf[k], dice = DICE(k.charCodeAt(0) * 331 + k.charCodeAt(1) * 17 + k.length), l = caches[k] = []; for (let n = 0; n < 900 && l.length < 8; n++) { const a = dice() * TAU, r = (c.r || 12) + 2 + dice() * (6 + n / 60), x = Math.round(c.x + Math.cos(a) * r), z = Math.round(c.z + Math.sin(a) * r); if (free(x, z, 2) && l.every(q => Math.hypot(q[0] - x, q[1] - z) > 6) && path(x, z, ...(c.ends || nearestFree(...loc(c, 180, c.kind === 'pyramid' ? 11 : (c.r || 12) - 1)))).ok) { add({ type: 'cache', d: k, no: l.length, x, z, reach: 1, h: .8, rad: .8, dead: 1 }); l.push([x, z]); } } }
  // travellers: each has the road from their town to the city at the other end
  const walkOf = n => { const c = cityOf[n.road]; let best = null; for (const r of roads) { const a = r.p[0], b = r.p[r.p.length - 1], A = Math.hypot(a[0] - c.x, a[1] - c.z), B = Math.hypot(b[0] - c.x, b[1] - c.z); if (Math.min(A, B) > 16) continue; let l = 0; for (let i = 1; i < r.p.length; i++) l += Math.hypot(r.p[i][0] - r.p[i - 1][0], r.p[i][1] - r.p[i - 1][1]); if (l > 40 && (!best || l > best.l)) best = { l, p: r.p }; } const at = [0]; for (let i = 1; i < best.p.length; i++) at.push(at[i - 1] + Math.hypot(best.p[i][0] - best.p[i - 1][0], best.p[i][1] - best.p[i - 1][1])); return { p: best.p, at, l: best.l }; };
  // people of the towns
  { const seen = {}, homes = {}; NPCS.forEach(n => { const c = cityOf[n.at] || siteOf[n.at], i = seen[n.at] = (seen[n.at] ?? -1) + 1, door = n.shop ? c.houses.findIndex(h => h.shop === n.shop) : c.homes[(homes[n.at] = (homes[n.at] ?? -1) + 1) % (c.homes.length || 1)], p = spotFor(c, n.sched === 'post' ? 'post' : 'home', i, door, n.look.post); npcs.push(add({ type: 'npc', d: n.d, n, i: 0, no: i, door, c, x: p.x, z: p.z, px: p.x, pz: p.z, reach: 2, h: 1.9 * (n.look.small ? .72 : 1), rad: .8, dead: 0, walk: n.road ? walkOf(n) : undefined })); }); }
  // what the kitchen needs grows and clucks just outside every village: two or three kinds each, and all the simple ones at Marrow Farm
  towns.forEach((c, n) => {
    const all = CROPS.map((_, i) => i).filter(i => CROPS[i].at.includes(c.d)), l = c.id === 'Nf' ? [0, 1, 2, 3, 4] : c.id === 'N' ? [0, 1] : [...new Set([all[n % all.length], all[(n + 1) % all.length], c.m || c.great ? all[(n + 2) % all.length] : all[n % all.length]])], dice = DICE(n * 577 + 91), home = nearestFree(...(c.sq || [c.x, c.z]));
    for (const i of l) for (let k = 0; k < 160; k++) {
      const a = dice() * TAU, r = c.r + 5 + k * .12 + dice() * 5, X = c.x + Math.cos(a) * r, Z = c.z + Math.sin(a) * r, got = [];
      const [gx, gz] = [Math.round(X), Math.round(Z)]; if (!free(gx, gz, 3) || ents.some(e => e.type === 'node' && Math.hypot(e.x - gx, e.z - gz) < 5) || !path(gx, gz, ...home).ok) continue;
      for (let q = 0; q < 60 && got.length < 6; q++) { const b = dice() * TAU, s = Math.sqrt(dice()) * 5, x = Math.round(X + Math.cos(b) * s), z = Math.round(Z + Math.sin(b) * s); if (free(x, z, 2) && roadDist(x, z) > 2 && !spotsTaken.some(p => Math.hypot(p[0] - x, p[1] - z) < 2.5) && got.every(p => Math.hypot(p[0] - x, p[1] - z) > 1.9)) got.push([x, z]); }
      if (got.length < 4) continue; for (const [x, z] of got) node('crop', i, x, z, c.d); break;
    }
  });
  // trodden paths in towns and villages: from every road and every door to where people meet, around whatever stands in the way
  for (const c of villages) {
    const go = [], R = c.r, near = (d, r) => { const [x, z] = loc(c, d, r); return [roadDist(x, z), x, z]; }; let run = null;
    for (let d = 0; d <= 363; d += 3) { let hit = null; for (let r = R - 1; r < R + 7 && !hit; r += .5) { const q = near(d, r); if (q[0] < 1.7) hit = [r, q[1], q[2]]; } if (hit) { if (!run || hit[0] < run[0]) run = hit; } else if (run) { go.push([run[1], run[2], 1.1]); run = null; } }
    c.gates = go.map(([x, z]) => [x, z]); if (!c.m) for (const i in c.doors) go.push([...c.doors[i], .55]); if (c.pier) go.push([c.pier.l[0][0], c.pier.l[0][2], 1.1]); const [tx, tz] = nearestFree(c.sq[0], c.sq[1]), pts = [];
    for (const [x, z, w] of go) { const [a, b] = nearestFree(x, z), p = path(a, b, tx, tz, 0); if (!p.ok) continue; const l = [[x, z], [a, b], ...p]; for (let k = 0; k < 3; k++) for (let i = 1; i < l.length - 1; i++) l[i] = [(l[i - 1][0] + l[i][0] * 2 + l[i + 1][0]) / 4, (l[i - 1][1] + l[i][1] * 2 + l[i + 1][1]) / 4]; for (let i = 1; i < l.length; i++) for (const t of [0, .33, .66, 1]) pts.push([mix(l[i - 1][0], l[i][0], t), mix(l[i - 1][1], l[i][1], t), w]); }
    if (!c.m) pts.push([c.sq[0], c.sq[1], c.sq[2] + .6]); for (const [x, z, w] of pts) { const X = Math.round(x + HALF + .5), Z = Math.round(z + HALF + .5), n = Math.ceil(w + 3); for (let b = -n; b <= n; b++) for (let a = -n; a <= n; a++) { const o = (Z + b) * W + X + a, d = Math.hypot(X + a - HALF - .5 - x, Z + b - HALF - .5 - z) - w; if (d * 10 < RO[o]) RO[o] = Math.round(Math.max(0, d) * 10); } }
  }
  const bazaar = Bazaar.world({ hv, W, HALF, ents, npcs, decor, add, blocked, idx, blockRect, heightAt, isBlocked, nearestFree, places }), delve = Delve.world({ atSea, zones, blocked, idx, UG, REG, NAMES, add, mob, nearestFree, blockRect, decor, ents, isBlocked, HALF, hv, W, heightAt }), arena = Duel.world({ decor, ents, blocked, idx, nearestFree, HALF, hv, W, heightAt }), fair = Fest.world({ hv, W, HALF, ents, npcs, decor, add, blocked, idx, blockRect, heightAt, nearestFree, places });   // the Great Market, last of all so that nothing else moves
  return { vale, bazaar, delve, arena, fair, beds, piers, onBridge: (x, z) => deck.has(Math.round(z) * 4096 + Math.round(x)), above, zones, zoneAt, unlock, fences, N, HALF, WALL, marks, siteOf, sandAt, SH, wallR, hv, heightAt, regionAt, roadDist, riverDist, shoreAt: (x, z) => grid(SH, x, z) * .5, edgeOf, rivers: RIVERS, lakes, roads, bridges, towns, villages, ends, paveAt: (x, z) => Math.max(paveAt(x, z), Bazaar.paveAt(x, z), Delve.paveAt(x, z), Duel.paveAt(x, z), Fest.paveAt(x, z)), ponds, ents, npcs, decor, landmarks, lairs, nests, cities, cityOf, loc, spotFor, places, caches, outposts, isBlocked, path, nearestFree, hop, openDen, roomAt: (x, z) => room.get(key(Math.round(x), Math.round(z))) || null, spotIn, inHouse, noise, fbm, hash, angOf, at };
})();
if (typeof module !== 'undefined') module.exports = World;
