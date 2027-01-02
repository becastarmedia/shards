// Your own village: what can be built, what it costs and which tiles it takes. Rules and plain data only, nothing is drawn here.
// valley.js draws it, village.js holds the buttons. world.js calls Vale.world(...) once to lay out the valley at sea.
SKILLS.building = ['Building', 'Saw planks and build your own village in the valley behind Riftgate.']; STATIONS.work = { name: 'Sawbench', use: 'Saw at' };
TIERS.forEach((T, t) => { RECIPES['plank' + t] = { skill: 'building', at: 'work', req: REQ(t), inp: [['log' + t, 1]], xp: xpAt(REQ(t)) * 1.2, verb: 'Saw' }; });
const Vale = (() => {
  // how the place grows. land = width of the ground you may build on, in tiles; cap = how many things may stand there
  const STAGES = [
    { name: 'Tent', lv: 1, land: 20, cap: 16 },
    { name: 'Camp', lv: 10, land: 26, cap: 34, coins: 400, cost: [['plank0', 20], ['bar0', 8]] },
    { name: 'Hamlet', lv: 30, land: 34, cap: 64, coins: 4000, cost: [['plank2', 40], ['bar2', 15]] },
    { name: 'Village', lv: 60, land: 42, cap: 100, coins: 25000, cost: [['plank5', 70], ['bar3', 35], ['ore10', 60]] },
    { name: 'Town', lv: 80, land: 50, cap: 150, coins: 100000, cost: [['plank7', 120], ['bar3', 80], ['ore10', 150]] },
  ];
  const CATS = { home: 'Homes', work: 'Work', farm: 'Farm', walls: 'Walls', deco: 'Decoration' };
  // id: [name, group, Building level, stage, how many, width, depth, planks, how many planks, extra materials, coins, what it is]
  // what it is: h = house of this kind, st = station, p = drawing from props.js, k = drawing from town.js or valley.js, line = piece of wall, flat = lies on the ground, turn = steps of a full circle
  const D = {
    tent:    ['Tent', 'home', 1, 0, 4, 3.6, 3, 0, 6, [['log0', 4]], 0, { p: 'tent' }],
    fire:    ['Campfire', 'work', 1, 0, 1, 2.6, 2.6, 0, 4, [], 0, { st: 'range', keep: 1 }],
    bench:   ['Sawbench', 'work', 1, 0, 1, 2.6, 1.6, 0, 4, [], 0, { st: 'work', keep: 1 }],
    logs:    ['Log pile', 'deco', 2, 0, 4, 1.6, 2.2, 0, 1, [['log0', 5]], 0, { p: 'logs' }],
    seat:    ['Bench', 'deco', 3, 0, 8, 1.7, .6, 0, 3, [], 0, { k: 'bench' }],
    fence:   ['Fence', 'walls', 4, 0, 60, 2, .3, 0, 2, [], 0, { line: 'fence' }],
    crates:  ['Crates', 'deco', 5, 0, 4, 1.8, 1.4, 0, 5, [], 10, { p: 'crates' }],
    path:    ['Path', 'deco', 6, 0, 60, 2, 2, 0, 0, [['ore0', 2]], 5, { k: 'path', flat: 1 }],
    lamp:    ['Lamp post', 'deco', 7, 0, 12, .5, .5, 0, 2, [['bar0', 1]], 20, { k: 'lamp' }],
    beds:    ['Flower bed', 'deco', 8, 0, 8, 3, 1, 0, 2, [['herb0', 4]], 0, { p: 'beds' }],
    cabin:   ['Cabin', 'home', 10, 1, 3, 5.4, 5.4, 0, 24, [['bar0', 6]], 150, { h: 3 }],
    chest:   ['Storage chest', 'work', 11, 1, 1, 1.4, 1, 0, 12, [['bar1', 4]], 200, { st: 'bank' }],
    flag:    ['Banner', 'deco', 12, 1, 6, .5, .5, 1, 2, [['cloth1', 2]], 40, { p: 'flag' }],
    well:    ['Well', 'deco', 14, 1, 2, 2, 2, 1, 8, [['ore1', 12]], 150, { k: 'well' }],
    hay:     ['Haystack', 'farm', 15, 1, 4, 1.8, 1.8, 1, 2, [['herb1', 6]], 30, { p: 'hay' }],
    barrels: ['Barrels', 'deco', 16, 1, 4, 1.6, .8, 1, 6, [['bar1', 2]], 40, { p: 'barrels' }],
    crow:    ['Scarecrow', 'farm', 17, 1, 3, .6, .6, 1, 4, [['cloth1', 1]], 20, { p: 'scarecrow' }],
    plots:   ['Farm beds', 'farm', 13, 1, 1, 11, 6.2, 1, 24, [['ore1', 10], ['herb1', 8]], 250, { k: 'plots', turn: 4 }],
    stall:   ['Market stall', 'work', 18, 1, 4, 2, 1.2, 1, 12, [['cloth1', 4]], 250, { p: 'stall' }],
    forge:   ['Forge', 'work', 20, 1, 1, 3.9, 3.6, 1, 16, [['ore1', 25], ['bar2', 6]], 700, { st: 'forge' }],
    kennel:  ['Kennel', 'farm', 22, 1, 2, 1.4, 1.6, 2, 8, [], 100, { p: 'kennel' }],
    hedge:   ['Hedge', 'walls', 24, 1, 40, 2, .8, 2, 1, [['herb2', 2]], 20, { line: 'hedge' }],
    lab:     ['Potion hut', 'work', 26, 1, 1, 3.6, 3.6, 2, 20, [['herb2', 15], ['bar2', 4]], 900, { st: 'lab' }],
    trophy:  ['Trophy', 'deco', 28, 1, 9, 2, 2, 2, 6, [['bar2', 8], ['ore10', 6]], 1200, { k: 'trophy' }],
    stakes:  ['Palisade', 'walls', 30, 2, 60, 2.1, .5, 2, 3, [], 20, { line: 'stakes' }],
    house:   ['Family house', 'home', 32, 2, 4, 5.8, 5.6, 3, 34, [['bar2', 10]], 1500, { h: 2 }],
    corn:    ['Corn field', 'farm', 34, 2, 3, 4, 4, 3, 6, [['herb3', 12]], 400, { p: 'corn' }],
    barn:    ['Barn', 'farm', 36, 2, 1, 6.2, 6, 3, 50, [['bar2', 14]], 2500, { h: 'barn' }],
    sheep:   ['Sheep', 'farm', 37, 2, 6, .8, 1.2, 3, 2, [['herb3', 5]], 300, { p: 'sheep' }],
    hives:   ['Beehives', 'farm', 38, 2, 2, 3.2, .9, 3, 10, [['herb3', 8]], 300, { p: 'hives' }],
    stone:   ['Stone wall', 'walls', 40, 2, 60, 2, .8, 4, 0, [['ore10', 2]], 40, { line: 'stone' }],
    stable:  ['Stable', 'farm', 42, 2, 1, 6, 5, 4, 46, [['bar3', 8]], 3000, { h: 'stable' }],
    oak:     ['Old oak', 'deco', 44, 2, 3, 2.4, 2.4, 4, 4, [['herb4', 10]], 500, { p: 'oak' }],
    train:   ['Training yard', 'work', 46, 2, 2, 1.4, .8, 4, 10, [['cloth4', 4]], 400, { p: 'target' }],
    watch:   ['Watchtower', 'walls', 48, 2, 2, 2.8, 2.8, 4, 45, [['bar3', 10]], 3500, { p: 'watch' }],
    inn:     ['Inn', 'home', 50, 2, 1, 8.4, 6.4, 5, 70, [['bar3', 20], ['ore10', 30]], 8000, { h: 0 }],
    mill:    ['Windmill', 'farm', 55, 2, 1, 3.8, 3.8, 5, 60, [['bar3', 16], ['ore10', 30]], 7000, { p: 'windmill' }],
    manor:   ['Merchant house', 'home', 62, 3, 4, 5.8, 5.6, 6, 60, [['bar3', 20], ['ore10', 20]], 9000, { h: 1 }],
    dial:    ['Sundial', 'deco', 65, 3, 1, 2.8, 2.8, 6, 6, [['ore10', 40]], 5000, { p: 'sundial' }],
    bells:   ['Bell tower', 'deco', 68, 3, 1, 2.4, 2.4, 6, 30, [['bar3', 30]], 8000, { p: 'bells' }],
    gold:    ['Golden tree', 'deco', 72, 3, 2, 2.8, 2.8, 7, 10, [['herb7', 20]], 12000, { p: 'goldtree' }],
    scope:   ['Star scope', 'deco', 76, 3, 1, 2.6, 2.6, 7, 30, [['bar3', 40]], 15000, { p: 'scope' }],
    wall:    ['Town wall', 'walls', 80, 4, 60, 4, 1.1, 7, 0, [['ore10', 8]], 300, { k: 'wall' }],
    tower:   ['Wall tower', 'walls', 82, 4, 6, 3, 3, 7, 10, [['ore10', 40]], 4000, { k: 'tower' }],
    great:   ['Townhouse', 'home', 84, 4, 4, 5.4, 5.6, 8, 90, [['bar3', 40], ['ore10', 50]], 25000, { h: 'town' }],
    statue:  ['Prism monument', 'deco', 90, 4, 1, 3.2, 3.2, 8, 20, [['ore10', 120], ['bar3', 60]], 60000, { k: 'monument' }],
  };
  const T = {}; for (const id in D) { const [name, cat, lv, st, max, w, l, pk, pn, more, coins, o] = D[id]; T[id] = { id, name, cat, lv, stage: st, max, w, l, coins, cost: [...(pn ? [['plank' + pk, pn]] : []), ...more], ...o, turn: o.turn || (o.line || o.k === 'wall' ? 4 : 8) }; }
  // a trophy shows the boss of a land. You can only put up a boss that you have beaten yourself
  const BOSS = { N: 'riftwalker', G: 'bramble', I: 'icol', T: 'kraken', F: 'wyrm', S: 'roc', E: 'drake', H: 'wraith', U: 'phoenix' }, beaten = S => Object.keys(BOSS).filter(d => S.cnt['kill:' + BOSS[d]]);
  const styles = (S, id) => T[id].k === 'trophy' ? beaten(S) : lands(S);
  // Building XP for something new: twice what its materials taught you. Only the first time that you own so many of them, so taking down and building again gives nothing
  const xpOf = id => { const t = T[id]; return Math.round(12 + t.lv * t.lv * .18 + t.cost.reduce((s, [i, n]) => { const p = parseItem(i); return s + n * xpAt(Math.max(1, reqOf(...p))) * (p[0] === 'plank' ? 1.2 : .8); }, 0)); };

  // ---- the save: { s: stage, l: landscape, n: next number, b: [[id, x, z, turn, style, number]], x: { id: most you ever had } } ----
  const START = () => [['tent', 0, -3, 0, 'N', 1], ['fire', 0, 2, 0, 'N', 2], ['bench', 5, 0, 6, 'N', 3]];
  const fresh = () => ({ s: 0, l: 'N', n: 4, b: START(), x: { tent: 1, fire: 1, bench: 1 }, f: Folk.fresh(), v: Folk.social() });
  function clean(o) {
    const s = fresh(); if (!o || typeof o !== 'object' || !Array.isArray(o.b)) return s; s.f = Folk.clean(o.f); s.v = Folk.social(o.v); const int = (v, a, b, d) => Number.isFinite(v) ? Math.min(b, Math.max(a, Math.round(v))) : d;
    s.s = int(o.s, 0, STAGES.length - 1, 0); if (TIER_OF[o.l] !== undefined) s.l = o.l; s.b = []; const seen = {}, no = new Set(); let top = 0;
    for (const q of o.b.slice(0, 400)) { if (!Array.isArray(q) || !Object.prototype.hasOwnProperty.call(T, q[0])) continue; const t = T[q[0]], n = seen[t.id] = (seen[t.id] || 0) + 1; if (n > t.max || s.b.length >= STAGES[s.s].cap) continue; let k = int(q[5], 1, 1e6, 0); if (!k || no.has(k)) { k = 1; while (no.has(k)) k++; } no.add(k); top = Math.max(top, k); s.b.push([t.id, int(q[1], -24, 24, 0), int(q[2], -24, 24, 0), int(q[3], 0, 7, 0), TIER_OF[q[4]] !== undefined ? q[4] : 'N', k]); }
    for (const [id, ...at] of START()) if (T[id].keep && !s.b.some(b => b[0] === id)) { let k = 1; while (no.has(k)) k++; no.add(k); top = Math.max(top, k); s.b.push([id, ...at.slice(0, 4), k]); }
    s.n = top + 1; for (const id in T) { const have = s.b.filter(b => b[0] === id).length, w = o.x && Object.prototype.hasOwnProperty.call(o.x, id) ? int(o.x[id], 0, T[id].max, 0) : 0; if (Math.max(have, w)) s.x[id] = Math.max(have, w); else delete s.x[id]; } return s;
  }
  const count = (S, id) => S.vil.b.reduce((n, b) => n + (b[0] === id), 0), stage = S => STAGES[S.vil.s];

  // ---- where things fit. Everything is a turned rectangle; a house also keeps the ground before its door free ----
  const ang = b => b[3] * Math.PI / 4, rect = (x, z, a, w, l) => ({ x, z, s: Math.sin(a), c: Math.cos(a), w: w / 2, l: l / 2 }), at = (b, u, v) => { const s = Math.sin(ang(b)), c = Math.cos(ang(b)); return [b[1] + c * u + s * v, b[2] - s * u + c * v]; };
  const corners = r => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([p, q]) => [r.x + r.c * r.w * p + r.s * r.l * q, r.z - r.s * r.w * p + r.c * r.l * q]);
  function hit(a, b) { const A = corners(a), B = corners(b); for (const r of [a, b]) for (const [u, v] of [[r.c, -r.s], [r.s, r.c]]) { const f = L => { let lo = 1e9, hi = -1e9; for (const [x, z] of L) { const d = x * u + z * v; lo = Math.min(lo, d); hi = Math.max(hi, d); } return [lo, hi]; }, [p, q] = f(A), [m, n] = f(B); if (q <= m + .02 || n <= p + .02) return false; } return true; }
  const isHouse = t => t.h !== undefined, body = b => { const t = T[b[0]], m = isHouse(t) ? .7 : t.line || t.k === 'wall' ? -.35 : t.st ? .2 : 0; return rect(b[1], b[2], ang(b), t.w + m, Math.max(.12, t.l + (t.line ? -.1 : m))); };
  const porch = b => { const t = T[b[0]]; if (!isHouse(t)) return null; const [x, z] = at(b, 0, t.l / 2 + 1.5); return rect(x, z, ang(b), t.h === 'barn' || t.h === 'stable' ? 2.6 : 1.6, 1.9); };
  // why something cannot stand here, or null when it can. b = [id, x, z, turn], skip = number of the thing that is being moved
  function why(V, b, skip) {
    const t = T[b[0]], land = STAGES[V.s].land / 2, B = body(b), P = porch(b); if (corners(B).some(([x, z]) => Math.max(Math.abs(x), Math.abs(z)) > land + .3)) return 'Outside your land';
    if (!t.flat && [B, P].some((r, i) => r && !i && hit(r, rect(0, land - 1, 0, 3, 2)))) return 'Keep the way in free';
    for (const q of V.b) { if (q[5] === skip) continue; const o = T[q[0]]; if (!!o.flat !== !!t.flat) continue; if (t.flat) { if (Math.abs(q[1] - b[1]) < 1.9 && Math.abs(q[2] - b[2]) < 1.9) return 'There is a path here already'; continue; } const C = body(q), Q = porch(q); if (hit(B, C)) return 'Too close to: ' + o.name; if (P && hit(P, C) || Q && hit(Q, B)) return 'This would block a door'; } return null;
  }
  // the first free place near a point, to start with something that fits
  function spot(V, id, x, z, r = 0) { let best = null; const R = Math.ceil(STAGES[V.s].land / 2); for (let b = -R; b <= R; b++) for (let a = -R; a <= R; a++) { const q = Math.hypot(a - x, b - z); if ((!best || q < best[0]) && !why(V, [id, a, b, r])) best = [q, a, b]; } return best && [best[1], best[2]]; }

  // ---- what the buttons do. Every one returns a reason when it is not possible ----
  const purse = (S, cost, coins) => cost.every(([i, n]) => Core.have(S, i) >= n) && S.coins >= (coins || 0), pay = (S, cost, coins) => { for (const [i, n] of cost) Core.take(S, i, n); S.coins -= coins || 0; };
  function locked(S, id) { const t = T[id]; if (Core.lv(S, 'building') < t.lv) return 'Building level ' + t.lv; if (S.vil.s < t.stage) return 'Needs a ' + STAGES[t.stage].name; if (t.k === 'trophy' && !beaten(S).length) return 'Beat the boss of a land first'; if (count(S, id) >= t.max) return `You have ${t.max === 1 ? 'one' : 'all ' + t.max}`; if (S.vil.b.length >= stage(S).cap) return `Full: ${stage(S).cap} things in a ${stage(S).name}`; return null; }
  function build(S, b, ev) {
    const t = T[b[0]], no = locked(S, t.id) || why(S.vil, b); if (no) return no; if (t.k === 'trophy' && !beaten(S).includes(b[4])) return 'You have not beaten this boss'; if (!purse(S, t.cost, t.coins)) return 'You lack materials'; pay(S, t.cost, t.coins); const V = S.vil, n = V.n++; V.b.push([t.id, b[1], b[2], b[3], b[4] || 'N', n]);
    const c = count(S, t.id); if (c > (V.x[t.id] || 0)) { V.x[t.id] = c; Core.addXp(S, 'building', xpOf(t.id), ev); } S.cnt.built = (S.cnt.built || 0) + 1; return null;
  }
  function move(S, n, b) { const q = S.vil.b.find(q => q[5] === n); if (!q) return 'It is gone'; const no = why(S.vil, [q[0], b[1], b[2], b[3]], n); if (no) return no; q[1] = b[1]; q[2] = b[2]; q[3] = b[3]; q[4] = b[4] || q[4]; return null; }
  function remove(S, n) { const V = S.vil, i = V.b.findIndex(q => q[5] === n); if (i < 0) return 'It is gone'; const t = T[V.b[i][0]]; if (t.keep) return 'Your village cannot do without this'; V.b.splice(i, 1); for (const [k, c] of t.cost) Core.toBank(S, k, c); S.coins += t.coins; return null; }
  function grow(S, ev) { const G = STAGES[S.vil.s + 1]; if (!G) return 'Your town is as big as it gets'; if (Core.lv(S, 'building') < G.lv) return 'Building level ' + G.lv; if (!purse(S, G.cost, G.coins)) return 'You lack materials'; pay(S, G.cost, G.coins); S.vil.s++; Core.addXp(S, 'building', Math.round(xpAt(G.lv) * 25), ev); return null; }
  // the lands whose style and ground you may use: Riftgate, and every land you have been to
  const lands = S => TIERS.map(q => q.d).filter(d => d === 'N' || S.cnt['visit:' + d]);

  // ---- the valley itself: flat ground in a ring of hills ----
  const SIZE = 64, MID = 32, BASE = 1.2, IN = 27.5, edge = (x, z) => Math.pow(Math.pow(Math.abs(x), 4) + Math.pow(Math.abs(z), 4), .25), wave = (x, z) => Math.sin(x * .31 + 1.7) * .5 + Math.sin(z * .27 + x * .13) * .5;
  const lift = (x, z) => { const d = edge(x, z) - IN - .5; if (d <= 0) return BASE; const q = Math.min(1, d / 12); return BASE + (q * q * (3 - 2 * q)) * (8.5 + wave(x, z) * 2.6) + Math.min(1, d) * .3; };
  // trees stand where you do not build yet, and make room when the place grows. The same trees for everybody
  const WOODS = (() => { const l = []; let q = 77; const r = () => (q = (q * 16807) % 2147483647) / 2147483647; for (let n = 0; n < 4000 && l.length < 150; n++) { const x = (r() - .5) * 56, z = (r() - .5) * 56, d = Math.max(Math.abs(x), Math.abs(z)); if (d < 11.5 || edge(x, z) > 27 || Math.abs(x) < 2.6 && z > 0 || l.some(e => Math.hypot(e.x - x, e.z - z) < 2.9)) continue; l.push({ x: Math.round(x), z: Math.round(z), ry: r() * 6.28, s: .8 + r() * .5 }); } return l; })();
  const woods = V => { const R = STAGES[V.s].land / 2 + 1.2; return WOODS.filter(e => Math.max(Math.abs(e.x), Math.abs(e.z)) > R && Math.max(Math.abs(e.x), Math.abs(e.z)) < R + 9); };

  // a level spot beside a road, just outside the wall of Riftgate, close to where everybody begins
  function findGate({ cityOf, loc, wallR, roadDist, heightAt, isBlocked, ents, path }) {
    const c = cityOf.N; let best = null; for (let d = 6; d < 26; d++) for (let deg = 0; deg < 360; deg += 2) {
      const r = (wallR(c, deg) || c.r) + d, [x, z] = loc(c, deg, r).map(Math.round), w = roadDist(x, z), q = d + Math.hypot(x, z - 5) * .3 + w * .6; if (w < 3.4 || w > 10 || best && q >= best.q) continue; const y = heightAt(x, z); let ok = true;
      for (let b = -4; b <= 4 && ok; b++) for (let a = -4; a <= 4; a++) if (isBlocked(x + a, z + b) || Math.abs(heightAt(x + a, z + b) - y) > .5) { ok = false; break; } if (!ok || ents.some(e => Math.hypot(e.x - x, e.z - z) < 7)) continue;
      let ry = 0, m = 1e9; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, n = roadDist(x + Math.sin(a) * 3, z + Math.cos(a) * 3); if (n < m) { m = n; ry = a; } } const front = [Math.round(x + Math.sin(ry) * 3), Math.round(z + Math.cos(ry) * 3)]; if (!path(0, 5, ...front).ok) continue; best = { q, at: [x, z], ry, front };
    }
    if (!best) throw new Error('no place for the gate to the valley'); return best;
  }
  function world(g) {
    const { blocked, idx, UG, REG, NAMES, deck, room, key, zones, atSea, add, tilesOf, spotIn, blockRect, nearestFree, N } = g, [X0, Z0] = atSea('village', SIZE), k = zones.length, X = X0 + MID, Y = Z0 + MID, floor = new Uint8Array(SIZE * SIZE);
    const Z = { id: 'village', vale: 1, k, name: 'Your valley', look: 'vale', d: 'N', tint: '#8fae5c', x: X0, z: Z0, s: SIZE, floor, rooms: [], lights: [], mid: [X, Y], start: [X, Y + 24], end: [X, Y] }; zones.push(Z);
    for (let z = 0; z < SIZE; z++) for (let x = 0; x < SIZE; x++) { const o = idx(X0 + x, Z0 + z); UG[o] = k; REG[o] = NAMES.indexOf('N'); }
    // the gate stands just outside the wall of Riftgate, beside the road
    const gate = findGate(g); Z.door = gate.front; Z.gate = gate.at; for (const d of [-1, 1]) blockRect(gate.at[0] + Math.cos(gate.ry) * d * 1.5, gate.at[1] - Math.sin(gate.ry) * d * 1.5, gate.ry, .4, .4);
    add({ type: 'portal', vale: 1, zone: 0, to: k, x: gate.at[0], z: gate.at[1], ry: gate.ry, reach: 1, h: 3.2, rad: 1.7, name: 'Your valley', site: 'village', go: Z.start });
    add({ type: 'portal', vale: 1, zone: k, to: 0, x: X, z: Y + 26, ry: Math.PI, reach: 1, h: 3.2, rad: 1.7, name: 'Gate to Riftgate', site: 'village', go: Z.door }); Z.out = [X, Y + 26];
    // the doors and work places all exist from the start; what is not built is parked where nobody comes
    const AWAY = 1e6, S = {}, park = e => { e.x = AWAY; e.z = AWAY; e.dead = 1; e.work = undefined; e.front = undefined; }; for (const id in T) if (T[id].st) { const e = S[id] = add({ type: 'station', st: T[id].st, vale: 1, desk: 1, zone: k, d: 'N', big: /forge|lab/.test(id) ? 1 : 0, x: X, z: Y, ry: 0, reach: 2, h: 2.4, rad: 1.6 }); park(e); }
    const doors = Array.from({ length: Object.values(T).filter(isHouse).reduce((n, t) => n + t.max, 0) }, (_, i) => { const e = add({ type: 'door', vale: 1, zone: k, d: 'N', at: 'village', no: i, x: X, z: Y, reach: 1, h: 2, rad: .9 }); park(e); return e; });
    const folk = Folk.PEOPLE.map((n, i) => { const e = add({ type: 'npc', vale: 1, hand: i, zone: k, d: 'N', n, no: i, x: X, z: Y, reach: 2, h: 1.9, rad: .8 }); park(e); e.px = e.pz = AWAY; return e; });
    const beds = Array.from({ length: 6 }, (_, no) => { const e = add({ type: 'bed', vale: 1, at: 'valley', zone: k, no, x: X, z: Y, reach: 2, h: .8, rad: 1.3 }); park(e); return e; });
    const V = { k, Z, folk, beds, mid: [X, Y], houses: [], things: [], stations: S, lift: (x, z) => lift(x - X, z - Y), at: (x, z) => [x + X, z + Y], set };

    // a house you can walk into, the same way as raiseHouses does it in the towns
    function open(h) {
      const wide = h.kind === 'barn' || h.kind === 'stable'; for (const [x, z] of tilesOf(h, .36)) blocked[idx(x, z)] = 1; h.door = wide ? 2.2 : Rooms.DOOR; h.y = BASE;
      for (const [x, z, u, v] of tilesOf(h, .36)) { if (Math.abs(u) < h.w / 2 - .65 && Math.abs(v) < h.l / 2 - .65) blocked[idx(x, z)] = 0; if (Math.abs(u) < h.w / 2 && Math.abs(v) < h.l / 2) { deck.set(key(x, z), h.y + .11); room.set(key(x, z), h); } }
      const way = []; let p = null; for (let v = h.l / 2 - 1.3; v <= h.l / 2 + 1.15; v += .05) { const [x, z] = spotIn(h, 0, v).map(Math.round); if (p && p[0] === x && p[1] === z) continue; if (p && p[0] !== x && p[1] !== z) way.push([x, p[1]]); way.push([x, z]); p = [x, z]; } for (const [x, z] of way) blocked[idx(x, z)] = 0;
      const seen = () => { const s = new Set([key(...way[0])]), q = [way[0]]; while (q.length) { const [x, z] = q.pop(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const i = key(x + a, z + b); if (room.get(i) === h && !blocked[idx(x + a, z + b)] && !s.has(i)) { s.add(i); q.push([x + a, z + b]); } } } return s; }, all = tilesOf(h, -.3).filter(([x, z]) => !blocked[idx(x, z)]).length, R = h.room = Rooms.furnish(h, 2, h.n * 3); h.beds = R.beds; h.who = [];
      for (const f of R.L) { [f.x, f.z] = spotIn(h, f.u, f.v); f.ry = h.ry + f.t * Math.PI / 180; if (!f.size) continue; const s = Math.sin(f.ry), q = Math.cos(f.ry), l = tilesOf(h, 0).filter(([x, z]) => { const dx = x - f.x, dz = z - f.z; return !blocked[idx(x, z)] && Math.abs(dx * q - dz * s) < f.size[0] / 2 + .12 && Math.abs(dx * s + dz * q) < f.size[1] / 2 + .12; }), full = seen().size; if (!l.length) continue; for (const [x, z] of l) blocked[idx(x, z)] = 1; const left = seen().size; if (left < full - l.length - (h.kind === 0 ? 3 : 0) || left < Math.min(4, all)) for (const [x, z] of l) blocked[idx(x, z)] = 0; }
      h.free = [...seen()].map(i => { const z = Math.round(i / 4096); return [i - z * 4096, z]; }); const [cx, cz] = spotIn(h, 0, 0); h.in = h.free.reduce((b, t) => Math.hypot(t[0] - cx, t[1] - cz) < Math.hypot(b[0] - cx, b[1] - cz) ? t : b); const e = doors[h.no], [x, z] = spotIn(h, 0, h.l / 2); Object.assign(e, { x, z, y: h.y, front: h.in, dead: 0, name: T[h.id].name });
    }
    // lay out the whole village again from the save; skip = the thing that is in your hands
    function set(vil, skip) {
      for (let z = 0; z < SIZE; z++) for (let x = 0; x < SIZE; x++) { const wx = X0 + x, wz = Z0 + z, o = idx(wx, wz); deck.delete(key(wx, wz)); room.delete(key(wx, wz)); blocked[o] = edge(wx - X, wz - Y) > IN ? 1 : 0; floor[z * SIZE + x] = blocked[o] ? 0 : 1; }
      for (const d of [-1, 1]) blockRect(X + d * 1.5, Y + 26, 0, .4, .4); for (const e of woods(vil)) blocked[idx(X + e.x, Y + e.z)] = 1; for (const id in S) park(S[id]); doors.forEach(park); beds.forEach(park); V.houses = []; V.things = []; V.woods = woods(vil); V.land = STAGES[vil.s].land; V.look = vil.l;
      for (const b of vil.b) {
        if (b[5] === skip) continue; const t = T[b[0]], ry = ang(b), x = X + b[1], z = Y + b[2];
        if (isHouse(t)) { V.houses.push({ id: t.id, n: b[5], kind: t.h === 'town' ? 1 : t.h, big: t.h === 'town' ? 1 : 0, sty: b[4], d: b[4], at: 'village', no: V.houses.length, x, z, ry, w: t.w, l: t.l }); continue; }
        V.things.push({ t, x, z, ry, n: b[5], sty: b[4] }); if (t.flat) continue; blockRect(x, z, ry, t.line ? t.w - .2 : t.w - .3, Math.max(.2, t.l - .3)); if (t.k === 'plots') beds.forEach((e, i) => { const u = (i % 3 - 1) * 3.75, v = (i < 3 ? -1 : 1) * 1.65, s = Math.sin(ry), c = Math.cos(ry); Object.assign(e, { x: x + c * u + s * v, z: z - s * u + c * v, ry, y: BASE, dead: 0 }); }); if (t.st) Object.assign(S[t.id], { x, z, ry, y: BASE, dead: 0, reach: t.st === 'bank' ? 1 : 2 });
      }
      V.houses.forEach(open); return V;
    }
    set(fresh()); return V;
  }
  return { BOSS, beaten, styles, STAGES, CATS, T, BASE, IN, fresh, clean, count, stage, why, spot, locked, purse, build, move, remove, grow, lands, xpOf, ang, body, corners, lift, edge, woods, world };
})();
if (typeof module !== 'undefined') module.exports = { Vale };
