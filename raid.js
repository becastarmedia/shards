// Bosses together. There is no server: every game keeps the same small account of the fight and tells the others about it.
// - The account is who did how much damage. Everybody only ever raises their own number, so nothing is lost when somebody drops out,
//   and no matter in which order messages come in, everybody ends up with the same health for the boss.
// - One game moves the boss and picks its attacks: the host, simply the lowest id among those who are fighting. When the host falls
//   silent for a moment, the next one takes over by itself.
// - Everybody who did their part gets loot of their own, so nobody can take it from somebody else.
// Nothing that arrives is trusted: read() keeps known fields only, and only from a player who really stands near that boss.
const Raid = (() => {
  const bus = () => window.ShardsBus, CH = 'boss', QUIET = 2600, NEAR = 70, SHARE = .04, MORE = .65;
  const F = {}, over = new Map(); let on = null, sub = false, tick0 = 0, clock = 0;      // F[boss] = the fight that is known there; on = the boss you are fighting
  const now = () => performance.now(), me = () => bus() ? bus().me : 'me', rid = () => Math.random().toString(36).slice(2, 10), num = (v, a, b) => Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : null;
  const ID = /^[a-z0-9]{4,20}$/, ents = {}; for (const e of World.ents) if (e.type === 'mob' && e.m.manual) ents[e.m.id] = e;
  const base = b => Core.mobStats(MOB[b]).hp, who = id => Render.players.find(e => e.id === id), dist = (e, x, z) => Math.hypot(e.px - x, e.pz - z);
  const live = f => { const l = Object.keys(f.seen).filter(id => now() - f.seen[id] < QUIET); if (on === f.b) l.push(me()); return l.sort(); };
  const host = f => live(f)[0] || null, mine = f => host(f) === me();
  const names = f => Object.keys(f.d).filter(id => id !== me() && f.d[id] >= base(f.b) * SHARE).map(id => f.who[id] || 'a friend');
  // more people, more health: 65% extra for each. Who only had a scratch and left does not count
  function full(f) { if (f.mx && now() - f.mxT < QUIET && !mine(f)) return f.mx; const l = new Set(live(f)); for (const id in f.d) if (f.d[id] >= base(f.b) * SHARE) l.add(id); return Math.round(base(f.b) * (1 + MORE * Math.max(0, Math.min(7, l.size - 1)))); }
  const done = f => Object.values(f.d).reduce((a, v) => a + v, 0), left = f => Math.max(0, Math.round(full(f) - done(f)));
  const make = (b, id) => F[b] = { b, id, d: {}, seen: {}, who: {}, q: 0, zs: [], end: 0, told: 0, born: now(), tg: null };
  function forget(b) { const f = F[b]; if (!f) return; over.set(f.id, now()); if (over.size > 40) over.delete(over.keys().next().value); delete F[b]; const e = ents[b]; e.raid = null; if (on !== b && !(e.dead > 0)) { e.hp = base(b); e.fight = 0; } }

  // ---- what you do ----
  function join(e) {      // called while you are fighting a boss
    const b = e.m.id; if (on === b) return; if (on) leave(); on = b; const f = F[b] && !F[b].end ? F[b] : make(b, rid()); f.d[me()] = f.d[me()] || 0; e.raid = f; sync(f); const n = live(f).length - 1; if (n > 0) UI.toast('You join the fight', e.m.col2, n === 1 ? `Together with ${f.who[live(f).find(i => i !== me())] || 'a friend'}` : `With ${n} others`); f.told = 0; tick0 = 9;
  }
  function leave() { if (!on) return; const f = F[on]; on = null; if (!f) return; tell(f, 0); if (!live(f).length) forget(f.b); }
  function hit(e, d) { join(e); const f = F[e.m.id]; f.d[me()] += d; sync(f); tick0 = Math.max(tick0, .2); }
  function sync(f) { const e = ents[f.b]; if (e.dead > 0) return; e.hp = f.end ? 0 : left(f); e.top = full(f); }

  // the boss falls: you get your share when you did your part. own = your own blow
  function fall(f, own) {
    if (f.end) return; f.end = now(); const e = ents[f.b], part = on === f.b && f.d[me()] >= base(f.b) * SHARE, crew = names(f); tell(f, 1); const was = on === f.b; if (was) on = null; if (own) return crew;
    if (part) Play.fallen(e, crew); else { e.hp = 0; e.dead = e.delve ? 1e9 : 90; e.fall = 2.4; e.fight = 0; if (was) { Play.stop(); UI.log(`${e.m.name} falls. You came just too late to earn a share.`); } } return crew;
  }

  // ---- what travels ----
  const r1 = v => Math.round(v * 10) / 10, online = () => bus() && typeof Net !== 'undefined' && Net.state === 'on';
  function tell(f, up) {
    if (!online() || !Render.players.length) return; const e = ents[f.b], d = {}; for (const id in f.d) d[id] = Math.round(f.d[id]);
    const m = { v: 1, b: f.b, f: f.id, d, on: up && !f.end ? 1 : 0, n: Play.S.name, y: Party.pulling ? 1 : 0 }; if (f.end) m.e = 1; else if (up && mine(f)) m.h = { x: r1(e.px), z: r1(e.pz), w: Math.round((e.yaw || 0) * 100) / 100, m: full(f), t: f.tg, s: f.q, z: f.zs.map(z => [r1(z.x), r1(z.z), r1(z.r), r1(Math.max(.05, z.t))]) };
    bus().publish(CH, m, { qos: 0 });
  }
  function read(m) {
    if (!m || typeof m !== 'object' || m.v !== 1 || !Object.hasOwn(ents, m.b) || !ID.test(m.f) || !m.d || typeof m.d !== 'object') return null; const cap = base(m.b) * 6, d = {}; let i = 0;
    for (const id of Object.keys(m.d)) { if (++i > 12) break; const v = num(m.d[id], 0, cap); if (ID.test(id) && v !== null) d[id] = v; }
    const o = { b: m.b, f: m.f, d, on: !!m.on, e: !!m.e, y: m.y === 1, n: cleanName(m.n) }, h = m.h; if (h && typeof h === 'object') { const x = num(h.x, -2000, 2000), z = num(h.z, -2000, 2000), top = num(h.m, base(m.b), cap); if (x !== null && z !== null && top !== null) o.h = { x, z, w: num(h.w, -99, 99) || 0, m: top, t: typeof h.t === 'string' && ID.test(h.t) ? h.t : null, s: num(h.s, 0, 1e6) || 0, z: (Array.isArray(h.z) ? h.z : []).slice(0, 10).map(q => Array.isArray(q) ? [num(q[0], -2000, 2000), num(q[1], -2000, 2000), num(q[2], .5, 7), num(q[3], .05, 5)] : [null]).filter(q => q.length === 4 && q.every(v => v !== null)) }; }
    return o;
  }
  function hear(peer, raw) {
    if (peer === me() || !ID.test(peer)) return; const m = read(raw), p = who(peer); if (!m || !p) return; const e = ents[m.b], b = m.b; if (e.delve && (!Party.has(peer) || e.dead > 0)) return; if (dist(e, p.p.x, p.p.z) > NEAR || over.has(m.f)) return;
    let f = F[b]; if (f && f.end && f.id !== m.f) { over.set(f.id, now()); f = null; } if (!f) { if (!m.on) return; f = make(b, m.f); if (e.dead > 0) { e.dead = 0; e.fall = 0; e.px = e.hx; e.pz = e.hz; } e.raid = f; }
    if (m.f < f.id) f.id = m.f;      // two people began at the same moment: the lowest name wins, and both accounts are added together
    for (const id in m.d) if (id !== me()) f.d[id] = Math.max(f.d[id] || 0, m.d[id]); f.who[peer] = m.n || p.p.n; if (f.end) return;
    (f.pull = f.pull || {})[peer] = m.y && m.on; if (m.on) { if (!f.seen[peer] && on === b) UI.log(`${f.who[peer]} joins the fight.`, 'folk'); f.seen[peer] = now(); } else if (f.seen[peer]) { delete f.seen[peer]; if (on === b && !m.e) UI.log(`${f.who[peer]} has left the fight.`, 'folk'); }
    if (m.h && host(f) === peer) { f.mx = m.h.m; f.mxT = now(); f.h = m.h; f.hT = now(); f.tg = m.h.t; if (m.h.s !== f.hs) { f.hs = m.h.s; if (m.h.z.length) Play.warned(e, m.h.z); } }
    if (!f.shout && !on && dist(e, Play.P.x, Play.P.z) > 30) { f.shout = 1; UI.log(`${f.who[peer]} is fighting ${e.m.name}. Walk there to help.`, 'folk'); }
    if (m.e && done(f) >= full(f) * .5) { fall(f); return; } sync(f); if (e.hp <= 0 && on === b) fall(f);
  }

  // ---- every frame ----
  function step(dt) {
    clock += dt; if (!sub && bus() && bus().subscribe) { sub = true; bus().subscribe(CH, hear); }
    for (const b in F) { const f = F[b]; if (f.end) { if (now() - f.end < 3000 && clock - (f.last || 0) > .6) { f.last = clock; tell(f, 1); } else if (now() - f.end > 60000) forget(b); continue; } if (!live(f).length && on !== b) { if (now() - f.born > QUIET) forget(b); } }
    for (const b in F) for (const id in F[b].seen) if (now() - F[b].seen[id] > QUIET) { delete F[b].seen[id]; if (on === b && !F[b].end) UI.log(`${F[b].who[id] || 'A friend'} has left the fight.`, 'folk'); }
    const f = on && F[on]; if (!f || f.end) return; sync(f); if (ents[on].hp <= 0) return void fall(f);
    // alone with the boss: now and then a sign to the others that you are here. With company: four times a second
    const company = live(f).length > 1 || Render.players.some(p => dist(ents[on], p.px, p.pz) < NEAR); tick0 += dt; if (tick0 > (company ? .25 : 4)) { tick0 = 0; tell(f, 1); }
    if (mine(f)) { f.turn = (f.turn || 0) - dt; const l = live(f).filter(id => id === me() || who(id) && dist(ents[on], who(id).px, who(id).pz) < 16); const g = l.find(id => id === me() ? Party.pulling : f.pull && f.pull[id]); if (g) { f.tg = g; f.turn = 3; } else if (f.turn <= 0 || !l.includes(f.tg)) { f.turn = 7 + Math.random() * 4; f.tg = l[Math.floor(Math.random() * l.length)] || me(); } }
  }
  // the boss is moved by somebody else: follow what the host says. True when that is so
  function follow(e, dt) {
    const f = F[e.m.id]; if (!f || f.end) return false; if (mine(f)) return false; if (!f.h || now() - f.hT > QUIET) return on === e.m.id ? false : live(f).length > 0; const k = Math.min(1, dt * 7), dx = f.h.x - e.px, dz = f.h.z - e.pz; e.moving = Math.hypot(dx, dz) > .25; e.px += dx * k; e.pz += dz * k; e.yaw = f.h.w; e.fight = 5; return true;
  }
  // who the boss is after: {x, z}, and whether that is you
  function aim(e) { const f = F[e.m.id], P = Play.P; if (!f || f.end || !f.tg || f.tg === me()) return { x: P.x, z: P.z, me: true }; const p = who(f.tg); return p ? { x: p.px, z: p.pz, me: false } : { x: P.x, z: P.z, me: mine(f) }; }
  // the host has marked the ground: tell the others at once
  function marked(e, zs) { const f = F[e.m.id]; if (!f || f.end || on !== f.b) return; f.q++; f.zs = zs; tick0 = 9; }
  // the names beside the health bar
  function crew(e) { const f = F[e.m.id]; if (!f || f.end) return null; const l = live(f), sum = Math.max(1, done(f)); if (l.length < 2) return null; return l.map(id => ({ n: id === me() ? 'You' : f.who[id] || '?', p: Math.round((f.d[id] || 0) / sum * 100) })).sort((a, b) => b.p - a.p); }
  return { host: b => F[b] ? host(F[b]) : null, join, leave, hit, fall: e => { const f = F[e.m.id]; return f ? fall(f, true) || [] : []; }, step, follow, aim, marked, crew, top: e => F[e.m.id] ? full(F[e.m.id]) : base(e.m.id), get on() { return on; }, busy: e => { const f = F[e.m.id]; return !!f && !f.end && live(f).length > 0; }, F, hear, read };
})();
