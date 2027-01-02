// Playing the Eightfold Vault together (the rooms are in delve.js). Every game keeps the same small account of the run and sends it
// along with the messages of the party: how far it is, who of the guards has fallen, how many stones are right, how many seals are broken.
// Each of those only ever goes up, so it does not matter in which order messages come in. What is the highest counts.
Object.defineProperties(Delve, Object.getOwnPropertyDescriptors((() => {
  const V = World.delve, Z = V.Z, now = () => performance.now(), S = () => Play.S, P = () => Play.P, me = () => window.ShardsBus ? ShardsBus.me : 'me', ID = /^[a-z0-9]{4,20}$/, num = (v, a, b) => Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : null, flat = V.waves.flat();
  const ALL = [V.boss, ...flat], who = id => Render.players.find(e => e.id === id), HOLD = 1.5, TEXT = ['Stand on both plates at the same time', 'Defeat the guards', 'Defeat the guards', 'Defeat the captain and the guards', 'One reads the tablet, the others press the stones', 'Defeat the Warden', 'Open the chest'];
  // R = the run you are in: lv = level, n = with how many, s = how far (0 plates, 1 to 3 guards, 4 stones, 5 Warden, 6 done), mask = fallen guards,
  // ep and pr = how often the stones were wrong, and how many are right; br = broken seals, t = seconds
  let R = null, runs = {}, hold = 0, wrong = 0, seen = {}, line = '', on = [false, false], sealT = 0, was = 0;
  const inside = () => World.zoneAt(P().x, P().z) === Z.k, near = (x, z, p, r = 1.15) => Math.hypot(x - p[0], z - p[1]) < r;
  const mates = () => Party.G ? Object.keys(Party.G.m).map(who).filter(e => e && World.zoneAt(e.px, e.pz) === Z.k && !hide(e)) : [];
  const crowd = () => mates().length + 1, count = () => Math.max(3, Math.min(5, R.n + 1)), wave = i => V.waves[i].slice(0, count()), bit = e => 1 << flat.indexOf(e);
  const open = () => { for (let i = 0; i < 3; i++) V.gate(i, !!R && R.s > [0, 3, 4][i]); };
  function tune(lv, n) { const t = Math.min(8, Math.floor(lv / 10)), o = { vguard: 0, vlight: 0, vstone: 1, vcaptain: 2, vwarden: 3 }; for (const id in o) Object.assign(MOB[id], { lv: Math.max(3, Math.min(99, lv + o[id] - 2)), t, crowd: id === 'vwarden' ? 1 : 1 + (n - 1) * .45 }); }
  const rise = e => { e.dead = 0; e.fall = 0; e.px = e.hx; e.pz = e.hz; e.hp = Core.mobStats(e.m).hp; e.fight = e.mad = e.pulled = e.hold = 0; e.pt = 4; }, lie = e => { e.dead = 1e9; e.fall = 0; e.fight = e.mad = 0; };
  // puts everything in the rooms where it belongs at this point of the run
  function place(fresh) { open(); if (fresh) for (const e of ALL) lie(e); if (!R) return; if (R.s >= 1 && R.s <= 3) for (const e of wave(R.s - 1)) if (!(R.mask & bit(e))) rise(e); if (R.s === 5) rise(V.boss); stones(); Render.thing(V.chest, R.s === 6 && !!R.got); }
  const stones = () => V.stones.forEach((e, i) => Render.thing(e, !!R && (R.s > 4 || Delve.order(R.id).slice(0, R.pr).includes(i) && R.s === 4)));
  const sound = k => Sound.play(k);
  function stage(s) {
    if (!R || s <= R.s) return; const old = R.s; for (let i = old; i < s; i++) if (i >= 1 && i <= 3) for (const e of wave(i - 1)) { R.mask |= bit(e); if (!(e.dead > 0)) Play.gone(e); } if (old === 5 && !(V.boss.dead > 0)) Play.gone(V.boss);
    R.s = s; R.at = now(); hold = 0; place(); Party.soon(); if (!inside()) return; sound(s === 6 ? 'level' : 'orebreak'); if (s === 6) { const q = S().cnt.vaultBest; if (!q || R.t < q) S().cnt.vaultBest = Math.round(R.t); UI.toast('The vault is yours', '#ffd76a', `In ${clock(R.t)}. The chest behind the Warden is open.`); } else if (s === 1 || s > 3) UI.toast(['', 'The gate opens', '', '', 'The guards are beaten', 'The last gate opens'][s], '#aef0ff', TEXT[s]);
  }
  const clock = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

  // ---- going in ----
  const level = () => Math.max(5, Math.min(Core.combat(S()), ...(Party.G ? Object.values(Party.G.m).map(m => m.lv) : [])));
  // the run you still have a share in: who left after the Warden fell, or whose game closed, can go back for the chest
  const OWED = 'shards-idle-vault', owed = id => { try { if (id === undefined) return localStorage.getItem(OWED); id ? localStorage.setItem(OWED, id) : localStorage.removeItem(OWED); } catch (e) { } };
  const other = () => Object.entries(runs).filter(([id, r]) => Party.has(id) && now() - r.at < 9000 && (r.s < 6 || r.id === owed())).map(q => q[1]).sort((a, b) => a.id < b.id ? -1 : 1)[0];
  function begin(r) { R = { id: r ? r.id : Math.random().toString(36).slice(2, 10).padEnd(6, '0'), lv: r ? r.lv : level(), n: r ? r.n : Math.min(4, Party.size()), s: 0, mask: 0, ep: 0, pr: 0, br: 0, t: 0, got: 0, at: now() }; seen = {}; hold = 0; if (r) Object.assign(R, { s: r.s, mask: r.mask, ep: r.ep, pr: r.pr, br: r.br, t: r.t }); owed(R.id); tune(R.lv, R.n); place(true); Party.soon(); }
  function enter() { if (Party.size() < 2) return; begin(other()); UI.close(); Play.jump(...Z.start); UI.toast(Z.name, Z.tint, `Level ${R.lv} · ${TEXT[Math.min(R.s, 6)]}`); Sound.play('door'); }
  function out() { R = null; place(true); Play.jump(...Z.door); }

  // ---- what you touch ----
  function touch(e) {
    if (e === V.inn) return UI.openWin('vault'); if (!R) return; if (e.type === 'lever') return press(e.no);
    if (R.s < 6) return UI.log('The chest is shut. The Warden keeps it.'); if (R.got) return UI.log('Empty. This one was yours.'); R.got = 1; if (owed() === R.id) owed(null); Render.thing(V.chest, true); reward();
  }
  function press(i) {
    if (R.s !== 4) return UI.log(R.s > 4 ? 'The stone hums quietly.' : 'Nothing happens yet.'); const o = Delve.order(R.id); Render.burst(V.stones[i].x, 1.6, V.stones[i].z, [Delve.COLS[i][1], '#ffffff'], 14, 2); if (now() - wrong < 1200) return;
    if (o[R.pr] === i) { R.pr++; sound('level'); UI.splat(`${R.pr} of ${o.length}`, V.stones[i].x, 2.9, V.stones[i].z, 'heal'); if (R.pr >= o.length) return stage(5); } else { R.ep++; R.pr = 0; wrong = now(); sound('no'); UI.log('Wrong stone. They all go dark: start again.', 'bad'); const d = Math.round(Core.maxHp(S()) * .12); S().hp = Math.max(1, S().hp - d); UI.splat(d, P().x, 2, P().z, 'hurt'); }
    stones(); Party.soon(); UI.dirty();
  }
  function reward() {
    const s = S(), ev = { at: V.chest }, lv = R.lv, t = Math.min(8, Math.floor(lv / 10)), c = 150 + lv * 22; for (let i = 0; i < 2; i++) Core.chest(s, [lv, lv + 8], t, ev); s.coins += c; ev.coins = (ev.coins || 0) + c; if (!ev.rare && Math.random() < .5) { const k = ['sword', 'helm', 'body', 'shield', 'bow', 'staff'][Math.random() * 6 | 0], id = k + Math.min(t, (ladder(k) || TIERS).length - 1); Core.receive(s, id, 1, ev); (ev.rare = []).push(id); }
    Core.addXp(s, s.style, xpAt(lv) * 25, ev); Core.addXp(s, 'hitpoints', xpAt(lv) * 12, ev); Core.count(s, 'vault'); Relic.roll(s, MOB.vwarden, ev); UI.event(ev, s); sound('coin'); Render.burst(V.chest.x, 1, V.chest.z, ['#ffd23a', '#fff2b0', '#aef0ff'], 40, 3.6); UI.log('The chest holds a share for each of you.', 'good'); UI.dirty(); Play.save();
  }

  // ---- what travels, with the state of the party ----
  const told = () => R && inside() ? [R.id, R.lv, R.n, R.s, R.mask, R.ep, R.pr, R.br, Math.round(R.t)] : undefined;
  function read(a) { if (!Array.isArray(a) || typeof a[0] !== 'string' || !ID.test(a[0])) return undefined; const q = [[1, 200], [2, 4], [0, 6], [0, 2 ** flat.length - 1], [0, 9999], [0, 5], [0, 2], [0, 36000]].map(([lo, hi], i) => Number.isInteger(a[i + 1]) && a[i + 1] >= lo && a[i + 1] <= hi ? a[i + 1] : null); if (q.includes(null)) return undefined; const [lv, n, s, mask, ep, pr, br, t] = q; return { id: a[0], lv, n, s, mask, ep, pr, br, t }; }
  function hear(peer, r) {
    runs[peer] = { ...r, at: now() }; if (!R || !inside()) return; if (r.id !== R.id) { if (R.s === 0 && r.s === 0 && r.id < R.id) begin(r); return; }      // two who went in at the same moment: the lowest name wins
    R.t = Math.max(R.t, r.t); if (r.ep > R.ep || r.ep === R.ep && r.pr > R.pr) { if (r.ep > R.ep) UI.log('Wrong stone. They all go dark: start again.', 'bad'); R.ep = r.ep; R.pr = r.pr; stones(); } if (r.br > R.br) broke(r.br); if (r.s > R.s) return stage(r.s);
    for (const e of flat) if (r.mask & bit(e) && !(R.mask & bit(e))) { const t = seen[bit(e)] = seen[bit(e)] || now(); if (now() - t > 1600) { R.mask |= bit(e); if (!(e.dead > 0)) Play.gone(e); } }
  }

  // ---- the seal of the Warden: nothing gets through until two people stand in the two rings ----
  const sealed = e => { if (e !== V.boss || !R || R.s !== 5 || e.dead > 0 || R.br > 1) return false; return e.hp <= Raid.top(e) * [.66, .33][R.br] + 1; };
  function ward(e, d) { if (e !== V.boss || !R || R.br > 1) return d; const at = Math.ceil(Raid.top(e) * [.66, .33][R.br]); if (e.hp - d > at) return d; d = Math.max(0, Math.round(e.hp - at)); if (!d) UI.splat('sealed', e.px, e.h + 1, e.pz, 'miss'); return d; }
  function broke(n) { if (n <= R.br) return; R.br = n; hold = 0; sealT = 0; sound('orebreak'); Render.burst(V.boss.px, 2, V.boss.pz, ['#aef0ff', '#ffffff', '#ffd76a'], 50, 5); UI.toast('The seal breaks', '#aef0ff', n < 2 ? 'Strike now' : 'Finish it'); Party.soon(); }
  // two spots, each with somebody else on it
  function pair(spots) { const l = [[P().x, P().z], ...mates().map(e => [e.px, e.pz])], a = spots.map(p => l.findIndex(q => near(...q, p))); on = a.map(i => i >= 0); return a[0] >= 0 && a[1] >= 0 && a[0] !== a[1]; }

  // ---- every frame ----
  function step(dt) {
    arch(); if (!inside()) { if (R && now() - was > 4000) { R = null; place(true); } line = ''; talk(false); return; } was = now();
    if (!R) { const r = other(); if (r && Party.size() > 1) begin(r); else return out(); } R.t += R.s < 6 ? dt : 0; const s = R.s; let goal = TEXT[s];
    if (s === 0) { hold = pair(V.plates) ? hold + dt : 0; if (hold > HOLD) stage(1); else if (!mates().length) goal = 'Wait here for your party'; }
    else if (s <= 3) { const l = wave(s - 1); for (const e of l) if (e.dead > 0 && !(R.mask & bit(e))) { R.mask |= bit(e); Party.soon(); } const left = l.filter(e => !(R.mask & bit(e))).length; goal = `${TEXT[s]}: ${left} left (group ${s} of 3)`; if (!left) stage(s + 1); }
    else if (s === 4) goal = `${TEXT[4]}: ${R.pr} of 5`;
    else if (s === 5) { if (sealed(V.boss)) { goal = 'The Warden is sealed. Stand in both rings at the same time'; if (!sealT) UI.toast('The Warden seals itself', '#aef0ff', 'Stand in both rings at the same time'); sealT += dt; hold = pair(V.rings[R.br]) ? hold + dt : 0; if (hold > HOLD || !mates().length && sealT > 15) broke(R.br + 1); } if (V.boss.dead > 0 && V.boss.fall > 0) stage(6); }
    line = goal; talk(s === 4 && V.alcove(P().x, P().z)); if (show) show(dt);
  }
  function fell() { if (!inside() || !R) return false; UI.log('You were defeated. You wake up at the entrance of the vault and lose nothing.', 'bad'); [P().x, P().z] = World.nearestFree(...Z.start); Object.assign(Render.view, { x: P().x, z: P().z }); return true; }
  // you only meet your own party down here
  const hide = e => World.zoneAt(e.px, e.pz) === Z.k && !(Party.has(e.id) && inside() && (!runs[e.id] || !R || runs[e.id].id === R.id));
  const esc = t => String(t).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);

  // ---- buttons for who reads the tablet, so that nobody has to type ----
  const bar = document.createElement('div'); bar.id = 'vsay'; bar.hidden = true; bar.innerHTML = Delve.COLS.map(([n, c]) => `<button class="b" style="border-color:${c}">${n}</button>`).join(''); document.body.append(bar); [...bar.querySelectorAll('button')].forEach((b, i) => { b.onclick = () => { Play.touch(); Net.say(Delve.COLS[i][0]); }; });
  const css = document.createElement('style'); css.textContent = `#vsay{position:fixed;z-index:3;left:50%;bottom:76px;transform:translateX(-50%);display:flex;flex-wrap:wrap;justify-content:center;gap:6px;min-width:280px}#vsay p{width:100%;margin:0;text-align:center;font-weight:600;text-shadow:0 1px 3px #000}#vsay p i{display:inline-block;width:20px;height:20px;border-radius:5px;margin:0 3px;vertical-align:middle;border:2px solid #0e1020}#vsay[hidden]{display:none!important}#vsay .b{border:2px solid;min-width:62px;min-height:40px}#party .vline{background:#0e1020d0;border-left:3px solid #aef0ff;border-radius:6px;padding:4px 8px;font-size:13px;font-weight:600;width:190px;line-height:1.3}`; document.head.append(css);
  const rowOf = document.createElement('p'); bar.prepend(rowOf); let rowId = ''; const talk = on => { if (bar.hidden === on) bar.hidden = !on; if (on && UI.isOpen()) bar.hidden = true; if (on && rowId !== R.id) { rowId = R.id; rowOf.innerHTML = 'Tell them: ' + Delve.order(R.id).map(i => `<i style="background:${Delve.COLS[i][1]}"></i>`).join(''); } };

  UI.WIN.vault = s => {
    const B = (act, txt, ok = true, cls = '') => `<button class="b ${cls}" data-act="${act}" ${ok ? '' : 'disabled'}>${txt}</button>`, n = Party.size(), r = other(), best = s.cnt.vaultBest;
    return ['The Eightfold Vault', `<p class="note"><b>A dungeon for a party of two to four.</b> Every room asks for something nobody can do alone. The level follows the lowest level in your party, so you can go in with anybody.</p><div class="row"><div><b>${n > 1 ? `Your party: ${n} players` : 'You are alone'}</b><small>${n > 1 ? `Level ${r ? r.lv : level()}` : 'Invite somebody first'}</small></div>${B('party', 'Party')}</div>${s.cnt.vault ? `<p class="note">Finished ${s.cnt.vault} ${s.cnt.vault > 1 ? 'times' : 'time'}${best ? `, best time ${clock(best)}` : ''}.</p>` : ''}<p class="btns">${B('vaultin', r ? 'Join your party inside' : 'Go in', n > 1, 'gold')}</p>`];
  };
  UI.ACT.vaultin = enter;

  // ---- what it looks like ----
  const { merge, shade } = Models, { L, T } = Shape, M = p => { const m = new THREE.Mesh(merge(p), Models.MAT); m.castShadow = m.receiveShadow = true; return m; }, HUE = TIERS.slice(1).map(t => t.col), ring = (n, f) => Array.from({ length: n }, (_, i) => f(i / n * Math.PI * 2, i)).flat();
  let show = null, gateIn = null;
  function build(Zo) {
    const c = Site.cave(Zo), g = c.g, at = (o, p, y = 0) => { o.position.set(p[0], y, p[1]); g.add(o); return o; }, GOLD = '#d8a63a', ST = '#7c88a6', bars = [], pads = [], spin = [];
    // gates of iron and gold that sink into the floor
    Delve.GATES.forEach(l => { const o = M([...[-2.4, 2.4].map(x => L(ST, [[0, .34], [.3, .26], [3.6, .24], [3.9, .36]], { n: 8, k: 'brick', p: [x, 0, 0] })), ['box', ST, [0, 3.8, 0], [5.4, .5, .6], , 'brick']]), b = M([...Array.from({ length: 9 }, (_, i) => L('#4a5068', [[0, .07], [3.3, .07], [3.55, .01]], { n: 5, k: 'metal', p: [(i - 4) * .52, 0, 0] })), ...[.6, 1.9, 3].map(y => ['box', GOLD, [0, y, 0], [4.7, .14, .12], , 'metal']), L('#aef0ff', [[-.12, .42], [.12, .42]], { ax: 'z', n: 8, k: 'glow', p: [0, 1.9, .1] })]), p = V.at(...l[2]); at(o, p); at(b, p); bars.push(b); });
    // plates and rings
    const pad = (p, r, col) => { const a = M([L(ST, [[0, r + .18], [.07, r + .14]], { n: 16, k: 'brick' }), ...ring(8, (a, i) => [['box', HUE[i], [Math.sin(a) * r * .8, .08, Math.cos(a) * r * .8], [.3, .05, .3], [0, a, 0], 'metal']])]), q = new THREE.Mesh(new THREE.CylinderGeometry(r * .62, r * .62, .05, 20), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .35 })); q.position.y = .1; a.add(q); at(a, p); return { a, q, p }; };
    V.plates.forEach((p, i) => pads.push({ ...pad(p, 1.05, '#aef0ff'), i, k: 0 })); V.rings.forEach((r, n) => r.forEach((p, i) => pads.push({ ...pad(p, 1.05, '#ffd76a'), i, k: n + 1 })));
    // a star of eight colours in the floor of the last room, and eight banners behind the Warden
    const [bx, bz] = Zo.end; at(M([...ring(8, (a, i) => [L(HUE[i], [[0, .02], [.02, .02]], { n: 3 }), ['box', HUE[i], [Math.sin(a) * 3.3, .03, Math.cos(a) * 3.3], [.55, .05, 3.4], [0, a, 0], 'rock'], ['box', shade(HUE[i], .7), [Math.sin(a + .39) * 2.5, .025, Math.cos(a + .39) * 2.5], [.4, .04, 2], [0, a + .39, 0], 'rock']]), L(GOLD, [[0, 1], [.06, .95]], { n: 16, k: 'metal' })]), [bx, bz]);
    HUE.forEach((h, i) => at(M([['box', shade(h, .8), [0, 2.4, 0], [1, 2.2, .07], , 'cloth'], ['pyr', shade(h, .8), [0, 1.05, 0], [1, .5, .07], [Math.PI, 0, 0], 'cloth'], ['box', GOLD, [0, 3.55, 0], [1.3, .1, .12], , 'metal'], ['oct', '#f4efe6', [0, 2.5, .06], [.4, .55, .06], , 'glow']]), V.at(23.2 + i * 1.95 + (i > 3 ? 0 : 0), 2.72)));
    // the tablet: the colours only light up for who stands in front of it
    const tab = at(M([L(ST, [[0, .9, .4], [.3, .8, .34], [2.9, .8, .3], [3.3, .3, .2]], { q: .5, n: 10, k: 'rock' }), ['box', shade(ST, .5), [0, 1.7, .32], [1.2, 2.3, .06], , 'rock']]), V.tablet); tab.rotation.y = Math.PI / 2; const gems = Delve.COLS.map(([, col]) => Array.from({ length: 5 }, (_, i) => { const o = M([['oct', col, [0, 0, 0], [.46, .46, .2], , 'glow']]); o.position.set(0, 2.6 - i * .44, .4); tab.add(o); return o; }));
    const dome = new THREE.Mesh(new THREE.IcosahedronGeometry(2.7, 1), new THREE.MeshBasicMaterial({ color: '#8fe0ff', transparent: true, opacity: .24, depthWrite: false })), cage = new THREE.Mesh(dome.geometry, new THREE.MeshBasicMaterial({ color: '#dffaff', wireframe: true, transparent: true, opacity: .5 })); dome.add(cage); g.add(dome);
    show = dt => {
      const s = R ? R.s : 0, T = now() / 1000, seal = R && sealed(V.boss); bars.forEach((b, i) => { const y = R && s > [0, 3, 4][i] ? -3.7 : 0; b.position.y += (y - b.position.y) * Math.min(1, dt * 2.5); b.visible = b.position.y > -3.6; });
      for (const p of pads) { const use = p.k ? seal && R.br === p.k - 1 : s === 0; p.a.visible = p.k ? use : true; p.q.material.opacity = use ? on[p.i] ? .95 : .35 + Math.sin(T * 4) * .15 : .08; }
      const look = R && s === 4 && V.alcove(P().x, P().z), o = R ? Delve.order(R.id) : []; gems.forEach((l, c) => l.forEach((m, i) => { m.visible = !!look && o[i] === c; if (m.visible) m.rotation.y = T * 1.5; })); dome.visible = !!seal; if (seal) { dome.position.set(V.boss.px, 1.9, V.boss.pz); dome.rotation.y = T * .4; }
    }; return c;
  }
  // the door outside
  function arch() { if (!gateIn && Render.scene) { const ST = '#8d96ac', DK = '#6c7690', GOLD = '#d8a63a', g = gateIn = new THREE.Group(); g.add(M([L(DK, [[-1, 4.6], [.12, 4.4]], { n: 14, k: 'brick' }), ['box', DK, [0, .2, -4.2], [3, .2, 1], , 'brick'], ...[-1, 1].flatMap(s => [L(ST, [[0, .85], [.4, .7], [3.8, .62], [4.2, .85], [4.5, .5]], { n: 8, k: 'brick', p: [s * 2.2, 0, 0] }), ['oct', '#aef0ff', [s * 2.2, 4.95, 0], [.5, .85, .5], , 'glow']]), T(ST, [[-2.2, 3.9, 0, .5], [-1.3, 4.9, 0, .5], [0, 5.3, 0, .55], [1.3, 4.9, 0, .5], [2.2, 3.9, 0, .5]], { k: 'brick', n: 8 }), L(DK, [[0, 3.4, 1.7], [3.2, 3, 1.5], [5, 1.4, .9], [5.6, .2]], { n: 10, k: 'rock', jit: .14, p: [0, 0, 1.9] }), ...ring(8, (a, i) => [['oct', HUE[i], [Math.sin(a) * 1.05, 4.2 + Math.cos(a) * .0 + (i % 2) * .1, -.5], [.01, .01, .01]]]), ...HUE.map((h, i) => { const a = (i / 7 - .5) * 2.5; return ['oct', h, [Math.sin(a) * 2.05, 2.95 + Math.cos(a) * 2.05, -.55], [.36, .46, .26], [0, 0, -a], 'glow']; }), L('#0b0d18', [[0, 1.55, .3], [2.6, 1.5, .3], [3.9, .5, .3]], { q: .7, n: 10, p: [0, 0, .25] }), ['box', GOLD, [0, .25, -.6], [3.4, .12, .5], , 'metal']])); const [x, z] = Delve.AT; g.position.set(x, World.heightAt(x, z), z); g.rotation.y = 0; Render.add(g); } if (gateIn) gateIn.visible = !World.zoneAt(P().x, P().z) && Math.hypot(P().x - Delve.AT[0], P().z - Delve.AT[1]) < 110; }
  return { told, read, hear, sealed, ward, step, fell, hide, touch, build, enter, press, stage, get R() { return R; }, inside, line: () => line ? `<div class="vline">${esc(line)}</div>` : '', V };
})()));
