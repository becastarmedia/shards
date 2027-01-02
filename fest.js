// Shardfest: every Saturday from 10 to 21 (Dutch time) the green north of Riftgate is a fair. Here are the rules, the place and the people;
// the games are in fest-play.js, what the hats look like is in deco.js.
// It is built like a real fair: on Friday afternoon from 14 to 18 eight people put up the stalls, with a quarter of an hour of rest at 16;
// on Saturday from 7 to 10 they hang the garlands and lanterns. After closing time those come down until 22:30, and on Sunday from 9 to 12 the stalls go.
// Everything follows the clock, so everybody sees the same thing at the same time and nothing has to be sent.
const Fest = (() => {
  const X0 = -40, Z0 = -116, RY = .338, R = 13, TAU = Math.PI * 2, sin = Math.sin, cos = Math.cos, V8 = Array.from({ length: 8 }, (_, i) => (i + .5) * TAU / 8);
  const out = (x, z) => [X0 + x * cos(RY) + z * sin(RY), Z0 - x * sin(RY) + z * cos(RY)], into = (X, Z) => { const a = X - X0, b = Z - Z0; return [a * cos(RY) - b * sin(RY), a * sin(RY) + b * cos(RY)]; };
  const inside = (X, Z, more = 0) => Math.hypot(X - X0, Z - Z0) < 17 + more;
  const OPEN = 10, SHUT = 21;
  // what stands where: [x, z, which way it looks]
  const AT = { bell: [-9.6, 1.2, 1.3], pop: [9.8, 1.2, -1.3], prize: [0, -10.4, 0], cake: [-7.3, -7.6, .75], pin: [7.4, -7.4, -.75], run: [4.9, 11.4, Math.PI] };
  const at = (k, x, z) => { const [a, b, r] = AT[k]; return [a + x * cos(r) + z * sin(r), b - x * sin(r) + z * cos(r)]; };      // a place seen from one of the stalls: +z is in front of it
  const when = now => [dayOf(now) % 7, hourOf(now)], hourIn = now => FEAST(now) ? hourOf(now) : -1, open = (now = Date.now()) => { const h = hourIn(now); return h >= OPEN && h < SHUT; };
  // how many hours of work are in it: 0 is an empty field, 4 the stalls, 7 everything. Taking down goes through the same hours backwards
  const FULL = 7, clock = (now = Date.now()) => { const [d, h] = when(now), cl = (v, a, b) => Math.max(a, Math.min(b, v)); return d === 4 ? cl(h - 14, 0, 4) : d === 5 ? h < SHUT ? cl(h - 3, 4, 7) : cl(7 - (h - SHUT) * 2, 4, 7) : d === 6 ? cl(4 - (h - 9) * 4 / 3, 0, 4) : 0; };
  const busy = (now = Date.now()) => { const [d, h] = when(now); return d === 4 ? h >= 14 && h < 18 : d === 5 ? h >= 7 && h < OPEN || h >= SHUT && h < 22.5 : d === 6 && h >= 9 && h < 12; };
  // ---- who does what: [helper, from, to (hours of work), piece, x, z, looks at x, z, height on the ladder, act, tool] ----
  const JOBS = []; {
    const pole = i => [sin(V8[i]) * (R - .75), cos(V8[i]) * (R - .75), sin(V8[i]) * R, cos(V8[i]) * R], J = (h, f, t, k, a, b, up, act, tool) => JOBS.push([h, f, t, k, ...a, ...b, up, act, tool]);
    // Friday: two people at every stall, one nails and one saws, and after the break the other way round
    for (const [k, a, b, x, z, f0, t1] of [['bell', 0, 6, 1.3, .9, 0, 4], ['prize', 1, 4, 1.6, 1.5, 0, 4], ['pop', 2, 5, 1.9, 2.2, 0, 4], ['cake', 3, 7, 1, 2, 0, 2], ['pin', 3, 7, 1.3, 1, 2.25, 4]]) for (const [f, t, s] of [[0, 2, 1], [2.25, 4, -1]]) { if (t <= f0 || f >= t1) continue; J(a, f, t, k, at(k, x * s, z), at(k, x * s, z - 1), 0, 'craft', s > 0 ? 'hammer' : 'saw'); J(b, f, t, k, at(k, -x * s, z), at(k, -x * s, z - 1), 0, 'craft', s > 0 ? 'saw' : 'hammer'); }
    for (let h = 0; h < 8; h++) { const a = h * TAU / 8; J(h, 2, 2.25, 'rest', [sin(a) * 2.3, cos(a) * 2.3], [0, 0], 0, 0); }
    // Saturday: three quarters of an hour for a garland, twenty minutes for a lantern
    for (let n = 0; n < 16; n++) { const h = n % 4, q = Math.floor(n / 4), i = (h * 2 + (q > 1 ? 1 : 0)) % 8, p = pole(i); J(h, 4 + q * .75, 4.7 + q * .75, (q % 2 ? 'ring' : 'line') + i, p.slice(0, 2), p.slice(2), 1.75, 'hang'); }
    for (const [h, s] of [[4, 1.1], [5, -1.1]]) { J(h, 4, 5.4, 'goods', at('prize', s, 1.5), at('prize', s, 0), 0, 'hang'); J(h, 5.5, 7, 'icing', at('cake', s * .9, 1.9), at('cake', 0, 0), 0, 'craft', 'ladle'); }
    J(6, 4, 6.2, 'pinata', at('pin', 0, 1), at('pin', 0, 0), 1.3, 'hang'); J(6, 6.3, 7, 'star', [0, 1.1], [0, 0], 2.4, 'hang');
    for (let n = 0; n < 8; n++) { const a = V8[n] + .1, f = 4 + n * .37; J(7, f, f + .34, 'lamp' + n, [sin(a) * (R - .8), cos(a) * (R - .8)], [sin(V8[n]) * R, cos(V8[n]) * R], 1.45, 'hang'); }
  }
  const jobOf = (h, t) => JOBS.find(j => j[0] === h && t >= j[1] && t < j[2]) || JOBS.filter(j => j[0] === h && j[1] > t).sort((a, b) => a[1] - b[1])[0] || JOBS.filter(j => j[0] === h).pop();
  const grown = (piece, t) => { let n = 0, d = 0; for (const j of JOBS) if (j[3] === piece) { n += j[2] - j[1]; d += Math.max(0, Math.min(j[2], t) - j[1]); } return Math.min(1, d / n); };
  // ---- the people ----
  const WHO = [
    ['wimble', 'Oda Wimble', 'f', 'Mistress of the feast', { hair: '#d9d2c8', long: 1, tunic: '#7a2c86', skirt: '#4f1f63', trim: '#ffd23a', sash: '#ffd23a' }, 'Shardfest is the day the shards stopped falling. We have been careful to celebrate ever since.', 'I keep the lists. Who hangs what, who eats what, who fell in the cake.'],
    ['gorrick', 'Gorrick Thump', 'm', 'Keeper of the bell', { hair: '#b5502a', beard: 1, tunic: '#a8322a', pants: '#3a3030' }, 'It is not strength. It is the moment. I say that to the strong ones.', 'The bell rang by itself once. We do not talk about that year.'],
    ['fennimore', 'Fenna Moor', 'f', 'Barrel keeper', { hair: '#3a2a24', tail: 1, tunic: '#3f7f46', skirt: '#2c5232', trim: '#e8dcb0' }, 'The goblins asked for the job. They say we hit softer than their mothers.', 'Please do not hit the cat. It only lives there.'],
    ['sable', 'Lark Sable', 'm', 'Prizes', { hair: '#e0c070', tunic: '#2c5c94', pants: '#2a2c38', sash: '#f0e2c0' }, 'Hats, horns, things on strings. Nobody needs them. That is why they are good.', 'The paper ones? I have never had one in the stall. They turn up in crackers, when they feel like it.'],
    ['dash', 'Corin Dash', 'm', 'Lantern lighter', { hair: '#7a4a2a', tunic: '#d8902a', pants: '#4a3a5a', trim: '#fff0c0' }, 'Seven times I ran the round. Six times I won. Once I met somebody.', 'The lights do not wait. They are polite about it, but they do not wait.'],
  ], HELP = [
    ['tam', 'Tam Birch', 'm', { hair: '#8a5a30', tunic: '#5a7a9a', pants: '#3c3428' }], ['wren', 'Wren Pottle', 'f', { hair: '#c8643a', tail: 1, tunic: '#c89a3a', skirt: '#6a4a2a' }], ['osk', 'Osk Hollin', 'm', { hair: '#2a2420', beard: .6, tunic: '#7a8a4a', pants: '#3a3a42' }], ['mabel', 'Mabel Thrush', 'f', { hair: '#e8d8a8', long: 1, tunic: '#b04a6a', skirt: '#5a2a44' }],
    ['dunstan', 'Dunstan Oak', 'm', { hair: '#6a6460', bald: 1, beard: 1, tunic: '#8a5a34', pants: '#3a3028' }], ['petra', 'Petra Loom', 'f', { hair: '#4a2c20', tail: 1, tunic: '#4a8a86', skirt: '#2a4a50' }], ['hob', 'Hob Larkin', 'm', { hair: '#b08a4a', tunic: '#a8502a', pants: '#4a4038' }], ['ivy', 'Ivy Merle', 'f', { hair: '#1e1c24', long: 1, tunic: '#6a5aa8', skirt: '#3a3062' }],
  ], SAY = [['Hold this end. No. The other end.', 'If it hangs straight, somebody will lean on it.'], ['Blue goes next to green. It does. Oda wrote it down.', 'Seven garlands. There were eight last year. We do not know either.'], ['Do not shake the ladder. I said do not think about shaking it.', 'You can see the whole wall from up here.'], ['I have hung these since I was small enough to be hung with them.', 'Ten o’clock, they said. They say that every year.'], ['One nail for the plank, one for the thumb.', 'It only has to stand until Sunday.'], ['The cake comes last. Otherwise there is no cake.', 'Mind the barrels. Something in them is asleep.'], ['Up goes the tower. Down comes the tower. Every week.', 'The star is mine. Nobody else is allowed to do the star.'], ['One lantern for each colour. They light themselves. I just hang them.', 'It is prettiest when it gets dark. Stay for that.']];
  const post = (k, i, now) => {      // where somebody is: {x, z, looks at, up, act, tool, gone}
    const L = (x, z, fx, fz, more) => { const a = out(x, z), b = out(fx, fz); return { x: a[0], z: a[1], fx: b[0], fz: b[1], at: a, ...more }; }; if (k === 'off') { const s = i % 2 ? 1 : -1; return L(s * (1 + i % 3), 24 + i % 4, 0, 0, { gone: 1 }); }
    if (k[0] === 'j') { const j = JOBS[+k.slice(1)]; return L(j[4], j[5], j[6], j[7], { up: j[8], act: j[9], tool: j[10] }); }
    if (k === 'dance') { const a = i * TAU / 8 + .2, r = 4.3; return L(sin(a) * r, cos(a) * r, 0, 0, { act: 'dance' }); }
    const S = { h0: [-2.6, 11.2, 0, 20], h1: [...at('bell', 1.9, .9), ...at('bell', 1.9, 8)], h2: [...at('pop', -2.6, .9), ...at('pop', -2.6, 8)], h3: [...at('prize', 0, -.9), ...at('prize', 0, 5)], h4: [5.2, 10.2, 2, 16] }; return L(...S[k] || S.h0);
  };
  // which place somebody has at this moment; called by slotOf in lore.js
  function slot(n, now) {
    const h = hourIn(now), i = n.fest, q = hourOf(now); if (i === 0) return h >= 7 && h < 22.5 || h < 0 && q >= 9 && q < 18 ? 'h0' : 'off'; if (i < 5) return h >= 9.5 && h < SHUT + .2 ? 'h' + i : 'off';
    if (open(now)) return 'dance'; return busy(now) ? 'j' + JOBS.indexOf(jobOf(i - 5, clock(now))) : 'off';
  }
  // what you cannot walk through: [x, z, turn, width, depth]
  const SOLID = [[0, 0, 0, .8, .8], ...V8.map(a => [sin(a) * R, cos(a) * R, a, .6, .6]), [...AT.prize.slice(0, 3), 4.6, 1.4], [...AT.cake, 2.4, 2.2], [...AT.bell, 1.6, 1.4], ...[-1, 1].map(s => [...at('pin', s * 2.3, 0), AT.pin[2], .6, .6]), [...at('pop', 0, -.4), AT.pop[2], 5, 2.6], [...AT.run.slice(0, 2), 0, .6, .6]];

  function world({ hv, W, HALF, ents, npcs, decor, add, blocked, idx, blockRect, heightAt, nearestFree, places }) {
    const y = heightAt(X0, Z0) + .15, E = 27; for (let b = -E; b <= E; b++) for (let a = -E; a <= E; a++) { const q = Math.hypot(a - .5, b - .5); if (q < E) { const t = Math.max(0, Math.min(1, (q - 17) / 10)), e = t * t * (3 - 2 * t), o = (Z0 + b + HALF) * W + X0 + a + HALF; hv[o] = y + (hv[o] - y) * e; } }
    for (const e of ents) if (!e.zone && Math.hypot(e.x - X0, e.z - Z0) < E) { const d = Math.hypot(e.x - X0, e.z - Z0) || 1; if (d < 18 || e.type === 'mob') { const q = e.type === 'mob' ? 36 : 22, [x, z] = nearestFree(Math.round(X0 + (e.x - X0) / d * q), Math.round(Z0 + (e.z - Z0) / d * q)); if (e.type === 'node') blocked[idx(e.x, e.z)] = 0; Object.assign(e, { x, z }); if (e.type === 'mob') Object.assign(e, { hx: x, hz: z, px: x, pz: z }); if (e.type === 'node') blocked[idx(x, z)] = 1; } e.y = heightAt(e.x, e.z); }
    for (let i = decor.length; i--;) if (inside(decor[i].x, decor[i].z)) { blocked[idx(decor[i].x, decor[i].z)] = 0; decor.splice(i, 1); }
    for (const [x, z, r, a, b] of SOLID) blockRect(...out(x, z), RY + r, a, b);
    const c = { id: 'feast', name: 'Shardfest Green', d: 'N', x: X0, z: Z0, r: 16, homes: [], houses: [], doors: [], spot: (k, i) => post(k === 'hall' ? 'off' : k, i) }; CITY.feast = 'Shardfest Green'; SITE_LAND.feast = 'N'; places.feast = { x: X0, z: Z0, r: 16 };
    const person = ([key, name, sex, role, look, ...say], i) => { const id = 'feast' + key, n = P_(id, name, 'feast', role, 'post', sex === 'f' ? { fem: 1, ...look } : look, ...say); n.fest = i; NPCS.push(n); NPC[id] = n; const p = post('off', i); npcs.push(add({ type: 'npc', d: 'N', n, i: 0, no: i < 5 ? i : i - 5, door: 0, c, x: p.x, z: p.z, px: p.x, pz: p.z, reach: i && i < 5 ? 3 : 2, h: 1.9, rad: .8, dead: 1 })); };
    WHO.forEach(person); HELP.forEach(([id, name, s, look], i) => person([id, name, s, 'Helper at the feast', look, ...SAY[i]], i + 5));
    const st = (k, x, z, h, rad, name, reach = 2) => { const [X, Z] = out(...at(k, x, z)); add({ type: 'fair', fest: k, name, d: 'N', x: Math.round(X), z: Math.round(Z), ry: 0, reach, h, rad }); };
    st('bell', 0, 0, 4, 1.1, 'Ring the Bell'); st('pop', 0, 0, 1.6, 2, 'Goblin Barrels', 3); st('prize', 0, 0, 2, 1.8, 'Prize Stall'); st('cake', 0, 0, 2, 1.3, 'Feast Cake'); st('pin', 0, 0, 4, 1.5, 'Piñata', 3); st('run', 0, 0, 2, .8, 'Lantern Run');
    return { x: X0, z: Z0, c, front: nearestFree(...out(0, 15)) };
  }
  const paveAt = (X, Z) => { if (Math.abs(X - X0) > 30 || Math.abs(Z - Z0) > 30) return 0; const [x, z] = into(X, Z); return Math.max(0, Math.min(.42, Math.max((7.2 - Math.hypot(x, z)) * .4, z > 0 && z < 25 ? (1.9 - Math.abs(x)) * .4 : 0))); };

  // ---- what you own: a hat or a thing on a string is yours for good, only for looks. t: tickets, c: crackers, f: fireworks ----
  const TEN = ['#e0533f', '#2d8fd6', '#58a83c', '#f2d23a', '#7a4fc0', '#b9783a', '#a8e0f4', '#f6b93b'], HUE = ['Ember', 'Tide', 'Grove', 'Storm', 'Shadow', 'Iron', 'Frost', 'Sun'];
  const HAT = { flower: ['Flower Crown', 60], jester: ['Jester Cap', 120], horns: ['Little Drake Horns', 160], goblin: ['Goblin Ears', 200], cake: ['Cake on Your Head', 260], fox: ['Paper Fox', 320] }, STRING = { bal1: ['Red Balloon', 40], bal3: ['Three Balloons', 140], star: ['Star on a String', 240] };
  HUE.forEach((h, i) => { HAT['p' + i] = [`${h} Party Hat`, 0, TEN[i]]; }); HAT.pr = ['Prism Party Hat', 0];
  const PARTY = [...HUE.map((_, i) => 'p' + i), 'pr'], ONE_IN = 100, PRISM_IN = 10, CAP = 8;      // one cracker in a hundred has a party hat, one of ten of those is the prism one; eight crackers on one Saturday
  const has = (o, k) => typeof k === 'string' && Object.hasOwn(o, k), day = (now = Date.now()) => dayOf(now), fresh = () => ({ t: 0, c: 0, f: 0, h: {}, on: null, s: null, day: 0, got: 0, did: {}, best: {}, n: 0 });
  function clean(o, s) {
    const r = s.fest = fresh(); if (!o || typeof o !== 'object') return; const n = (v, m) => Number.isFinite(v) ? Math.max(0, Math.min(m, Math.floor(v))) : 0; r.t = n(o.t, 1e6); r.c = n(o.c, 999); r.f = n(o.f, 999); r.n = n(o.n, 1e6); r.day = n(o.day, 1e7); r.got = n(o.got, 99);
    for (const k of Object.keys(HAT).concat(Object.keys(STRING))) if (has(o.h || {}, k)) r.h[k] = Math.max(1, n(o.h[k], 999)); if (has(HAT, o.on) && r.h[o.on]) r.on = o.on; if (has(STRING, o.s) && r.h[o.s]) r.s = o.s; for (const k of Object.keys(o.did || {}).slice(0, 40)) if (/^[a-z]{1,8}\d{0,4}$/.test(k)) r.did[k] = n(o.did[k], 999); for (const k of ['bell', 'pop', 'run']) if (o.best && o.best[k]) r.best[k] = n(o.best[k], 999);
  }
  const today = s => { const f = s.fest, d = day(); if (f.day !== d) { f.day = d; f.got = 0; f.did = {}; } return f; };
  // a cracker for the first time you finish each game on a day and for every piñata, up to the limit of the day
  const cracker = (s, why) => { const f = today(s); if (f.got >= CAP || why && f.did[why]) return false; if (why) f.did[why] = 1; f.got++; f.c++; return true; };
  // what is in it. Never nothing
  function pull(s, rnd = Math.random) {
    const f = s.fest; if (!(f.c > 0)) return null; f.c--; f.n++; if (rnd() < 1 / ONE_IN) { let k = 'pr'; if (rnd() >= 1 / PRISM_IN || f.h.pr) { const l = PARTY.slice(0, 8).filter(k => !f.h[k]); k = l.length ? l[Math.floor(rnd() * l.length)] : 'pr'; } f.h[k] = (f.h[k] || 0) + 1; return { hat: k, party: 1 }; }
    const q = rnd(); if (q < .05) { const l = [...Object.keys(HAT), ...Object.keys(STRING)].filter(k => !PARTY.includes(k) && !f.h[k]); if (l.length) { const k = l[Math.floor(rnd() * l.length)]; f.h[k] = 1; return { hat: k }; } } if (q < .35) { const n = 2 + Math.floor(rnd() * 3); f.f += n; return { f: n }; } if (q < .65) { const n = 15 + Math.floor(rnd() * 26); f.t += n; return { t: n }; } const n = Math.round((40 + Core.combat(s) * 12) * (.7 + rnd() * .6)); s.coins += n; return { coins: n };
  }
  const priceOf = k => (HAT[k] || STRING[k] || [])[1], nameOf = k => (HAT[k] || STRING[k] || [])[0];
  function buy(s, k) { const p = priceOf(k); if (!p || s.fest.h[k] || s.fest.t < p) return false; s.fest.t -= p; s.fest.h[k] = 1; return true; }
  function wear(s, k) { const f = s.fest, w = has(HAT, k) ? 'on' : 's'; if (!f.h[k]) return false; f[w] = f[w] === k ? null : k; return true; }
  return { X: X0, Z: Z0, RY, R, V8, AT, JOBS, HAT, STRING, PARTY, TEN, CAP, ONE_IN, out, into, at, inside, open, busy, clock, grown, FULL, hourIn, slot, world, paveAt, fresh, clean, today, cracker, pull, priceOf, nameOf, buy, wear, has, day };
})();
