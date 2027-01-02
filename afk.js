// People who closed the game stay in the world: their character works on by itself, so the others see it at work, marked "Idle".
// There is no server. While you play, a small note lies ready at the broker (a kept message under your own sign, the same sign that friends
// know you by): what you look like, where you stand, which job you left running and how long it will last. The others show the note
// only while you are not here yourself. Nothing that arrives is trusted: Net.read and job() keep what they know.
const Afk = (() => {
  const bus = () => window.ShardsBus, DAYS = 14, MAX = 60, CAP = 12 * 3600, KEEP = 'shards-idle-afk', L = Render.idlers, notes = new Map();
  const own = (o, k) => typeof k === 'string' && Object.hasOwn(o, k), on = () => bus() && Net.state === 'on';
  const GOT = { ore: 'mine', tree: 'chop', fish: 'fish', herb: 'pluck', crop: 'pluck' }, TOOL = { ore: 'pick', tree: 'axe', fish: 'rod' }, HOLD = { forge: 'hammer', work: 'saw', range: 'ladle', lab: 'pestle' };
  function job(j) {
    if (!j || typeof j !== 'object') return null;
    if (j.k === 'gather') return own(GATHER, j.kind) && Number.isInteger(j.t) && ladder(j.kind)[j.t] ? { k: 'gather', kind: j.kind, t: j.t } : null;
    if (j.k === 'craft') return own(RECIPES, j.id) ? { k: 'craft', id: j.id } : null;
    return j.k === 'fight' && own(MOB, j.id) && !MOB[j.id].manual ? { k: 'fight', id: j.id } : null;
  }
  const thing = j => itemName((GATHER[j.kind].item || j.kind) + j.t), ing = v => (/[^e]e$/.test(v) ? v.slice(0, -1) : v) + 'ing';
  const words = j => j.k === 'gather' ? `${{ ore: 'Mining', tree: 'Chopping', fish: 'Fishing for', herb: 'Picking', crop: 'Gathering' }[j.kind]} ${thing(j)}` : j.k === 'fight' ? `Fighting ${MOB[j.id].name}` : `${ing(RECIPES[j.id].verb)} ${itemName(j.id)}`;
  const ago = s => s < 90 ? 'just now' : s < 5400 ? `${Math.round(s / 60)} min ago` : s < 129600 ? `${Math.round(s / 3600)} h ago` : `${Math.round(s / 86400)} days ago`;

  // Somebody who came, did nothing and left again (the test devices of the app store do that) is not worth a note: no work going on and hardly
  // a level more than on the first day. While they are here they are shown like everybody else.
  const START = Core.total(Core.fresh()), nobody = (p, j) => p.tl - START < (j ? 2 : 6);

  // ---- your own note ----
  let spot = null, sent = '', at = 0, sure = null, next = 0; const key = S => S.task ? JSON.stringify([S.task.k, S.task.kind, S.task.t, S.task.id]) : '';
  // called every frame: remembers where you really stood at work, not where you happened to walk
  function note(S, P, tool) {
    const k = key(S); if (k && P.act !== 'walk' && P.act !== 'idle' && P.target !== undefined && !P.trip) { if (!spot || spot.k !== k || Math.hypot(spot.x - P.x, spot.z - P.z) > .3 || spot.t !== tool) spot = { k, x: P.x, z: P.z, w: P.yaw, t: tool, a: S.task.k === 'fight' ? 'fight' : P.act }; else spot.w = P.yaw; }
  }
  // closed before the character got there: the nearest place where this work is done
  function place(S, P) {
    const T = S.task, near = l => { let b = null, n = 1e9; for (const e of l) { const q = Math.hypot((e.hx ?? e.x) - P.x, (e.hz ?? e.z) - P.z); if (q < n) { n = q; b = e; } } return b; };
    const e = near(World.ents.filter(e => T.k === 'gather' ? e.type === 'node' && e.kind === T.kind && e.t === T.t : T.k === 'fight' ? e.type === 'mob' && e.m.id === T.id : e.type === 'station' && e.st === RECIPES[T.id].at)); if (!e) return null;
    const ex = e.hx ?? e.x, ez = e.hz ?? e.z, [x, z] = e.front ? e.front : World.nearestFree(ex + Math.sign(P.x - ex) * 1.2, ez + Math.sign(P.z - ez) * 1.2); return { x, z, w: Math.atan2(ex - x, ez - z), a: T.k === 'gather' ? GOT[T.kind] : T.k === 'fight' ? 'fight' : 'craft', t: T.k === 'gather' ? TOOL[T.kind] || null : T.k === 'fight' ? Core.arm(S) : HOLD[RECIPES[T.id].at] || null };
  }
  // how long the job goes on without you: played ahead on a copy, with the same rules as when you come back
  function lasts(S) { const k = key(S); if (!k) return 0; if (sure && sure.k === k && performance.now() - sure.at < 240000) return Math.max(0, sure.s); let s = CAP; try { const c = JSON.parse(JSON.stringify(S)), ev = Core.offline(c, CAP); s = Math.round(ev.used ?? CAP); } catch (e) { } sure = { k, s, at: performance.now() }; return s; }
  function make(S, P) {
    const r = v => Math.round(v * 10) / 10, k = key(S), w = k ? spot && spot.k === k ? spot : place(S, P) : null, q = Net.tell(S, P, w ? w.t : null); delete q.m; delete q.s;
    Object.assign(q, w ? { x: r(w.x), z: r(w.z), w: r(w.w), a: w.a } : { a: 'idle' }); q.j = w ? S.task.k === 'gather' ? { k: 'gather', kind: S.task.kind, t: S.task.t } : { k: S.task.k, id: S.task.id } : undefined; if (q.j) q.d = lasts(S); return q;
  }
  function send(force) {
    const S = Play.S; if (!S || !on() || !S.made || !S.name || Play.paused) return; const id = Visit.sign(), q = make(S, Play.P);
    if (nobody(q, q.j)) return; let was = null; try { was = localStorage.getItem(KEEP); if (was !== id) localStorage.setItem(KEEP, id); } catch (e) { } if (was && was !== id) bus().publish('idle', null, { retain: true, as: was });
    const j = JSON.stringify(q); if (!force && j === sent && Date.now() - at < 120000) return; sent = j; at = Date.now(); bus().publish('idle', { t: at, p: q }, { retain: true, as: id });
  }
  const wipe = () => { if (on()) bus().publish('idle', null, { retain: true, as: Visit.sign() }); };

  // ---- the notes of the others ----
  // Somebody with an older game (before 0.36) leaves no note. Then we write down ourselves what we last saw them do, for a day.
  // i = a game that looks after its own note; whoever took their note away themselves is left alone
  const LAST = 'shards-idle-left', off = new Set(), low = n => String(n).toLowerCase(), DID = { mine: ['ore'], chop: ['tree'], fish: ['fish'], pluck: ['herb', 'crop'] };
  function guess(p) {
    const near = (f, n) => { let b = null; for (const e of World.ents) if (f(e)) { const q = Math.hypot((e.hx ?? e.x) - p.x, (e.hz ?? e.z) - p.z); if (q < n) { n = q; b = e; } } return b; };
    if (p.a === 'fight') { const e = near(e => e.type === 'mob' && !e.m.manual, 16); return e ? { k: 'fight', id: e.m.id } : null; }
    const e = near(e => e.type === 'node' && (own(DID, p.a) ? DID[p.a].includes(e.kind) : p.a !== 'craft'), own(DID, p.a) ? 8 : 5); return e ? { k: 'gather', kind: e.kind, t: e.t } : null;
  }
  const tagFor = p => { if (p.f) return p.f; let a = 5381, b = 52711; for (const c of low(p.n)) { a = (a * 33 ^ c.charCodeAt(0)) >>> 0; b = (b * 31 + c.charCodeAt(0)) >>> 0; } return (a.toString(16).padStart(8, '0') + b.toString(16).padStart(8, '0')).slice(0, 10); };
  const remember = () => { try { localStorage.setItem(LAST, JSON.stringify([...notes.values()].filter(n => n.seen).sort((a, b) => b.t - a.t).slice(0, 20).map(n => ({ t: n.t, j: n.j, p: { ...n.p, m: undefined } })))); } catch (e) { } };
  function put(p, j, t) { const id = tagFor(p), has = notes.get(id); if (off.has(id) || has && !has.seen || notes.size > 300 || Date.now() - t > 864e5) return; if (j && p.a === 'walk' || j && p.a === 'idle') p = { ...p, a: j.k === 'fight' ? 'fight' : GOT[j.kind], t: j.k === 'fight' ? p.t : TOOL[j.kind] || null }; notes.set(id, { id, p: { ...p, f: id }, j, u: j ? CAP : 0, t, seen: true }); }
  function left(p) { if (!p || p.i || nobody(p, null)) return; put(p, guess(p), Date.now()); remember(); }
  try { for (const n of JSON.parse(localStorage.getItem(LAST)) || []) { const p = n && Net.read(n.p); if (p && Number.isFinite(n.t) && n.t <= Date.now()) put(p, job(n.j), n.t); } } catch (e) { }
  const SIGN = /^[0-9a-f]{10}$/;
  function heard(id, m) {
    if (!SIGN.test(id)) return; if (!m) { off.add(id); return void notes.delete(id); } off.delete(id); const p = m.p && Net.read(m.p); if (!p || !Number.isFinite(m.t)) return; const age = (Date.now() - m.t) / 1000; if (age > DAYS * 86400) return void notes.delete(id);
    p.f = id; const j = job(m.p.j), u = j && Number.isFinite(m.p.d) ? Math.min(CAP, Math.max(0, m.p.d)) : 0; if (notes.size > 300 && !notes.has(id)) return; notes.set(id, { id, p, j, u, t: Math.min(m.t, Date.now()) });
  }
  function drop(e) { Render.dropPlayer(e); const i = L.indexOf(e); if (i >= 0) L.splice(i, 1); }
  // who is shown: everybody with a note who is not here now. A note is set aside a little while after connecting, until we know who is here
  let up = 0;
  function sort() {
    if (!on()) { up = 0; return; } const now = Date.now(); if (!up) up = now; if (now - up < 4500) return; const live = new Set(Render.players.map(e => e.p.f)), me = Visit.mine(), names = new Set([...Render.players.map(e => low(e.p.n)), ...[...notes.values()].filter(n => !n.seen).map(n => low(n.p.n))]), out = n => typeof Store !== 'undefined' && Store.isBlocked && Store.isBlocked(n.id, n.p.n, n.id), l = [...notes.values()].filter(n => n.id !== me && !nobody(n.p, n.j) && !live.has(n.id) && !(n.seen && (names.has(low(n.p.n)) || out(n))) && now - n.t < DAYS * 864e5).sort((a, b) => b.t - a.t).slice(0, MAX), ids = new Set(l.map(n => n.id));
    for (const e of L.slice()) if (!ids.has(e.id)) drop(e);
    for (const n of l) {
      let e = L.find(e => e.id === n.id); if (!e) L.push(e = { type: 'idler', id: n.id, h: 1.9, rad: .75, reach: 2, swing: 0, beat: Math.random() * 2, moving: false, yaw: n.p.w }); const busy = !!n.j && (now - n.t) / 1000 < n.u;
      e.n = n; e.busy = busy; e.p = { ...n.p, a: busy ? n.p.a : 'idle', t: busy ? n.p.t : null }; e.say = busy ? SAYS[e.leg] || words(n.j) : 'Resting'; e.wear = worn(e); if (!busy) { e.leg = ''; e.yaw = n.p.w; } else if (!n.way) e.yaw = n.p.w; if (e.px === undefined) { e.px = n.p.x; e.pz = n.p.z; }
    }
  }
  // ---- the round they make: from rock to rock, with a full bag to the bank, and back to work. Everybody who looks sees the same round,
  // because it follows from the note and the clock alone. A round is a list of legs: [seconds, points to walk or null, x, z, yaw, what]
  const SPEED = 4.4, WORK = 17, BANKS = World.ents.filter(e => e.st === 'bank' && !e.zone && !World.zoneAt(e.x, e.z)); let asked = 0;
  function route(n) {
    const j = n.j, home = [Math.round(n.p.x), Math.round(n.p.z)], legs = [], far = j.k === 'fight' && /^(bow|long|cross|staff|life)$/.test(n.p.t) ? 5 : 1.6; if (World.zoneAt(...home) || j.k === 'craft') return null; let len = 0;
    const stops = [[n.p.x, n.p.z, n.p.w]], list = World.ents.filter(e => (j.k === 'fight' ? e.type === 'mob' && e.m.id === j.id : e.type === 'node' && e.kind === j.kind && e.t === j.t) && Math.abs((e.hx ?? e.x) - home[0]) < 13 && Math.abs((e.hz ?? e.z) - home[1]) < 13).sort((a, b) => a.i - b.i);
    for (const e of list) { if (stops.length > 4) break; const X = e.hx ?? e.x, Z = e.hz ?? e.z, d = Math.hypot(home[0] - X, home[1] - Z) || 1, [x, z] = World.nearestFree(X + (home[0] - X) / d * far, Z + (home[1] - Z) / d * far); if (Math.hypot(x - X, z - Z) < far + 1.5 && stops.every(q => Math.hypot(q[0] - x, q[1] - z) > 2.5)) stops.push([x, z, Math.atan2(X - x, Z - z)]); }
    const walk = (a, b, what) => { const l = World.path(Math.round(a[0]), Math.round(a[1]), Math.round(b[0]), Math.round(b[1])); if (!l.ok) return false; const P = [[a[0], a[1]], ...l, [b[0], b[1]]]; let d = 0; for (let i = 1; i < P.length; i++) { d += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); P[i] = [P[i][0], P[i][1], d]; } P[0] = [a[0], a[1], 0]; if (d < .2) return true; legs.push([d / SPEED, P, 0, 0, 0, what]); len += d / SPEED; return true; };
    let at = stops[0]; for (let q = 0; q < 6; q++) { const b = stops[q % stops.length]; if (q && !walk(at, b, 'on')) continue; at = b; legs.push([WORK + (q * 7 + home[0] & 7), null, ...b, 'work']); len += legs[legs.length - 1][0]; }
    const B = BANKS.reduce((a, b) => Math.hypot(a.x - home[0], a.z - home[1]) < Math.hypot(b.x - home[0], b.z - home[1]) ? a : b), door = B.front || World.nearestFree(B.x + Math.sign(home[0] - B.x) * 2, B.z + Math.sign(home[1] - B.z) * 2);
    if (walk(at, door, 'bank')) { legs.push([4, null, ...door, Math.atan2(B.x - door[0], B.z - door[1]), 'there']); len += 4; if (!walk(door, stops[0], 'back')) return null; } else if (at !== stops[0]) walk(at, stops[0], 'on');
    return legs.length > 1 ? { legs, len } : null;
  }
  const SAYS = { bank: 'Walking to the bank', there: 'At the bank', back: 'Walking back to work' };
  // where somebody is on the round right now. The way is looked up once, one person at a time
  function follow(e) {
    const n = e.n; if (n.way === undefined) { if (performance.now() - asked < 400) return; asked = performance.now(); try { n.way = route(n); } catch (q) { n.way = null; } } const w = n.way; if (!w) return;
    let s = (Date.now() - n.t) / 1000 % w.len, g = w.legs[0]; for (g of w.legs) { if (s < g[0]) break; s -= g[0]; } const P = g[1], was = e.leg; e.leg = g[5];
    if (P) { const d = Math.min(s * SPEED, P[P.length - 1][2]); let i = 1; while (i < P.length - 1 && P[i][2] < d) i++; const a = P[i - 1], b = P[i], k = b[2] > a[2] ? (d - a[2]) / (b[2] - a[2]) : 1; e.px = a[0] + (b[0] - a[0]) * k; e.pz = a[1] + (b[1] - a[1]) * k; if (b[2] > a[2]) e.yaw = Math.atan2(b[0] - a[0], b[1] - a[1]); e.moving = true; e.p.a = 'walk'; }
    else { e.px = g[2]; e.pz = g[3]; if (e.moving || e.p.a !== 'fight') e.yaw = g[4]; e.moving = false; e.p.a = g[5] === 'there' ? 'idle' : n.p.a; }
    if (was !== e.leg) { e.say = SAYS[e.leg] || words(n.j); e.wear = worn(e); }
  }
  const worn = e => JSON.stringify([e.n.p.n, e.n.p.l, e.n.p.o, e.n.p.g, e.n.p.c, e.n.p.u, e.n.p.y, Treasure.seen(e.n.p.x2, e.id), e.say]);
  function frame(dt) {
    for (const e of L) {
      e.moving = e.busy && e.moving; if (!e.busy || !e.n.way) { e.px = e.p.x; e.pz = e.p.z; } if (e.busy) follow(e); if (Visit.hide(e)) { e.px = e.pz = 1e6; continue; } if (e.swing > 0) e.swing -= dt * 2.6; if (!e.busy || e.p.a !== 'fight' || Math.abs(e.px - Play.P.x) > 60 || Math.abs(e.pz - Play.P.z) > 60) continue;
      if ((e.beat -= dt) <= 0) { e.beat = 2.4; let b = null, n = 7; for (const o of World.ents) if (o.type === 'mob' && o.m.id === e.n.j.id && !(o.dead > 0)) { const q = Math.hypot(o.px - e.px, o.pz - e.pz); if (q < n) { n = q; b = o; } } if (b) e.yaw = Math.atan2(b.px - e.px, b.pz - e.pz); e.swing = 1; }
    }
  }
  if (bus()) { bus().subscribe('idle', heard); setInterval(sort, 1000); let told = '', tick = 0; setInterval(() => { const S = Play.S; if (!S || !on()) return; const k = key(S) + (spot && spot.k === key(S) ? '+' : ''); if (k !== told || ++tick >= 10) { told = k; tick = 0; send(); } }, 1500);      // a phone can close the game without a word, so a new job is told at once
     document.addEventListener('visibilitychange', () => { if (document.hidden) { sure = null; send(true); } }); addEventListener('pagehide', () => send(true)); document.addEventListener('change', e => { if (e.target.id === 'o-online' && !e.target.checked) wipe(); }); }

  // ---- windows ----
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]), B = (act, txt, ok = true) => `<button class="b" data-act="${act}" ${ok ? '' : 'disabled'}>${txt}</button>`, land = e => TIERS[TIER_OF[World.regionAt(...World.above(Math.round(e.p.x), Math.round(e.p.z)))]].place, line = e => `<i class="idle">Idle</i> · ${esc(e.say)}`, when = e => `Here ${ago((Date.now() - e.n.t) / 1000)}`;
  const css = document.createElement('style'); css.textContent = '.idle{font-style:normal;color:#e2c27a;font-weight:700}'; document.head.append(css);
  const online = UI.WIN.online; UI.WIN.online = s => { const [t, h] = online(s), i = h.lastIndexOf('<p class="btns">'), l = L.length ? `<h3>Idle</h3><p class="note">They closed the game. Their characters work on.</p>${L.map(e => `<div class="row"><i class="dotc" style="background:#6a6f8e"></i><div><b>${esc(e.p.n)}</b><small>${line(e)}<br>Level ${e.p.l} · ${land(e)} · ${when(e)}${e.n.seen ? '<br>Plays an older version' : ''}</small></div>${B('iwalk:' + e.id, 'Walk to', !Visit.hide({ px: e.p.x, pz: e.p.z, p: e.p }))}</div>`).join('')}` : ''; return [t, h.slice(0, i) + l + h.slice(i)]; };
  UI.WIN.idler = (s, id) => { const e = L.find(e => e.id === id); if (!e) return ['Gone', '<p class="note">This player is not idle any more.</p>']; const f = Visit.friend(id); return [esc(e.p.n), `<p class="note">${line(e)}</p><p class="note">Combat level ${e.p.l}, total level ${e.p.tl}. ${when(e)}.</p>${f ? `<p class="btns">${B('vgo:' + f[0], 'Visit the village', !!Visit.copies[f[0]])}</p>` : ''}`]; };
  UI.ACT.iwalk = id => { const e = L.find(e => e.id === id); if (e && Math.abs(e.px) < 1e5) { Play.walk(...World.nearestFree(e.px, e.pz)); UI.close(); } };
  return { nobody, route, note, make, send, frame, heard, left, words, job, lasts, wipe, get notes() { return notes; } };
})();
