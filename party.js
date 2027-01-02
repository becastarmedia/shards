// A party: up to four players who travel together. There is no server, so the leader's game keeps the list of who is in it.
// When the leader falls silent the next one takes over by itself. What a party does:
// - everybody sees the health of the others, in a small list at the left
// - ordinary enemies are shared: whoever hits the same one sees the same health, and everybody who did their part gets loot of their own
// - one game moves such an enemy (the lowest id of those who fight it) and decides who it goes for. A Warhammer or a shield draws it,
//   a Life Staff mends the others
// - a little extra XP close together, and work orders to do as a group
// Working side by side goes faster too, with anybody, also without a party.
// Nothing that arrives is trusted: read() keeps known fields only, and only members of the party are listened to.
const Party = (() => {
  const MAX = 4, CH = 'party', GONE = 45000, AWAY = 6000, QUIET = 2600, NEAR = 45, PART = .1, ID = /^[a-z0-9]{4,20}$/, HELP = .1, MORE = .05;
  const bus = () => window.ShardsBus, me = () => bus() ? bus().me : 'me', now = () => performance.now(), rid = () => Math.random().toString(36).slice(2, 10).padEnd(6, '0'), num = (v, a, b) => Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : null;
  const who = id => Render.players.find(e => e.id === id), esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]), online = () => bus() && Net.state === 'on', S = () => Play.S, P = () => Play.P;
  const mobs = World.ents.filter(e => e.type === 'mob'), noOf = new Map(mobs.map((e, i) => [e, i])), top = e => Core.mobStats(e.m).hp;
  // G = the party you are in: { id, lead, turn, m: { id: member } }, without yourself in m
  let G = null, sub = false, t = 0, soon = false, pull = 0, asks = {}, asked = {}, past = {}, given = {}, heard = {}, J = null, doneJ = new Set(), list = '';
  const fights = new Map(), over = new Map();
  const size = () => G ? 1 + Object.keys(G.m).length : 1, has = id => !!(G && G.m[id]), lead = () => G && G.lead === me(), fresh = m => now() - m.seen < AWAY, full = () => size() >= MAX;
  // members close by, in the same cave or house
  const close = (r = NEAR) => G ? Object.keys(G.m).filter(id => { const e = who(id); return e && fresh(G.m[id]) && Math.hypot(e.px - P().x, e.pz - P().z) < r; }) : [];
  const role = () => { const s = S(), k = Core.arm(s); return k === 'life' ? 2 : k === 'maul' || Core.mode(s) === 'sword' && !ARMS[k].two && s.gear.shield != null ? 1 : 0; };
  const post = m => { if (online()) bus().publish(CH, { v: 1, n: S().name, ...m }, { qos: 0 }); };
  const say = (x, c = 'folk') => UI.log(x, c), nameOf = id => G && G.m[id] && G.m[id].n || who(id) && who(id).p.n || 'A friend';

  // ---- joining and leaving ----
  function open() { if (!G) { G = { id: rid(), lead: me(), turn: 0, m: {}, at: now() }; past = {}; } return G; }
  function invite(id) { if (!online() || has(id)) return; if (G && !lead()) return say(`Only ${nameOf(G.lead)} can invite, as leader of the party.`); if (full()) return say('The party is full.'); open(); asked[id] = now(); post({ k: 'ask', to: id, g: G.id }); say(`You invited ${nameOf(id)} to your party.`); draw(); }
  function accept(id) { const a = asks[id]; delete asks[id]; if (!a || !online()) return draw(); if (G && size() > 1) leave(); G = { id: a.g, lead: id, turn: 0, m: { [id]: blank(a.n) }, at: now() }; past = {}; J = null; post({ k: 'yes', to: id, g: a.g }); Sound.play('level'); UI.toast('You joined the party', '#8dffa8', `Led by ${a.n}`); redress(); soon = true; draw(); }
  const refuse = id => { const a = asks[id]; delete asks[id]; if (a) post({ k: 'no', to: id, g: a.g }); draw(); };
  const blank = n => ({ n, hp: 1, mx: 1, lv: 1, r: 0, w: [1, 1, 1], pull: 0, seen: now() });
  function redress() { for (const e of Render.players) e.wear = e.wear + ' '; }
  function drop(id, text) { if (!has(id)) return; say(text || `${nameOf(id)} has left the party.`); delete G.m[id]; if (G.lead === id) heir(); for (const a of fights.values()) delete a.seen[id]; if (!Object.keys(G.m).length && !lead()) G.lead = me(); redress(); draw(); }
  function heir() { G.turn++; G.lead = [me(), ...Object.keys(G.m).filter(id => now() - G.m[id].seen < GONE)].sort()[0]; if (lead() && size() > 1) say('You lead the party now.'); }
  function leave() { if (!G) return; post({ k: 'bye', g: G.id }); if (size() > 1) say('You left the party.'); end(); }
  function end() { G = null; J = null; asked = {}; past = {}; Core.more = 0; fights.clear(); redress(); draw(); }
  function kick(id) { if (!lead() || !has(id)) return; post({ k: 'out', to: id, g: G.id }); delete past[id]; drop(id, `${nameOf(id)} is no longer in the party.`); }

  // ---- what travels ----
  const r1 = v => Math.round(v * 10) / 10;
  function tell() {
    const s = S(), f = []; for (const [e, a] of fights) { if (!(a.d[me()] > 0)) continue; const q = [noOf.get(e), e.m.id, a.life, Math.round(a.d[me()]), a.end ? 1 : 0]; if (!a.end && host(a) === me()) q.push(r1(e.px), r1(e.pz), r1(e.yaw || 0), a.tg || me()); f.push(q); }
    post({ k: 's', g: G.id, l: G.lead, u: G.turn, m: [me(), ...Object.keys(G.m)], h: Math.max(0, Math.round(s.hp)), x: Core.maxHp(s), c: Core.combat(s), r: role(), w: [Core.lv(s, 'woodcutting'), Core.lv(s, 'mining'), Core.lv(s, 'fishing')], y: r1(Math.max(0, (pull - now()) / 1000)), f: f.slice(0, 8), a: given, j: J && { i: J.id, k: J.k, t: J.t, n: J.n, p: J.p, d: J.d[me()] || 0 }, e: typeof Delve === 'undefined' ? undefined : Delve.told() });
  }
  function read(m) {
    if (!m || typeof m !== 'object' || m.v !== 1 || !/^(ask|yes|no|full|bye|out|s|h)$/.test(m.k) || typeof m.g !== 'string' || !ID.test(m.g)) return null; const o = { k: m.k, g: m.g, n: cleanName(m.n), to: typeof m.to === 'string' && ID.test(m.to) ? m.to : null }; if (o.n.length < 2) return null; if (m.k !== 's') return o;
    o.l = typeof m.l === 'string' && ID.test(m.l) ? m.l : null; o.u = num(m.u, 0, 1e4) || 0; o.m = (Array.isArray(m.m) ? m.m : []).filter(i => typeof i === 'string' && ID.test(i)).slice(0, MAX); o.x = Math.round(num(m.x, 1, 2000) || 1); o.h = Math.round(num(m.h, 0, o.x) || 0); o.c = Math.round(num(m.c, 1, 200) || 1); o.r = [0, 1, 2].includes(m.r) ? m.r : 0; o.y = num(m.y, 0, 8) || 0; o.w = [0, 1, 2].map(i => Math.round(num(m.w && m.w[i], 1, 99) || 1)); o.f = [];
    for (const q of (Array.isArray(m.f) ? m.f : []).slice(0, 8)) { if (!Array.isArray(q)) continue; const e = mobs[q[0]]; if (!e || e.m.id !== q[1] || e.m.manual || typeof q[2] !== 'string' || !ID.test(q[2])) continue; const d = num(q[3], 0, top(e) * 2), z = { e, life: q[2], d: d || 0, end: !!q[4] }, x = num(q[5], -2000, 2000), y = num(q[6], -2000, 2000); if (x !== null && y !== null) z.h = { x, z: y, w: num(q[7], -99, 99) || 0, tg: typeof q[8] === 'string' && ID.test(q[8]) ? q[8] : null }; o.f.push(z); }
    o.a = num(m.a && typeof m.a === 'object' && Object.hasOwn(m.a, me()) ? m.a[me()] : 0, 0, 1e9) || 0; const j = m.j; if (j && typeof j === 'object' && typeof j.i === 'string' && ID.test(j.i) && goal(j.k, j.t)) o.j = { id: j.i, k: j.k, t: j.t, n: Math.round(num(j.n, 1, 400) || 1), p: Math.round(num(j.p, 2, MAX) || 2), d: Math.round(num(j.d, 0, 400) || 0) }; if (typeof Delve !== 'undefined') o.e = Delve.read(m.e); return o;
  }
  function hear(peer, raw) {
    if (peer === me() || !ID.test(peer)) return; const m = read(raw); if (!m) return;
    if (m.k === 'ask') { if (m.to !== me() || !who(peer)) return; if (G && size() > 1) return post({ k: 'no', to: peer, g: m.g }); asks[peer] = { g: m.g, n: who(peer).p.n, t: now() }; Sound.play('talk'); say(`${who(peer).p.n} invites you to a party.`); return draw(); }
    if (!G || m.g !== G.id) return;
    if (m.k === 'yes') { if (m.to !== me() || !lead() || !(now() - asked[peer] < 90000) || has(peer)) return; if (full()) return post({ k: 'full', to: peer, g: G.id }); delete asked[peer]; join(peer, m.n); soon = true; return; }
    if (m.k === 'no') { if (m.to === me() && asked[peer]) { delete asked[peer]; say(`${nameOf(peer)} does not want to join now.`); draw(); } return; }
    if (m.k === 'full' || m.k === 'out') { if (m.to === me() && peer === G.lead) { say(m.k === 'full' ? 'The party is full.' : 'You are no longer in the party.'); end(); } return; }
    if (m.k === 'bye') { delete past[peer]; return drop(peer); }
    if (!has(peer)) { if (m.k === 's' && lead() && past[peer] && !full()) join(peer, m.n); return; }
    const M = G.m[peer]; if (m.k === 'h') { if (now() - (heard[peer] || -1e9) < 9000 || !close(18).includes(peer)) return; heard[peer] = now(); return mend(Math.round(Core.maxHp(S()) * .3), M.n); }
    Object.assign(M, { n: m.n, hp: m.h, mx: m.x, lv: m.c, r: m.r, w: m.w, seen: now(), pull: m.y > 0 ? now() + m.y * 1000 : 0 });
    // the list of the leader counts. Two who both think they lead: the later change wins
    if (m.l && m.u > G.turn) { G.turn = m.u; G.lead = m.l; } if (peer === G.lead && !lead()) { for (const id of m.m) if (id !== me() && !has(id) && size() < MAX) join(id, who(id) ? who(id).p.n : 'A friend'); for (const id of Object.keys(G.m)) if (!m.m.includes(id)) drop(id); if (m.m.includes(me())) G.in = now(); else if (now() - (G.in || G.at) > 9000) { say('You are no longer in the party.'); return end(); } }
    if (M.a !== undefined && m.a > M.a) mend(Math.min(m.a - M.a, Math.round(Core.maxHp(S()) * .12)), ''); M.a = m.a; for (const q of m.f) fight(peer, q);
    if (m.j && !doneJ.has(m.j.id)) { if ((!J || J.id !== m.j.id) && peer === G.lead) { J = { ...m.j, d: {} }; say(`Work order: ${goal(J.k, J.t)[0]}, ${J.n} in all.`); } if (J && J.id === m.j.id) { J.d[peer] = Math.max(J.d[peer] || 0, m.j.d); check(); } } if (m.e && typeof Delve !== 'undefined') Delve.hear(peer, m.e);
  }
  function join(id, n) { G.m[id] = blank(n); past[id] = 1; delete asked[id]; say(`${n} is in the party.`, 'good'); Sound.play('level'); redress(); draw(); }
  function mend(h, from) { const s = S(), k = Math.min(h, Core.maxHp(s) - s.hp); if (!(k > 0) || s.hp <= 0) return; s.hp += k; UI.splat('+' + Math.round(k), P().x, World.heightAt(P().x, P().z) + 2.2, P().z, 'heal'); if (from) { say(`${from} heals you.`, 'good'); Spark.show('mend', P(), []); } UI.dirty(); }

  // ---- fighting the same enemy ----
  const live = a => { const l = Object.keys(a.seen).filter(id => now() - a.seen[id] < QUIET); if (now() - a.mine < 5000) l.push(me()); return l.sort(); }, host = a => live(a)[0] || null;
  function forget(e) { const a = fights.get(e); if (!a) return; over.set(a.life, 1); if (over.size > 80) over.delete(over.keys().next().value); fights.delete(e); }
  const make = (e, life) => { const a = { life, d: {}, seen: {}, mine: -1e9, tg: null, end: 0 }; fights.set(e, a); return a; };
  function hit(e, d) { if (!G || size() < 2 || e.m.still) return; let a = fights.get(e); if (a && a.end) { forget(e); a = null; } a = a || make(e, rid()); a.d[me()] = (a.d[me()] || 0) + d; a.mine = now(); soon = true; if (Core.arm(S()) === 'life' && d > 0) tend(Math.max(1, Math.round(d * .3))); }
  function fell(e) { const a = fights.get(e); if (!a || a.end) return []; a.end = now(); soon = true; return crew(a); }
  const crew = a => Object.keys(a.d).filter(id => id !== me() && a.d[id] > 0).map(nameOf);
  function fight(peer, q) {
    const { e } = q; if (over.has(q.life) || Math.hypot(e.px - P().x, e.pz - P().z) > 70 && Math.hypot(e.hx - P().x, e.hz - P().z) > 70) return; let a = fights.get(e); if (a && a.end) return;
    if (!a) { if (q.end || e.delve && e.dead > 0) return; a = make(e, q.life); if (e.dead > 0) { e.dead = 0; e.fall = 0; e.px = e.hx; e.pz = e.hz; e.hp = top(e); } } if (q.life < a.life) a.life = q.life; a.seen[peer] = now();
    const more = q.d - (a.d[peer] || 0); if (more > 0) { a.d[peer] = q.d; e.hp -= more; e.flinch = 1; UI.splat(Math.round(more), e.px, World.heightAt(e.px, e.pz) + e.h + .3, e.pz, 'ally'); } e.fight = Math.max(e.fight || 0, 5); if (q.h && host(a) === peer) { a.h = q.h; a.hT = now(); a.tg = q.h.tg; }
    if (q.end || e.hp <= 0) { a.end = now(); e.hp = 0; if ((a.d[me()] || 0) >= top(e) * PART) Play.fallen(e, crew(a)); else Play.gone(e); }
  }
  // an enemy that somebody else's game moves. True when that is so
  function follow(e, dt) { const a = G && fights.get(e); if (!a || a.end || host(a) === me() || !a.h || now() - a.hT > QUIET) return false; const k = Math.min(1, dt * 7), dx = a.h.x - e.px, dz = a.h.z - e.pz; e.moving = Math.hypot(dx, dz) > .25; e.px += dx * k; e.pz += dz * k; e.yaw = a.h.w; return true; }
  function aim(e) { const a = G && fights.get(e), q = P(); if (!a || a.end || !a.tg || a.tg === me()) return { x: q.x, z: q.z, me: true }; const p = who(a.tg); return p && live(a).includes(a.tg) ? { x: p.px, z: p.pz, me: false } : { x: q.x, z: q.z, me: true }; }
  const inIt = e => { const a = fights.get(e); return !a || P().mob === e || now() - a.mine < 5000; };
  // who an enemy goes for: whoever pulls it, else whoever hurts it most, where guardians weigh three times and healers half
  const weight = id => { const r = id === me() ? role() : has(id) ? G.m[id].r : 0; return r === 1 ? 3 : r === 2 ? .5 : 1; }, pulls = id => id === me() ? pull > now() : has(id) && G.m[id].pull > now();
  const guard = l => l.find(pulls) || null;
  function taunt() { pull = now() + 8000; soon = true; const n = [...fights.values()].filter(a => !a.end).length; if (G && size() > 1 || Raid.on) { UI.splat('Come at me!', P().x, World.heightAt(P().x, P().z) + 2.9, P().z, 'heal'); } return n; }

  // ---- healing others ----
  const hurtOne = r => close(r).map(id => G.m[id]).filter(m => m.hp > 0 && m.hp < m.mx).sort((a, b) => a.hp / a.mx - b.hp / b.mx)[0];
  function tend(n) { const m = hurtOne(16); if (!m) return; const id = Object.keys(G.m).find(i => G.m[i] === m), h = Math.min(n, m.mx - m.hp); given[id] = (given[id] || 0) + h; learn(h); const e = who(id); if (e) UI.splat('+' + h, e.px, World.heightAt(e.px, e.pz) + 2.2, e.pz, 'heal'); }
  const learn = h => { const ev = { quiet: 1 }; Core.addXp(S(), 'magic', h * 3, ev); UI.event(ev, S()); };
  function healAll() { const l = close(16); if (!l.length) return 0; post({ k: 'h', g: G.id }); let n = 0; for (const id of l) { const m = G.m[id], e = who(id), h = Math.min(Math.round(m.mx * .3), m.mx - m.hp); if (h > 0) { n += h; learn(h); } if (e) Spark.show('mend', { x: e.px, z: e.pz }, []); } return l.length; }

  // ---- working side by side: everybody who does the same work close by makes it a bit quicker, two people count ----
  const WORK = ['chop', 'mine', 'fish', 'pluck', 'craft']; let mates = 0, matesT = 0;
  const help = act => WORK.includes(act) && !document.hidden ? Math.min(2, Render.players.filter(e => e.p.a === act && !e.moving && Math.hypot(e.px - P().x, e.pz - P().z) < 9).length) : 0;

  // ---- work orders: a job for the whole party, everybody brings their part ----
  const KIND = { tree: ['woodcutting', 0], ore: ['mining', 1], fish: ['fishing', 2] };
  function goal(k, t) { if (k === 'kill') return typeof t === 'string' && Object.hasOwn(MOB, t) && !MOB[t].manual && !MOB[t].still && !MOB[t].party ? [`Defeat: ${MOB[t].name}`, null] : null; if (!Object.hasOwn(KIND, k) || !Number.isInteger(t) || !(k === 'ore' ? ORES : TIERS)[t]) return null; return [`Gather: ${itemName((GATHER[k].item || k) + t)}`, (GATHER[k].item || k) + t]; }
  const OPEN = mobs.filter(e => !e.m.manual && !e.m.still && !e.m.champ && !e.m.party && !World.zoneAt(e.hx, e.hz)).map(e => e.m);
  function offers() {
    const s = S(), M = Object.values(G.m), low = (i, k) => Math.min(Core.lv(s, k), ...M.map(m => m.w[i])), lvl = Math.min(Core.combat(s), ...M.map(m => m.lv)), best = (k, l) => { let b = 0; const n = (k === 'ore' ? ORES : TIERS).length; for (let i = 0; i < n; i++) if (reqOf(k, i) <= l && reqOf(k, i) >= reqOf(k, b)) b = i; return b; }, p = size();
    const near = OPEN.filter(m => m.lv <= lvl + 2).sort((a, b) => b.lv - a.lv)[0] || OPEN[0]; return [['tree', best('tree', low(0, 'woodcutting')), 15 * p], ['ore', best('ore', low(1, 'mining')), 15 * p], ['fish', best('fish', low(2, 'fishing')), 15 * p], ['kill', near.id, 8 * p]];
  }
  function start(i) { const o = lead() && size() > 1 && !J && offers()[i]; if (!o) return; J = { id: rid(), k: o[0], t: o[1], n: o[2], p: size(), d: {} }; say(`Work order: ${goal(J.k, J.t)[0]}, ${J.n} in all.`); Sound.play('level'); soon = true; draw(); }
  const sum = () => Object.values(J.d).reduce((a, v) => a + v, 0), share = () => Math.ceil(J.n / J.p * .25);
  function did(k, t, n = 1) { if (!J || J.k !== k || J.t !== t || document.hidden) return; J.d[me()] = (J.d[me()] || 0) + n; soon = true; check(); }
  function check() {
    draw(); if (sum() < J.n) return; const j = J, s = S(), ev = {}, mine = j.d[me()] || 0; doneJ.add(j.id); setTimeout(() => { if (J === j) { J = null; draw(); } }, 4000); if (j.paid) return; j.paid = 1; if (mine < share()) return say('The work order is done. You brought too little for a reward this time.');
    const part = j.n / j.p, k = j.k === 'kill' ? null : KIND[j.k][0], lv = k ? reqOf(j.k, j.t) : MOB[j.t].lv, coins = Math.round(part * (6 + lv * 1.4)); if (k) Core.addXp(s, k, part * nodeXp(j.k, j.t) * .4, ev); else { Core.addXp(s, s.style, part * top({ m: MOB[j.t] }) * 1.6, ev); Core.addXp(s, 'hitpoints', part * top({ m: MOB[j.t] }) * .7, ev); } s.coins += coins; ev.coins = coins; Core.count(s, 'order'); UI.event(ev, s); Sound.play('coin'); UI.toast('Work order done!', '#ffd23a', `${coins} coins and extra XP for everybody`); UI.dirty();
  }

  // ---- every frame ----
  function step(dt) {
    if (!sub && bus() && bus().subscribe) { sub = true; bus().subscribe(CH, hear); }
    if ((matesT -= dt) <= 0) { matesT = .5; mates = help(P().act); for (const id in asks) if (now() - asks[id].t > 60000 || !who(id)) { delete asks[id]; draw(); } }
    for (const [e, a] of fights) if (a.end ? now() - a.end > 2500 : e.dead > 0 || !(e.fight > 0) && !live(a).some(id => id !== me())) forget(e); if (!G) return void (Core.more = 0);
    const n = close().length; Core.more = document.hidden ? 0 : n * MORE;
    for (const id of Object.keys(G.m)) if (now() - G.m[id].seen > GONE) { if (lead()) drop(id); else if (id === G.lead) drop(id, `${nameOf(id)} is away.`); } if (size() < 2 && !Object.keys(asked).some(i => now() - asked[i] < 90000) && now() - G.at > 5000) return end();
    for (const [e, a] of fights) { if (a.end || host(a) !== me()) continue; if (!((a.w = (a.w || 0) - dt) > 0)) { a.w = .5; const l = live(a), g = guard(l); a.tg = g || l.reduce((x, y) => (a.d[x] || 0) * weight(x) >= (a.d[y] || 0) * weight(y) ? x : y, l[0]); } }
    t += dt; const fast = [...fights.values()].some(a => live(a).length > 1); if (size() > 1 && (t > (fast ? .3 : 1) || soon && t > .15)) { t = 0; soon = false; tell(); } if (!((G.ui = (G.ui || 0) - dt) > 0)) { G.ui = .4; draw(); }
  }

  // ---- what you see: a small list at the left, a window with everything in it ----
  const B = (act, txt, ok = true, cls = '') => `<button class="b ${cls}" data-act="${act}" ${ok ? '' : 'disabled'}>${txt}</button>`, ROLE = ['', 'Guardian', 'Healer'], box = document.createElement('div'); box.id = 'party'; box.hidden = true; document.getElementById('top').append(box);
  const css = document.createElement('style'); css.textContent = `#party{display:grid;gap:3px;width:150px}#party[hidden]{display:none}#party .pm{display:block;width:100%;text-align:left;background:#0e1020b8;border-radius:6px;padding:2px 7px 4px;font-size:12px;font-weight:600;line-height:1.25;color:#f4efe6;text-shadow:0 1px 2px #000}#party .pm span{display:flex;gap:5px;align-items:center}#party .pm span em{flex:1;font-style:normal;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#party .pm small{font-size:11px;color:#c9ccde;display:inline}#party .pm u{display:block;height:5px;border-radius:3px;background:#3a1218;margin-top:2px;overflow:hidden}#party .pm u i{display:block;height:100%;background:#58c46a}#party .low u i{background:#e0533f}#party .off{opacity:.5}#party .ask{background:#0e1020e6;border:2px solid #8dffa8;border-radius:8px;padding:6px 8px;font-size:13px;width:190px}#party .ask p{margin:0 0 5px}#party .ask .b{min-height:34px;padding:0 12px}#party .job{background:#0e1020b8;border-radius:6px;padding:2px 7px 4px;font-size:12px}#party .job .bar{margin-top:2px}#fx .ally{color:#9fd8ff;opacity:.9}.pbar{display:block;height:8px;border-radius:4px;background:#3a1218;overflow:hidden;margin-top:4px}.pbar i{display:block;height:100%;background:#58c46a}
@media(max-height:520px){#party{width:132px}#party .pm{padding:1px 6px 3px}}body:has(#panel:not([hidden])) #party .job{display:none}`; document.head.append(css);
  box.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (!b) return; Play.touch(); const [k, ...a] = b.dataset.act.split(':'); UI.ACT[k](...a); });
  const pct = m => Math.max(0, Math.min(100, Math.round(m.hp / m.mx * 100)));
  function draw() {
    const h = (typeof Delve !== 'undefined' && Delve.line ? Delve.line() : '') + Object.entries(asks).slice(0, 1).map(([id, a]) => `<div class="ask"><p><b>${esc(a.n)}</b> invites you to a party.</p>${B('pyes:' + id, 'Join', true, 'gold')} ${B('pno:' + id, 'No')}</div>`).join('') + (G && size() > 1 ? Object.entries(G.m).map(([id, m]) => `<button class="pm ${pct(m) < 35 ? 'low' : ''} ${fresh(m) ? '' : 'off'}" data-act="party"><span>${G.lead === id ? '<small>★</small>' : ''}<em>${esc(m.n)}</em><small>${fresh(m) ? m.hp <= 0 ? 'down' : m.lv : 'away'}</small></span><u><i style="width:${pct(m)}%"></i></u></button>`).join('') : '') + (J ? `<div class="job">${esc(goal(J.k, J.t)[0])} <b>${Math.min(J.n, sum())}/${J.n}</b><span class="bar"><i style="width:${Math.min(100, sum() / J.n * 100)}%"></i></span></div>` : '');
    if (h !== list) { list = h; box.innerHTML = h; box.hidden = !h; }
  }
  UI.WIN.party = s => {
    if (!G || size() < 2) return ['Party', `<p class="note">Play together with up to four people. You see each other's health, fight the same enemies and each get your own loot.</p>${Render.players.filter(e => !e.say).map(e => `<div class="row"><div><b>${esc(e.p.n)}</b><small>Combat level ${e.p.l}</small></div>${B('pask:' + e.id, asked[e.id] && now() - asked[e.id] < 90000 ? 'Invited' : 'Invite', !(now() - asked[e.id] < 90000))}</div>`).join('') || '<p class="note"><b>Nobody else is online right now.</b></p>'}`];
    const R = (id, n, m, mine) => `<div class="row ${mine ? 'on' : ''}"><div><b>${esc(n)}${G.lead === id ? ' ★' : ''}</b><small>Combat level ${m.lv}${ROLE[m.r] ? ' · ' + ROLE[m.r] : ''}${mine || fresh(m) ? '' : ' · away'}</small><span class="pbar"><i style="width:${pct(m)}%"></i></span></div>${mine ? '' : B('pgo:' + id, 'Go there', !!who(id)) + (lead() ? B('pout:' + id, 'Remove') : '')}</div>`, n = close().length, more = Render.players.filter(e => !e.say && !has(e.id));
    return ['Party', R(me(), s.name, { lv: Core.combat(s), r: role(), hp: s.hp, mx: Core.maxHp(s) }, true) + Object.entries(G.m).map(([id, m]) => R(id, m.n, m)).join('') + `<p class="note">${n ? `<b>+${Math.round(n * MORE * 100)}% XP</b> because you are close together.` : 'Stay close together for extra XP.'} A Warhammer or a shield draws enemies to you, a Life Staff heals your friends.</p><h3>Work order</h3>${J ? `<div class="row"><div><b>${esc(goal(J.k, J.t)[0])}</b><small>${Math.min(J.n, sum())} of ${J.n} · your part ${J.d[me()] || 0}, at least ${share()} for the reward</small></div></div>` : lead() ? offers().map((o, i) => `<div class="row"><div><b>${esc(goal(o[0], o[1])[0])}</b><small>${o[2]} together</small></div>${B('pjob:' + i, 'Start')}</div>`).join('') : `<p class="note">${esc(nameOf(G.lead))} picks the work order.</p>`}${lead() && !full() && more.length ? '<h3>Invite</h3>' + more.map(e => `<div class="row"><div><b>${esc(e.p.n)}</b><small>Combat level ${e.p.l}</small></div>${B('pask:' + e.id, 'Invite')}</div>`).join('') : ''}<p class="btns">${B('pbye', 'Leave the party')}</p>`];
  };
  const mate = UI.WIN.mate, peers = UI.WIN.online;
  UI.WIN.mate = (s, id) => { const [a, h] = mate(s, id); return [a, who(id) ? `<p class="btns">${has(id) ? B('party', 'Your party') : asks[id] ? B('pyes:' + id, 'Join the party', true, 'gold') : B('pask:' + id, now() - asked[id] < 90000 ? 'Invited' : 'Invite to party', online() && !(now() - asked[id] < 90000) && !full(), 'gold')}</p>` + h : h]; };
  UI.WIN.online = s => { const [a, h] = peers(s); return [a, online() ? `<p class="btns">${B('party', 'Party', true, 'gold')}</p>` + h : h]; };
  Object.assign(UI.ACT, { party: () => UI.openWin('party'), pask: id => { invite(id); }, pyes: id => { accept(id); UI.close(); }, pno: refuse, pbye: () => { leave(); UI.close(); }, pout: kick, pjob: i => start(+i), pgo: id => { const e = who(id); if (!e) return; UI.close(); if (Math.abs(e.px) > 1e5) return say(`${e.p.n} is somewhere you cannot walk to.`); Play.walk(...World.nearestFree(e.px, e.pz)); } });
  addEventListener('pagehide', () => { if (G && size() > 1) post({ k: 'bye', g: G.id }); });
  return { step, hit, fell, follow, aim, inIt, guard, taunt, healAll, hurtOne, pulls, get pulling() { return pull > now(); }, did, get help() { return mates * HELP; }, get mates() { return mates; }, has, close, size, lead, nameOf, invite, accept, leave, start, get G() { return G; }, get J() { return J; }, get asks() { return asks; }, fights, role, post, read, hear, soon: () => { soon = true; } };
})();
