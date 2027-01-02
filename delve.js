// The Eightfold Vault: a dungeon for a party of two to four. Plain data and the place in the world; playing it is in delve-play.js.
// Four rooms in a row, each asks for something that one person cannot do alone. Its level follows the lowest level in the party.
// In here x runs to the east and z to the south, counted from the corner of the vault.
const Delve = (() => {
  const S = 60, MID = 30, HALL = [24, 50, 36, 57], WATCH = [19, 34, 41, 46], STONE = [20, 22, 40, 30], ALCOVE = [11, 24, 16, 28], THRONE = [19, 3, 41, 18];
  const RECT = [HALL, [28, 47, 32, 49], WATCH, [28, 31, 32, 33], STONE, [17, 25, 19, 27], ALCOVE, [28, 19, 32, 21], THRONE];
  const GATES = [48, 32, 20].map(z => [28, 29, 30, 31, 32].map(x => [x, z]));                       // closed until the room before it is done
  const PLATES = [[26, 53], [34, 53]], RINGS = [[[22, 7], [38, 14]], [[38, 7], [22, 14]]];          // two places that want somebody on them at the same time
  const STONES = [[23, 24], [37, 24], [23, 29], [37, 29]], TABLET = [11, 26], COLS = [['Gold', '#e8b83a'], ['Blue', '#8fe8e0'], ['Red', '#d86a4a'], ['Violet', '#9a7ae8']];
  // who waits in the second room, in three groups: [who, x, z]. A party of two meets the first three of a group, a party of four everybody
  const W = [[['vguard', 25, 38], ['vguard', 35, 38], ['vlight', 30, 36], ['vlight', 23, 42], ['vguard', 37, 42]], [['vstone', 30, 37], ['vlight', 24, 37], ['vlight', 36, 37], ['vguard', 22, 41], ['vstone', 38, 41]], [['vcaptain', 30, 37], ['vguard', 25, 38], ['vguard', 35, 38], ['vlight', 22, 41], ['vlight', 38, 41]]];
  const AT = [-15, 80], RY = Math.PI;      // the door in the open, south of Riftgate, looking at the town
  const order = id => { let s = 7; for (const c of id) s = s * 31 + c.charCodeAt(0) >>> 0; const l = []; while (l.length < 5) { s = s * 1664525 + 1013904223 >>> 0; const q = (s >>> 9) % 4; if (q !== l[l.length - 1]) l.push(q); } return l; };
  function world(w) {
    const { atSea, zones, blocked, idx, UG, REG, NAMES, add, mob, nearestFree, blockRect, decor, ents, isBlocked, HALF, hv, W: WW, heightAt } = w, [X0, Z0] = atSea('vault', S), k = zones.length, floor = new Uint8Array(S * S), at = (x, z) => [X0 + x, Z0 + z];
    for (const [a, b, c, d] of RECT) for (let z = b; z <= d; z++) for (let x = a; x <= c; x++) floor[z * S + x] = 1;
    // the corners of the last room are cut off, and two rows of pillars stand in the second
    for (let z = 3; z <= 18; z++) for (let x = 19; x <= 41; x++) if (Math.abs(x - 30) + Math.abs(z - 10.5) > 15.5) floor[z * S + x] = 0; for (const x of [24, 36]) for (const z of [40, 44]) floor[z * S + x] = 0;
    const Z = { id: 'vault', delve: 1, k, name: 'The Eightfold Vault', look: 'vault', d: 'N', tint: '#8fb8e8', x: X0, z: Z0, s: S, floor, rooms: [], lights: [[25, 50], [35, 50], [19, 36], [41, 36], [19, 45], [41, 45], [22, 22], [38, 22], [12, 24], [23, 5], [37, 5], [23, 17], [37, 17]].map(p => at(...p)), start: at(30, 53), end: at(30, 9), doors: GATES.flat().map(p => at(...p)) }; zones.push(Z);
    for (let z = 0; z < S; z++) for (let x = 0; x < S; x++) { const o = idx(X0 + x, Z0 + z); UG[o] = k; REG[o] = NAMES.indexOf('N'); blocked[o] = floor[z * S + x] ? 0 : 1; } const gate = (i, open) => { for (const p of GATES[i]) blocked[idx(...at(...p))] = open ? 0 : 1; }; GATES.forEach((_, i) => gate(i, false));
    // the door outside: a stone arch on a small platform
    const [gx, gz] = AT, y = heightAt(gx, gz); for (let b = -9; b <= 9; b++) for (let a = -9; a <= 9; a++) { const q = Math.hypot(a, b), o = (gz + b + HALF) * WW + gx + a + HALF; if (q < 9) { const t = Math.max(0, Math.min(1, (q - 4.5) / 4.5)), e = t * t * (3 - 2 * t); hv[o] = y + (hv[o] - y) * e; } }
    for (let i = decor.length; i--;) if (Math.hypot(decor[i].x - gx, decor[i].z - gz) < 6.5) { blocked[idx(decor[i].x, decor[i].z)] = 0; decor.splice(i, 1); } for (const e of ents) if (!e.zone && Math.hypot(e.x - gx, e.z - gz) < 10) { if (Math.hypot(e.x - gx, e.z - gz) < 6.5) { const [x, z] = nearestFree(gx + 9, gz + 4); if (e.type === 'node') blocked[idx(e.x, e.z)] = 0; Object.assign(e, { x, z }); if (e.type === 'mob') Object.assign(e, { hx: x, hz: z, px: x, pz: z }); if (e.type === 'node') blocked[idx(x, z)] = 1; } e.y = heightAt(e.x, e.z); }
    blockRect(gx, gz + 1.6, 0, 6, 2.6); for (const s of [-1, 1]) blockRect(gx + s * 2.3, gz, 0, 1, 1.6); blocked[idx(gx, gz)] = 0; const front = nearestFree(gx, gz - 3); Z.door = front; Z.gate = [gx, gz];
    const inn = add({ type: 'portal', delve: 1, zone: 0, to: k, x: gx, z: gz, reach: 2, h: 3.4, rad: 1.9, name: 'The Eightfold Vault', site: 'vault', go: Z.start }); const [ox, oz] = at(30, 57); add({ type: 'portal', zone: k, to: 0, x: ox, z: oz, ry: Math.PI, reach: 1, h: 2.4, rad: 1.1, name: 'Way out', site: 'vault', go: front }); Z.out = [ox, oz];
    const waves = W.map(l => l.map(([id, x, z]) => { const e = mob(MOB[id], ...at(x, z)); Object.assign(e, { zone: k, delve: 1, dead: 1e9 }); return e; })), boss = mob(MOB.vwarden, ...Z.end); Object.assign(boss, { zone: k, delve: 1, dead: 1e9 });
    const stones = STONES.map(([x, z], i) => { const [a, b] = at(x, z); blocked[idx(a, b)] = 1; return add({ type: 'lever', order: true, delve: 1, zone: k, id: 'vault', no: i, x: a, z: b, reach: 1, h: 1.9, rad: .9 }); }), [cx, cz] = at(30, 4); blocked[idx(cx, cz)] = 1; const chest = add({ type: 'chest', delve: 1, zone: k, id: 'vault', no: 0, x: cx, z: cz, reach: 1, h: 1, rad: 1, ry: 0 });
    return { Z, k, inn, waves, boss, stones, chest, gate, at, plates: PLATES.map(p => at(...p)), rings: RINGS.map(r => r.map(p => at(...p))), tablet: at(...TABLET), alcove: (x, z) => x - X0 >= ALCOVE[0] - .5 && x - X0 <= ALCOVE[2] + .5 && z - Z0 >= ALCOVE[1] - .5 && z - Z0 <= ALCOVE[3] + .5 };
  }
  const paveAt = (x, z) => Math.max(0, Math.min(.92, (5 - Math.hypot(x - AT[0], z - AT[1])) * .9));
  return { paveAt, world, order, COLS, GATES, AT, RY };
})();
