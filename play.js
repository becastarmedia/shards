// The live game: walking, automatic tasks, monsters, input, saving. Uses Core for every rule.
const Play = (() => {
  const KEY = 'shards-idle-save', DEV = Math.random().toString(36).slice(2);
  let S = Core.fresh(), paused = false, clock = 0, lastInput = 0;
  const P = { hand: false, dodge: false, x: 0, z: 5, yaw: Math.PI, path: [], act: 'idle', swing: 0, region: 'N', target: null, node: null, mob: null, trip: null, timer: 0, wait: 0, intent: null, rest: false, prog: 0 };
  const ents = World.ents, cheb = (e, r = 0) => e.front ? Math.max(Math.abs(e.front[0] - P.x), Math.abs(e.front[1] - P.z)) <= .6 + r : Math.max(Math.abs((e.px ?? e.x) - P.x), Math.abs((e.pz ?? e.z) - P.z)) <= e.reach + .45 + r, dist = e => Math.hypot((e.px ?? e.x) - P.x, (e.pz ?? e.z) - P.z);
  const mobs = ents.filter(e => e.type === 'mob'), banks = ents.filter(e => e.st === 'bank'), nodes = ents.filter(e => e.type === 'node'), stations = ents.filter(e => e.type === 'station'), caches = ents.filter(e => e.type === 'cache'), mystics = ents.filter(e => e.type === 'mystic'), npcs = World.npcs;
  let zones = [];
  mobs.forEach(e => { e.hp = Core.mobStats(e.m).hp; e.wt = Math.random() * 6; });

  // Caves and crypts lie apart from the open world. Who goes from one to the other walks to the door first; P.via remembers the rest of the way.
  const portals = ents.filter(e => e.type === 'portal'), zoneOf = e => World.zoneAt(e.px ?? e.x, e.pz ?? e.z), zoneOn = () => World.zoneAt(P.x, P.z);
  const wayTo = zt => World.hop(zoneOn(), zt);
  // the same distance, but through the doors
  const far = e => { const a = zoneOf(e), b = zoneOn(); if (a === b) return dist(e); const [x, z] = World.above(P.x, P.z), [u, v] = World.above(e.px ?? e.x, e.pz ?? e.z); return Math.hypot(x - u, z - v) + 60; };
  // nobody shoots through the wall of a cave
  const sees = e => { const Z = World.zones[zoneOn()]; if (!Z) return true; const x = e.px ?? e.x, z = e.pz ?? e.z, n = Math.ceil(dist(e) * 2); for (let i = 1; i < n; i++) { const X = Math.round(P.x + (x - P.x) * i / n), Y = Math.round(P.z + (z - P.z) * i / n); if (!Z.floor[(Y - Z.z) * Z.s + X - Z.x] || Z.lock && !S.open.includes(Z.id) && Z.doors.some(d => d[0] === X && d[1] === Y)) return false; } return true; };
  function goto(x, z, reach = 0) { P.via = null; const p = wayTo(World.zoneAt(x, z)); if (p) { P.path = World.path(...World.nearestFree(P.x, P.z), p.x, p.z, 1); P.via = { p, x, z, reach }; return true; } P.path = World.path(...World.nearestFree(P.x, P.z), Math.round(x), Math.round(z), reach); return P.path.ok || P.path.length > 0; }
  const face = e => { P.yaw = Math.atan2((e.px ?? e.x) - P.x, (e.pz ?? e.z) - P.z); };
  const nearest = l => { let b = null, n = 0; for (const e of l) { const q = far(e); if (!b || q < n) { b = e; n = q; } } return b; };
  const emit = ev => UI.event(ev, S);
  // Quests only move while somebody is really playing: the job was started by hand and there was input in the last 90 seconds.
  const awake = () => performance.now() - lastInput < 90000 && !document.hidden, byHand = () => P.hand && awake();
  // Work goes at the normal pace as long as the game is open on the screen, automatic work too. Once it is closed or in the
  // background it is idle work: slower, and with less XP (IDLE in core.js).
  const here = () => !document.hidden;
  // Enemies of a higher level than you attack on sight, but only while you play yourself. Work that runs by itself is left alone,
  // also with the game open, and so is everybody in a town, in the first lessons or just after a journey.
  const RISK = { see: 6.5, lose: 14, home: 16, most: 3, speed: 3.3 }; let calm = 6, risky = false, was = [0, 5];
  const exposed = () => awake() && !S.tut && !P.town && !Bazaar.inside(P.x, P.z, 1) && !Duel.IN(P.x, P.z, 6) && !Fest.inside(P.x, P.z, 3) && !(S.task && !(S.task.k === 'fight' && P.hand));
  const angry = e => risky && (e.delve || e.m.lv > Core.combat(S)) && !e.m.manual && !e.m.still && dist(e) < RISK.see * (1 - Relic.sum(S, 'hush')) && sees(e) && mobs.reduce((n, q) => n + (q.mad ? 1 : 0), 0) < RISK.most;
  function provoke(e) { e.mad = e.pulled = 1; e.fight = 5; e.at = 1.2; e.go = null; UI.splat('!', e.px, World.heightAt(e.px, e.pz) + e.h + .5, e.pz, 'hurt'); Sound.play('warn'); if (!S.cnt.mad) { S.cnt.mad = 1; UI.log(`${e.m.name} attacks you! Enemies above your combat level (${Core.combat(S)}) attack on sight.`, 'bad'); } }
  const quest = (what, key, n, ev, only) => { if (n > 0 && byHand()) Core.questHit(S, what, key, n, ev, only); };
  const gains = ev => { for (const i in ev.items || {}) quest('get', i, ev.items[i], ev); };
  const boss = () => S.task && S.task.k === 'fight' && MOB[S.task.id].manual;

  // ---- quarries and groves: a mined rock or a felled tree stays gone until the whole group is gone; ORE_BACK seconds later the first one is back,
  // and the others follow in the order and at the pace in which they were mined ----
  const ORE_BACK = 5, FOREVER = Infinity, quarries = new Map(); let oreT = 0;
  function reopen(q, now) { const t0 = q.wait[0].t; q.lap = Math.max(0, now - t0) + ORE_BACK; for (const w of q.wait) w.e.down = Math.max(.1, w.t + q.lap - oreT); q.wait = []; }
  function mined(e) {
    let q = quarries.get(e.cl); if (!q) quarries.set(e.cl, q = { all: nodes.filter(n => n.cl === e.cl), wait: [], seen: 0 });
    P.quarry = e.cl; if (q.all.length < 3) { e.down = 30; return; } q.seen = oreT; e.down = FOREVER; q.wait.push({ e, t: oreT });
    if (q.all.every(n => n.down > 0)) {   // empty: rocks that were already on their way back keep their turn
      const on = q.all.filter(n => n.down > 0 && n.down < FOREVER); if (on.length) { let last = Math.max(...on.map(n => n.down)); for (const w of q.wait) w.e.down = last += Math.max(1, q.lap / q.all.length); q.wait = []; } else reopen(q, oreT);
    }
  }

  // ---- tasks ----
  function setTask(t, first, hand) {
    if (t && Duel.on) return false; if (t) Fest.quit();
    if (t && t.k === 'fight' && MOB[t.id].manual && !hand) return false;
    if (t) {
      const need = t.k === 'gather' ? [GATHER[t.kind].skill, reqOf(t.kind, t.t)] : t.k === 'craft' ? [RECIPES[t.id].skill, RECIPES[t.id].req] : null;
      if (need && Core.lv(S, need[0]) < need[1]) { UI.log(`You need ${SKILLS[need[0]][0]} level ${need[1]}.`, 'bad'); Sound.play('no'); return false; }
      if (t.k === 'craft' && !Core.canCraft(S, t.id)) { UI.log('You lack materials for ' + itemName(t.id) + '.', 'bad'); Sound.play('no'); return false; }
    }
    P.once = null; S.task = t; P.via = null; P.hand = !!hand; P.dodge = false; zones = []; P.st = null; P.near = 0; P.path = []; P.node = t && t.k === 'gather' ? first || null : null; P.mob = t && t.k === 'fight' ? first || null : null; P.trip = null; P.intent = null; P.sp = null; P.timer = 0; P.wait = 0; P.busy = 0; P.rest = false; P.target = null; if (hand && t && t.k === 'fight') UI.meet(MOB[t.id]); UI.dirty(); return true;
  }
  const stop = msg => { if (S.task) { setTask(null); if (msg) UI.log(msg, msg.startsWith('Out of') ? 'good' : 'bad'); } };
  function toBank(why) { const b = nearest(banks); P.trip = { b, why }; goto(b.x, b.z, b.reach); }
  function think(dt, moving) {
    const T = S.task;
    if (P.wait > 1 && here()) P.wait = 1; if (P.wait > 0) { P.wait -= dt; return; }
    if (P.trip) {
      if (moving) return; const b = P.trip.b; if (!cheb(b)) { if (!goto(b.x, b.z, b.reach)) stop('I cannot reach the bank.'); return; }
      face(b);
      if (P.trip.why === 'full') { Core.deposit(S, false); UI.dirty(); Sound.play('coin'); P.trip = null; P.wait = .7; return; }
      // out of food: take the best food from the bank, or rest until healthy
      let f; while (S.bag.filter(i => i.startsWith('food')).length < 14 && (f = Core.bestFood(S, 'bank')) && Core.withdraw(S, f));
      while (S.hp < Core.maxHp(S) * .7 && Core.eat(S, 'bag')); UI.dirty();
      if (S.hp < Core.maxHp(S) * .95) { P.rest = true; return; } P.rest = false; P.trip = null; return;
    }
    if (T.k === 'gather') {
      if (Core.bagFull(S)) return toBank('full');
      if (!P.node || P.node.down > 0) { const l = nodes.filter(e => e.kind === T.kind && e.t === T.t), up = l.filter(e => e.down <= 0), mine = P.quarry ? l.filter(e => e.cl === P.quarry && dist(e) < 40) : [], stay = mine.filter(e => e.down <= 0), last = l.reduce((a, b) => a.down < b.down || a.down === b.down && far(a) < far(b) ? a : b), by = stay.length ? nearest(stay) : up.length ? nearest(up) : last, back = by.cl !== P.quarry ? mine.filter(e => e.down > 0 && e.down < 9).sort((a, b) => a.down - b.down)[0] : null; pick = back && by.cl !== P.quarry ? back : by; if (pick !== P.node) { P.node = pick; P.timer = 0; P.path = []; moving = false; } }
      const e = P.node; P.target = e; if (!cheb(e)) { if (!moving) goto(e.x, e.z, e.reach); return; } if (moving) return;
      face(e); if (e.down > 0) return; P.act = { ore: 'mine', tree: 'chop', fish: 'fish', herb: 'pluck', crop: 'pluck' }[T.kind];
      const dur = Core.gatherTime(S, T.kind, T.t) / (1 + Party.help), pace = here() ? 1 : Core.IDLE.pace, hit = T.kind === 'fish' ? false : beats(dur / pace, 1.15, dt, pace); if (T.kind === 'fish') { P.timer += dt * pace; P.beat = { el: P.timer / pace, left: (dur - P.timer) / pace, fish: e }; } P.prog = P.timer / dur; stand(e, { tree: 1, ore: 1.25 + (e.s - 1) * .6, herb: .75, crop: .95, fish: Math.min(2.2, Math.max(1.6, dist(e))) }[T.kind]); if (T.kind !== 'fish') P.beat.dy = Math.max(-.3, Math.min(.3, World.heightAt(e.x, e.z) - World.heightAt(P.stand[0], P.stand[1])));
      // the blow lands: chips fly from the spot where the blade went in
      if (hit) { const d = dist(e) || 1, r = { tree: .22, ore: .45, herb: 0, crop: .3 }[T.kind], x = e.x + (P.x - e.x) / d * r, z = e.z + (P.z - e.z) / d * r; Sound.play(T.kind === 'crop' ? 'herb' : T.kind); if (T.kind !== 'herb' && T.kind !== 'crop') Render.nodeHit(e, P.x, P.z, false); Render.burst(x, World.heightAt(P.x, P.z) + (T.kind === 'tree' ? .85 : T.kind === 'ore' ? .55 : .35), z, T.kind === 'ore' ? [ORES[T.t].col, '#8b8578', '#fff0b0'] : T.kind === 'tree' ? ['#e2b878', '#c9a470', '#7a5736'] : T.kind === 'crop' ? [CROPS[T.t].col, CROPS[T.t].dark] : TIERS[T.t].col, T.kind === 'herb' || T.kind === 'crop' ? 4 : 11, 2.2); }
      if (P.timer >= dur - 1e-6) { P.timer = 0; const ev = { at: e, idle: !here() }; Core.gather(S, T.kind, T.t, ev); Party.did(T.kind, T.t); gains(ev); emit(ev); if (T.kind === 'fish') Sound.play('fish'); if (e.left <= 0) e.left = T.kind === 'herb' || T.kind === 'crop' ? 1 + (Math.random() * 2 | 0) : 2 + (Math.random() * 4 | 0); if (T.kind !== 'fish' && --e.left <= 0) { if (e.cl) mined(e); else e.down = T.kind === 'crop' ? 16 : 10; Render.nodeDown(e, true); P.node = null; P.wait = { herb: .25, crop: .25, ore: .6, tree: 1 }[T.kind]; if (T.kind === 'tree') { Render.fell(e, P.x, P.z); Sound.play('timber'); } else if (T.kind === 'ore') { Sound.play('orebreak'); Render.burst(e.x, e.y + .5, e.z, [ORES[T.t].col, '#8b8578', '#67635c'], 26, 3); } } }
    } else if (T.k === 'craft') {
      const st = P.st = P.st || nearest(stations.filter(e => e.st === RECIPES[T.id].at)); if (!cheb(st)) { if (!moving) goto(st.x, st.z, st.reach); return; } if (moving) return; const wk = workAt(st); if (wk.tile && !P.near && Math.hypot(wk.tile[0] - P.x, wk.tile[1] - P.z) > .4) { P.near = 1; if (goto(...wk.tile)) return; } P.near = 1;
      if (!Core.canCraft(S, T.id)) return stop('Out of materials. Finished ' + itemName(T.id) + '.');
      P.stand = wk.at ? wk.at : [st.x + (P.x - st.x) / dist(st) * .85, st.z + (P.z - st.z) / dist(st) * .85]; const fx = wk.at ? wk.face : [st.x, st.z]; P.yaw = Math.atan2(fx[0] - P.stand[0], fx[1] - P.stand[1]); P.act = 'craft'; const dur = Core.craftTime(S, T.id) / (1 + Party.help), pace = here() ? 1 : Core.IDLE.craft, at = RECIPES[T.id].at === 'work' ? 'wood' : RECIPES[T.id].at, hit = beats(dur / pace, at === 'wood' ? .66 : .85, dt, pace); P.beat.at = at; P.prog = P.beat.prog = P.timer / dur; if (hit) { Sound.play(at === 'wood' ? 'saw' : at); if (at === 'wood') Render.burst(...(wk.cut || fx).slice(0, 1), st.y + .95, (wk.cut || fx)[1], ['#e8c48c', '#f0d8a8', '#c99a62'], 5, .9); else if (at === 'forge') { Render.burst(fx[0], World.heightAt(...P.stand) + .98, fx[1], ['#ff8c33', '#ffd76a', '#fff4c0'], 9, 2); Render.view.shake = Math.max(Render.view.shake || 0, .4); } else Render.burst(fx[0], st.y + 1.3, fx[1], at === 'lab' ? ['#8dffb8', '#ff8ad8'] : ['#f4efe6', '#d8c8a8'], 2, 1); }
      if (P.timer >= dur - 1e-6) { P.timer = 0; const ev = { at: st }; Core.craft(S, T.id, ev); gains(ev); emit(ev); if (T.n && !--T.n && S.task === T) { setTask(null); UI.log(ev.burnt ? 'Burnt. Better luck next time.' : `Finished ${itemName(T.id)}.`, ev.burnt ? 'bad' : 'good'); } }
    } else {
      const M = MOB[T.id]; if (M.manual && P.dodge) { if (moving) return; P.dodge = false; } if (P.once && P.once.dead > 0) return setTask(null);
      if (S.hp < Core.maxHp(S) * .45) { const h = Core.eat(S, 'bag'); if (h) { UI.splat('+' + h, P.x, World.heightAt(P.x, P.z) + 2, P.z, 'heal'); Sound.play('eat'); UI.dirty(); P.wait = .5; return; } if (S.hp < Core.maxHp(S) * .35 && !M.manual && !M.party) { if (P.once) { setTask(null); calm = Math.max(calm, 0); P.flee = 1; return UI.log('Low health! Eat something or run.', 'bad'); } P.mob = null; P.target = null; UI.log('Low health. Heading to the bank to recover.'); return toBank('food'); } }
      if (M.party && (!P.mob || P.mob.dead > 0) && !mobs.some(e => e.m.id === T.id && e.dead <= 0)) { const n = nearest(mobs.filter(e => e.delve && !(e.dead > 0) && !e.m.manual)); return n ? setTask({ k: 'fight', id: n.m.id }, n, P.hand) : setTask(null); }
      if (!P.mob || P.mob.dead > 0) { const l = mobs.filter(e => e.m.id === T.id), up = l.filter(e => e.dead <= 0); P.mob = nearest(up.length ? up : l); P.path = []; moving = false; }
      const e = P.mob; P.target = e; if (e.delve && Delve.sealed(e)) { Raid.join(e); e.fight = 5; if (!moving) face(e); return; } if (M.manual && Math.hypot(e.hx - P.x, e.hz - P.z) > 26 && e.fight > 0) return stop('You ran from ' + e.m.name + '. It heals its wounds.'); if (e.dead > 0) { if (M.manual) return stop(); if (!moving && dist(e) > 4) goto(e.hx, e.hz, 2); return; }
      const mode = Core.mode(S), W = MODES[mode], A = ARMS[Core.arm(S)], reach = W.reach ? (A.range || W.reach) + e.m.scale * .5 : roomFor(e.m) + (A.reach || 0); if (W.ammo && Core.ammo(S) < 0) { if (M.manual || P.hand) { UI.log(`You are out of ${W.ammo}s. You draw your sword.`, 'bad'); Core.setMode(S, 'sword'); UI.dirty(); return; } return stop(`Out of ${W.ammo}s.`); } if (dist(e) > reach || W.reach && !sees(e)) { if (M.manual && !W.reach && zones.some(z => z.t < 3 && Math.hypot(z.x - (e.px + P.x) / 2, z.z - (e.pz + P.z) / 2) < z.r + dist(e) / 2)) return; P.chase = (P.chase || 0) - dt; if (!moving || P.chase <= 0) { P.chase = .7; goto(e.px, e.pz, 1); if (dist(e) < reach + .8 && (!W.reach || sees(e))) P.path = []; if (!P.path.length && !P.via) { P.x += Math.sin(Math.atan2(e.px - P.x, e.pz - P.z)) * dt * 2; P.z += Math.cos(Math.atan2(e.px - P.x, e.pz - P.z)) * dt * 2; } } return; }
      P.path = []; face(e); e.fight = 5; if (M.manual) Raid.join(e); P.busy = (P.busy || 0) + dt; if (W.reach) P.act = mode === 'bow' ? 'aim' : 'cast'; const st = Core.stats(S, e.m); P.timer += dt; P.prog = P.timer / st.speed; if (P.was !== 'fight') P.fresh = 1; P.now = 'fight'; if (P.act === 'idle') P.act = 'fight'; P.beat = { pre: st.speed - P.timer, post: P.fresh ? 9 : P.timer, fresh: P.fresh }; if (P.beat.pre < .1 && P.beat.pre + dt >= .1 && !W.reach) Sound.play('swish');
      if (P.timer >= st.speed) {
        P.timer = 0; P.fresh = 0; const sp = P.sp; P.sp = null; if (sp && !W.reach) { special(e, sp); Render.view.shake = .8; } else if (!W.reach) { strike(e, mode); Render.view.shake = Math.max(Render.view.shake || 0, .5); }
        else { const t = Core.loose(S), y = World.heightAt(P.x, P.z) + 1.35; shots.push({ sp, kind: W.ammo, tier: t, e, mode, x: P.x + Math.sin(P.yaw) * .5, y, z: P.z + Math.cos(P.yaw) * .5, q: 0, d: Math.max(.12, dist(e) / (mode === 'bow' ? 22 : 13)) }); Sound.play(mode === 'bow' ? 'bow' : 'cast'); UI.dirty(); }
      }
    }
  }
  // blows of about `len` seconds, fitted so that the last one falls exactly when the job is done; true when one lands
  function beats(sec, len, dt, pace) {
    if (P.was !== P.act) P.fresh = 1; P.now = P.act; const n = Math.max(1, Math.round(sec / len)), L = sec / n, a = P.timer / pace, b = a + dt; P.timer = b * pace; const hit = Math.floor(b / L + 1e-6) !== Math.floor(a / L + 1e-6); if (hit) P.fresh = 0;
    const post = Math.max(0, b - Math.floor(b / L + 1e-6) * L); P.beat = { pre: L - post, post, fresh: P.fresh }; return hit;
  }
  const stand = (e, d) => { const q = dist(e) || 1; P.stand = [e.x + (P.x - e.x) / q * d, e.z + (P.z - e.z) / q * d]; };
  // the place in front of the anvil or the potion table
  function workAt(st) {
    if (st.work) return st.work; if (st.st === 'work') { // in front of the log or behind it, with the cut under the right hand
      const s = Math.sin(st.ry), c = Math.cos(st.ry), w = (x, z) => [st.x + x * c + z * s, st.z - x * s + z * c]; for (const q of [1, -1]) { const x = .3 - q * .1, at = w(x, q * .8), t = World.nearestFree(...w(x, q * 1.6)); if (Math.hypot(t[0] - at[0], t[1] - at[1]) < 1.5) return st.work = { at, face: w(x, 0), tile: t, cut: w(.3, 0) }; } return st.work = {}; } const o = { forge: [.8, 1.5, .8, .55], lab: [0, 1.62, 0, .95] }[st.st], s = Math.sin(st.ry), c = Math.cos(st.ry), w = (x, z) => [st.x + x * c + z * s, st.z - x * s + z * c]; if (!o || !st.big) return st.work = {};
    const at = w(o[0], o[1]), tile = World.nearestFree(...w(o[0], 2.3)); return st.work = Math.hypot(tile[0] - at[0], tile[1] - at[1]) < 1.5 ? { at, face: w(o[2], o[3]), tile } : {};
  }
  // your pet joins in
  function bite(e) { const p = Wild.PET[S.pet], q = Math.min(e.hp, Math.max(1, Math.round(Core.stats(S, e.m).max * (.35 + Math.random() * .3)))); Render.nip(P); UI.splat((Wild.FORM(S) ? Chibi.NAMES[p.id][Wild.FORM(S) - 1] : p.name) + '!', P.x, World.heightAt(P.x, P.z) + 1.6, P.z, 'heal'); hurt(e, q, { at: e, quiet: 1, idle: false }, Core.mode(S), [p.col, p.col2]); }
  // one blow, arrow or spell that reaches its target; it can still miss
  // in its stronger form the pet fights along: one blow of its own to every few of yours
  const help = { n: 0, d: 0 }; function aid(e, d, mode) { const f = Wild.FORM(S); if (!f) { help.n = help.d = 0; return; } help.d += d; if (++help.n < Wild.EVERY || e.hp <= 0 || e.dead > 0) return; const p = Wild.PET[S.pet], q = Math.min(e.hp, Math.max(1, Math.round(help.d * Wild.AID[f]))); help.n = help.d = 0; Render.nip(P); hurt(e, q, { at: e, quiet: 1, idle: false }, mode, [p.col, p.col2]); }
  function strike(e, mode, col, tier) {
    const ev = { at: e, quiet: 1, idle: !here() }, d = Core.playerHit(S, e.m, e.hp, ev), B = Core.stats(S, e.m).bolt, near = B && B.splash && d ? around(e, 3.2).filter(o => o !== e).slice(0, 3) : []; if (ev.twice) UI.splat('double!', e.px, World.heightAt(e.px, e.pz) + e.h + .9, e.pz, 'hit'); hurt(e, d, ev, mode, col); if (d && here() && e.hp > 0 && !(e.dead > 0) && Math.random() < Wild.perk(S, 'nip')) bite(e);
    if (d && awake()) aid(e, d, mode);
    for (const o of near) { const q = Math.min(o.hp, Math.max(1, Math.round(d * B.splash))), ev = { at: o, quiet: 1, idle: !here() }; Core.addXp(S, S.style, q * 4, ev); o.fight = Math.max(o.fight || 0, 5); hurt(o, q, ev, mode, col); }
  }
  // ---- special attacks: one for every kind of weapon (ARMS in data.js), only when you press the button yourself ----
  function readySpecial() {
    lastInput = performance.now(); if (Duel.on) return Duel.special(); const k = Core.arm(S), A = ARMS[k], Q = A.sp; if (coolOf('arm') > 0 || P.sp) return false;
    if (k === 'life') { if (S.hp >= Core.maxHp(S) && !Party.hurtOne(16)) return no(Party.size() > 1 ? 'Everybody is in perfect health.' : 'You are in perfect health.'); Party.healAll(); const h = Math.round(Core.maxHp(S) * .3); S.hp = Math.min(Core.maxHp(S), S.hp + h); UI.splat('+' + h, P.x, World.heightAt(P.x, P.z) + 2.2, P.z, 'heal'); Spark.show('mend', P, []); Sound.play('level'); cool.arm = clock + Q.cd; P.castT = .75; UI.dirty(); return true; }
    const far = A.base === 'sword' ? 9 : 13, fight = S.task && S.task.k === 'fight' && P.mob && !(P.mob.dead > 0) ? P.mob : null, e = fight || around(P, far).find(sees); if (!e) return no('There is no enemy close enough.');
    if (!fight) setTask({ k: 'fight', id: e.m.id }, e, true); P.sp = k; P.timer = Math.max(P.timer, Core.stats(S, e.m).speed - .45); P.fresh = 0; cool.arm = clock + Q.cd; Sound.play('swish'); UI.dirty(); return true;
  }
  function special(e, k, col) {
    const Q = ARMS[k].sp, mode = ARMS[k].base, hitOne = (o, mult) => { if (o.dead > 0) return 0; const ev = { at: o, quiet: 1 }, d = Core.armHit(S, o.m, mult, o.hp, ev); o.fight = Math.max(o.fight || 0, 5); hurt(o, d, ev, mode, col || ['#ffe9a0', '#ffffff']); return d; }, Y = World.heightAt(e.px, e.pz), push = (o, n) => { const d = dist(o) || 1; if (!o.m.manual && !o.m.still && !(o.dead > 0)) for (let i = 0; i < n; i++) { const x = o.px + (o.px - P.x) / d * .35, z = o.pz + (o.pz - P.z) / d * .35; if (World.isBlocked(Math.round(x), Math.round(z))) break; o.px = x; o.pz = z; } };
    if (Q.stop && e.m.manual && zones.some(z => z.e === e)) { zones = zones.filter(z => z.e !== e); e.pt = Math.max(e.pt || 0, 3.5); UI.splat('interrupted!', e.px, Y + e.h * .8, e.pz, 'heal'); Sound.play('level'); } UI.splat(Q.name + '!', P.x, World.heightAt(P.x, P.z) + 2.5, P.z, 'heal'); Sound.play('hit'); const others = (c, r, n) => around(c, r).filter(o => o !== e).slice(0, n);
    if (k === 'sword') { hitOne(e, 1.6); pin(e, 2); } else if (k === 'maul') { hitOne(e, 1.7); pin(e, 4); Party.taunt(); Render.burst(e.px, Y + .2, e.pz, ['#8b8578', '#6d6458', '#ffe9a0'], 22, 3.2); }
    else if (k === 'great') { P.spin = .5; hitOne(e, 1.4); others(P, 4.2, 8).forEach(o => hitOne(o, 1.4)); Render.burst(P.x, World.heightAt(P.x, P.z) + .9, P.z, ['#ffffff', '#ffe9a0'], 26, 5); }
    else if (k === 'dagger') for (let i = 0; i < 4; i++) later.push({ t: i * .13, f: () => hitOne(e, .6) }); else if (k === 'spear') { hitOne(e, 1.8); P.wait = .35; later.push({ t: .3, f: () => push(e, 7) }); }
    else if (k === 'bow') { hitOne(e, .95); later.push({ t: .12, f: () => hitOne(e, .95) }); } else if (k === 'long') hitOne(e, 2.1); else { hitOne(e, k === 'cross' ? 1.8 : 1.6); others(e, 3.4, 6).forEach(o => hitOne(o, k === 'cross' ? 1.4 : 1.2)); Render.burst(e.px, Y + .8, e.pz, col || ['#ffe9a0', '#ffffff'], 24, 3.5); }
  }
  // damage that is certain: takes it off, and settles what happens when an enemy falls
  function hurt(e, d, ev, mode, col) {
    const own = e === P.mob; if (e.delve) d = Delve.ward(e, d); if (e.m.manual) Raid.hit(e, d); else { e.hp -= d; Party.hit(e, d); } if (d) e.flinch = 1; UI.splat(d || 'miss', e.px, World.heightAt(e.px, e.pz) + e.h + .3, e.pz, d ? 'hit' : 'miss'); Sound.play(d ? 'hit' : 'miss'); if (d) Render.burst(e.px, World.heightAt(e.px, e.pz) + e.h * .6, e.pz, col || e.m.col2, col ? 10 : 5, col ? 2.4 : 1.5);
    if (e.hp <= 0 && !(e.dead > 0)) { const crew = e.m.manual ? Raid.fall(e) : Party.fell(e); down(e, ev, mode, own, crew); }
    emit(ev);
  }
  // a friend gave a boss the last blow: you did your part, so you get your share
  function fallen(e, crew) { const ev = { at: e }; e.hp = 0; e.mad = 0; down(e, ev, Core.mode(S), e.m.manual || e === P.mob, crew); emit(ev); }
  // a shared enemy fell without your help, or you were too late for a share
  function gone(e) { e.hp = 0; e.dead = e.delve ? 1e9 : 9; e.fall = 2.4; e.fight = 0; e.mad = 0; if (P.mob === e) P.mob = null; }
  function down(e, ev, mode, own, crew) {
      Core.loot(S, e.m, ev); if (crew.length && e.m.manual) Core.count(S, 'raid'); Party.did('kill', e.m.id); Tutor.killed(e.m.id); quest('kill', e.m.id, 1, ev); if (mode !== 'sword') quest(mode === 'bow' ? 'shoot' : 'cast', e.m.id, 1, ev); e.dead = e.delve ? 1e9 : e.m.manual ? 90 : e.m.champ ? 40 : 9; if (e.m.manual) { zones = []; S.task = null; } e.fall = 2.4; e.fight = 0; e.hold = 0; e.pulled = 0; if (own) { P.mob = null; P.wait = here() ? .6 : .6 + (P.busy || 0) * (1 / Core.IDLE.pace - 1); P.busy = 0; } Sound.play('kill'); if (e.m.champ || e.m.manual) UI.toast(e.m.name + ' defeated!', e.m.col2, crew.length ? 'Together with ' + (crew.length > 2 ? `${crew.slice(0, 2).join(', ')} and ${crew.length - 2} more` : crew.join(' and ')) : ''); Render.burst(e.px, e.y + 1, e.pz, [TIERS[e.m.t].col, e.m.col2, '#f4efe6'], e.m.champ || e.m.manual ? 60 : 14, 3.5);
  }
  // arrows and spells on their way
  const shots = [];
  function stepShots(dt) {
    for (let i = shots.length - 1; i >= 0; i--) { const s = shots[i]; s.q += dt / s.d; if (s.q < 1) continue; shots.splice(i, 1); if (s.e.dead <= 0 && Math.hypot(s.e.px - P.x, s.e.pz - P.z) < 30) s.sp ? special(s.e, s.sp, s.mode === 'staff' ? [TIERS[s.tier].col, '#ffffff'] : null) : strike(s.e, s.mode, s.mode === 'staff' ? [TIERS[s.tier].col, '#ffffff'] : null, s.mode === 'staff' ? s.tier : null); }
  }

  // ---- the spellbook: spells you cast yourself. What they are is in BOOK (data.js), how they look in spark.js ----
  const cool = {}, later = [], coolOf = id => id === 'arm' && Duel.on ? Duel.cd : Math.max(0, (cool[id] || 0) - clock), no = t => { UI.log(t, 'bad'); Sound.play('no'); return false; };
  // everything you could hit around a creature, nearest first. A boss only counts when you are fighting it
  const around = (c, r) => mobs.filter(e => !(e.dead > 0) && Math.abs(e.px - (c.px ?? c.x)) < r + 1 && Math.hypot(e.px - (c.px ?? c.x), e.pz - (c.pz ?? c.z)) < r + e.m.scale * .3 && (!e.m.manual || e === P.mob)).map(e => [Math.hypot(e.px - (c.px ?? c.x), e.pz - (c.pz ?? c.z)), e]).sort((a, b) => a[0] - b[0]).map(q => q[1]);
  function smite(e, mult, col) { if (e.dead > 0) return 0; const ev = { at: e, quiet: 1 }, d = Core.spellHit(S, e.m, mult, e.hp, ev); e.fight = Math.max(e.fight || 0, 6); e.pulled = 1; hurt(e, d, ev, 'staff', col); return d; }
  const pin = (e, sec) => { if (e.dead > 0) return; e.hold = e.m.manual ? sec * .5 : sec; e.moving = false; };
  function cast(id) {
    lastInput = performance.now(); if (Duel.on) return no('No spells from the book in a duel.'); const b = BOOKS[id], col = [TIERS[b.d].col, '#ffffff'], why = Core.canCast(S, id); if (why === 'level') return no(`${b.name} needs Magic level ${b.lv}.`); if (coolOf(id) > 0) return false; if (why) return no(`You lack runes for ${b.name}. An Alchemist table is the place to bind them.`);
    if (id === 'gold') { UI.openWin('gild'); return true; } let l = [], fight = S.task && S.task.k === 'fight' && P.mob && !(P.mob.dead > 0) ? P.mob : null;
    if (id === 'ring') { l = around(P, b.r); if (!l.length) return no('Nothing is close enough for the wave.'); }
    else if (b.dmg) { const e = fight && dist(fight) < 12 ? fight : around(P, 11).find(sees); if (!e || !sees(e)) return no('There is no enemy close enough.'); l = [e]; }
    if (id === 'home' && boss()) return no('Not now. It would follow you home.'); if (id === 'mend' && S.hp >= Core.maxHp(S)) return no('You are in perfect health.');
    const dead = id === 'ripen' ? nodes.filter(e => e.down > 0 && dist(e) < 14) : []; if (id === 'ripen' && !dead.length) return no('Everything around you is in full bloom already.');
    Core.payCast(S, id); cool[id] = clock + b.cd * (1 - Core.meal(S, 'cd')); Core.count(S, 'book'); const ev = {}; Core.addXp(S, 'magic', b.runes.reduce((a, [t, n]) => a + n * (2 + t * 2), 0), ev); emit(ev); P.castT = .75; if (l[0] && id !== 'ring') { face(l[0]); if (!fight) setTask({ k: 'fight', id: l[0].m.id }, l[0], true); }
    const e = l[0], when = (t, f) => later.push({ t, f }), all = () => around(e, b.r), Y = World.heightAt(P.x, P.z); Sound.play(b.dmg ? 'cast' : 'level'); if (id === 'chain') { const seen = new Set([e]); let c = e; for (let i = 0; i < 4; i++) { const n = around(c, b.r).find(q => !seen.has(q)); if (!n) break; seen.add(n); l.push(c = n); } } Spark.show(id, P, l); const at = Spark.LAND[id];
    if (id === 'mend') { const h = Math.round(Core.maxHp(S) * .3); S.hp = Math.min(Core.maxHp(S), S.hp + h); UI.splat('+' + h, P.x, Y + 2.2, P.z, 'heal'); }
    else if (id === 'home') when(.7, () => { travel('N'); Spark.show('home', P); });
    else if (id === 'burst') when(at, () => { smite(e, b.dmg, col); Render.view.shake = .7; });
    else if (id === 'snare') when(at, () => { pin(e, b.hold); Spark.hold(e, 'root'); smite(e, b.dmg, col); });
    else if (id === 'skin') { const hp = Math.round(Core.maxHp(S) * .35); P.shell = { hp, max: hp, t: 15, hit: 0 }; }
    else if (id === 'wind') P.wind = 25;
    else if (id === 'ripen') { for (const n of dead) { n.down = 0; Render.nodeDown(n, false); for (const q of quarries.values()) q.wait = q.wait.filter(w => w.e !== n); } P.node = null; }
    else if (id === 'ring') l.forEach(e => when(at + dist(e) * .07, () => { const d = dist(e) || 1; smite(e, b.dmg, col); if (!e.m.manual && !e.m.still && !(e.dead > 0)) for (let i = 0; i < 6; i++) { const x = e.px + (e.px - P.x) / d * .35, z = e.pz + (e.pz - P.z) / d * .35; if (World.isBlocked(Math.round(x), Math.round(z))) break; e.px = x; e.pz = z; } }));
    else if (id === 'nova') when(at, () => all().forEach(e => { pin(e, b.hold); Spark.hold(e, 'ice'); smite(e, b.dmg, col); }));
    else if (id === 'chain') l.forEach((e, i) => when(at + i * .09, () => smite(e, b.dmg * Math.pow(.82, i), col)));
    else if (id === 'drain') when(at, () => { const h = Math.round(smite(e, b.dmg, col) / 2); when(.6, () => { S.hp = Math.min(Core.maxHp(S), S.hp + h); if (h) UI.splat('+' + h, P.x, World.heightAt(P.x, P.z) + 2.2, P.z, 'heal'); UI.dirty(); }); });
    else { const x = e.px, z = e.pz; when(at, () => around({ x, z }, b.r).forEach(q => smite(q, b.dmg * (q === e ? 1 : .75), col))); }      // meteor and dawn come down where the enemy stood
    UI.dirty(); return true;
  }
  // Golden Touch: one item, gone, and a heap of coins in its place
  function gild(id) { if (coolOf('gold') > 0 || Core.canCast(S, 'gold') || !Core.have(S, id)) return false; Core.payCast(S, 'gold'); Core.take(S, id, 1); const c = Core.goldFor(id), ev = {}; S.coins += c; Core.count(S, 'book'); cool.gold = clock + BOOKS.gold.cd * (1 - Core.meal(S, 'cd')); Core.addXp(S, 'magic', 150, ev); emit(ev); P.castT = .75; Spark.show('gold', P); Sound.play('coin'); UI.log(`${itemName(id)} turns into ${c} coins.`, 'good'); return true; }
  // a blow that comes your way: the iron shell takes it first
  function soak(d) { const q = P.shell; if (!q || !d) return d; const k = Math.min(q.hp, d); q.hp -= k; q.hit = 1; if (q.hp <= 0) { P.shell = null; UI.log('Your iron skin shatters.'); Sound.play('orebreak'); Render.burst(P.x, World.heightAt(P.x, P.z) + 1.2, P.z, ['#c8d4e8', '#8d99ae'], 20, 3); } return d - k; }
  // what the effects on your armour do with a blow: part of it goes back, and nearly down you get some health back, once every three minutes
  let second = -1e9, mended = 0;
  function bear(d, e) {
    const k = Relic.sum(S, 'thorn'), w = Relic.sum(S, 'wind'); if (k && d && !(e.dead > 0) && e.hp > 0 && P.mob === e) { const q = Math.min(Math.max(1, Math.round(d * k)), e.hp); hurt(e, q, { at: e, quiet: 1, idle: !here() }, Core.mode(S), '#b8f08a'); }
    if (w && S.hp < Core.maxHp(S) * .25 && performance.now() - second > 18e4) { second = performance.now(); const h = Math.round(Core.maxHp(S) * w); S.hp = Math.min(Core.maxHp(S), Math.max(1, S.hp) + h); const y = World.heightAt(P.x, P.z); UI.splat('+' + h, P.x, y + 2.3, P.z, 'heal'); Render.burst(P.x, y + 1, P.z, ['#ffe98a', '#fff6d0', '#ffb04a'], 40, 4); Sound.play('level'); UI.log(`${Relic.onBody(S).name} gives you your breath back.`, 'good'); }
  }
  function mend(dt) { const k = Relic.sum(S, 'mend'); if (!k || S.hp <= 0 || !(P.mob && S.task && S.task.k === 'fight' || mobs.some(e => e.mad))) { mended = 0; return; } if ((mended += dt) < 6) return; mended = 0; const h = Math.min(Core.maxHp(S) - S.hp, Math.max(1, Math.round(Core.maxHp(S) * k))); if (h > 0) { S.hp += h; UI.splat('+' + h, P.x, World.heightAt(P.x, P.z) + 2.2, P.z, 'heal'); UI.dirty(); } }
  function die() {
    // whoever is not playing at the moment cannot be defeated
    if (!boss() && (S.task ? !(S.task.k === 'fight' && byHand()) : !awake())) { S.hp = 1; calm = 10; for (const e of mobs) if (e.mad) { e.mad = 0; e.fight = Math.min(e.fight, .1); } if (S.task && !P.trip) { P.mob = P.target = null; toBank('food'); } return; }
    if (Delve.fell()) { calm = 5; for (const e of mobs) e.mad = 0; S.hp = Core.maxHp(S); setTask(null); P.shell = null; P.path = []; P.via = null; return; }
    calm = 12; for (const e of mobs) e.mad = 0; const c = World.cities.filter(c => S.way[c.d]).reduce((a, b) => far(a) < far(b) ? a : b); UI.log(`You were defeated. You wake up in ${c.name} and lose nothing.`, 'bad'); for (const e of mobs) e.fight = 0; S.hp = Core.maxHp(S); setTask(null); P.via = null; P.shell = null; P.wind = 0; P.path = []; [P.x, P.z] = World.nearestFree(...World.outposts[c.d]); P.region = World.regionAt(P.x, P.z); Object.assign(Render.view, { x: P.x, z: P.z }); }

  // ---- bosses: attacks are announced on the ground and miss when you step out in time ----
  function attack(e) {
    const k = e.m.pat[(e.pn = (e.pn || 0) + 1) % e.m.pat.length], Q = BOSS_MOVES[k], put = (x, z, wait = 0) => zones.push({ x, z, r: Q.r, t: Q.t + wait, t0: Q.t + wait, e }), was = zones.length, A = Raid.aim(e), a = Math.atan2(A.x - e.px, A.z - e.pz);
    if (k === 'slam') put(A.x, A.z); else if (k === 'nova') put(e.px, e.pz); else if (k === 'line') for (let i = 0; i < Q.n; i++) put(e.px + Math.sin(a) * (1.5 + i * 2.1), e.pz + Math.cos(a) * (1.5 + i * 2.1), i * .07); else { put(A.x, A.z); for (let i = 1; i < Q.n; i++) { const b = Math.random() * 6.283, r = 2.5 + Math.random() * 4.5; put(A.x + Math.sin(b) * r, A.z + Math.cos(b) * r, i * .12); } }
    e.swing = 1; Sound.play('warn'); Raid.marked(e, zones.slice(was));
  }
  // the same marks, made by somebody else's game. They only hurt who takes part
  function warned(e, l) { for (const [x, z, r, t] of l) zones.push({ x, z, r, t, t0: Math.max(t, .1), e, look: Raid.on !== e.m.id }); e.swing = 1; if (Raid.on === e.m.id) Sound.play('warn'); }
  function stepZones(dt) {
    for (const z of zones) if ((z.t -= dt) <= 0) { const y = World.heightAt(z.x, z.z); Render.burst(z.x, y + .3, z.z, [z.e.m.col2, '#ff8a4a', '#6d6458'], 9, 3.4); if (!z.look && Math.hypot(P.x - z.x, P.z - z.z) < z.r && !(z.e.dead > 0)) { const d = soak(Core.zoneHit(S, z.e.m)); S.hp -= d; bear(d, z.e); UI.splat(d, P.x, y + 2, P.z, 'hurt'); UI.dirty(); Sound.play('hit'); } }
    if (zones.length) zones = zones.filter(z => z.t > 0); if (S.hp <= 0) die();
  }

  // ---- people: everybody follows their own day, see SCHED in lore.js ----
  const ACTS = { forge: 'craft', range: 'craft', lab: 'craft', field: 'pluck', pond: 'fish', wood: 'chop' }; let npcT = 0;
  function settle(e, x, z) { e.px = x; e.pz = z; e.route = null; e.moving = false; const o = e.spot, at = o.bed || o.seat || o.at; e.dead = e.place === 'home' && e.n.shop || o.gone ? 1 : 0; e.act = o.bed ? 'sleep' : o.seat ? 'sit' : o.act || ACTS[e.place]; if (at) { e.px = at[0]; e.pz = at[1]; } e.yaw = o.bed ? o.bed[2] : o.ry ?? Math.atan2(o.fx - e.px, o.fz - e.pz); }
  // a traveller goes up and down the road, with a rest at both ends; while you talk they stand still and are a little late afterwards
  function wander(e, dt, now) {
    const w = e.walk, V = 1.6, rest = 45, ends = 13, len = Math.max(20, w.l - ends * 2), one = len / V + rest; e.place = 'road'; if (e.talk) { e.late = (e.late || 0) + dt; e.moving = false; return; }
    const t = (now / 1000 + e.no * 71 - (e.late || 0)) % (one * 2), back = t > one, u = Math.min(1, (back ? t - one : t) * V / len), s = ends + (back ? 1 - u : u) * len; let i = e.wi || 1; while (i < w.at.length - 1 && w.at[i] < s) i++; while (i > 1 && w.at[i - 1] > s) i--; e.wi = i;
    const [a, b] = w.p[i - 1], [c, d] = w.p[i], k = (s - w.at[i - 1]) / (w.at[i] - w.at[i - 1] || 1), L = Math.hypot(c - a, d - b) || 1, side = back ? -.9 : .9; e.px = a + (c - a) * k + (d - b) / L * side; e.pz = b + (d - b) * k - (c - a) / L * side; e.moving = u < 1; const y = Math.atan2(c - a, d - b) + (back ? Math.PI : 0); let r = y - e.yaw || 0; r -= Math.round(r / 6.2832) * 6.2832; e.yaw = (e.yaw || 0) + r * Math.min(1, dt * 5);
  }
  // nobody stands where somebody else already stands: then it becomes the nearest free tile around, in the same room. A guide keeps the same object
  const ROOMY = 1.7, atOf = o => o.bed || o.seat || o.at || [o.x, o.z], inSpot = e => e.place === 'home' && e.n.shop;
  function ownSpot(e, o, g, all = npcs) {
    if (o.bed || o.seat || o.at || inSpot(e)) return o; const near = []; for (const q of all) if (q !== e && q.spot && !q.walk && !inSpot(q)) { const p = atOf(q.spot); if (Math.abs(p[0] - o.x) < 11 && Math.abs(p[1] - o.z) < 11) near.push(p); }
    const fits = (x, z, d) => near.every(p => Math.hypot(p[0] - x, p[1] - z) >= d); if (fits(o.x, o.z, 1.2)) return o;
    const r = World.roomAt(o.x, o.z), deep = Math.hypot(o.x - o.fx, o.z - o.fz) * .8, seen = new Set([o.x * 4096 + o.z]), l = [[o.x, o.z]]; let some = null;
    for (let i = 0; i < l.length && i < 400; i++) {
      const [x, z] = l[i]; if (i && Math.hypot(x - o.fx, z - o.fz) >= deep) { if (fits(x, z, ROOMY)) { some = l[i]; break; } if (!some && fits(x, z, 1)) some = l[i]; }
      for (const [a, b] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) { const X = x + a, Z = z + b, k = X * 4096 + Z; if (seen.has(k) || Math.hypot(X - o.x, Z - o.z) > 9 || World.isBlocked(X, Z) || World.roomAt(X, Z) !== r) continue; seen.add(k); l.push([X, Z]); }
    }
    if (!some) return o; return g ? Object.assign(g, { x: some[0], z: some[1] }) : { ...o, x: some[0], z: some[1] };
  }
  function stepNpcs(dt) {
    const now = Date.now(); npcT -= dt; const check = npcT <= 0; if (check) npcT = 1;
    for (const e of npcs) {
      const near = Math.abs(e.px - P.x) < 62 && Math.abs(e.pz - P.z) < 62;
      if (e.walk) { wander(e, dt, now); continue; }
      if (check) { const g = Tutor.guide(e), pl = g ? g.place || 'guide' : slotOf(e.n, now)[1]; if (g ? g !== e.spot : pl !== e.place) { const first = !e.place; e.place = pl; e.spot = ownSpot(e, g || World.spotFor(e.c, pl, e.no, e.door, e.n.look.post), g); if (first || !near || World.zoneAt(e.px, e.pz) !== World.zoneAt(e.spot.x, e.spot.z)) settle(e, e.spot.x, e.spot.z); else { e.dead = 0; e.act = null; e.route = World.path(...World.nearestFree(e.px, e.pz), e.spot.x, e.spot.z); } } }
      if (!e.route) continue; if (!near) { settle(e, e.spot.x, e.spot.z); continue; } if (e.talk) { e.moving = false; continue; } let left = dt * (e.place === 'guide' ? 5.2 : e.n.look.small ? 2.3 : 1.7); e.moving = true;
      while (left > 0 && e.route.length) { const [x, z] = e.route[0], d = Math.hypot(x - e.px, z - e.pz); if (d > .001) e.yaw = Math.atan2(x - e.px, z - e.pz); if (d <= left) { e.px = x; e.pz = z; e.route.shift(); left -= d; } else { e.px += (x - e.px) / d * left; e.pz += (z - e.pz) / d * left; left = 0; } }
      if (!e.route.length) settle(e, e.spot.x, e.spot.z);
    }
    if (!check) return;
    for (const e of npcs) e.mark = Talk.mark(S, e.n.id);
    // hidden things show while a quest asks for them; shy creatures come at their own hours
    const want = {}; for (const e of caches) { const l = want[e.d] || (want[e.d] = Core.questFinds(S, e.d)); e.dead = l.some(id => !(S.q[id][2] >> e.no & 1)) ? 0 : 1; }
    const h = hourOf(now); for (const e of mystics) { const q = e.q, hit = h => q.from < q.to ? h >= q.from && h < q.to : h >= q.from || h < q.to, on = (hit(h) || hit((h + 12) % 24)) && !(e.shy > now); if (on && e.dead) { e.dead = 0; e.px = e.hx; e.pz = e.hz; } if (!on) e.dead = 1; }
    if (awake()) for (const id in S.q) { const st = Core.questStep(S, id); if (!st || !/go|open/.test(st.do)) continue; if (st.do === 'open') { const ev = {}; if (st.key.startsWith('gate:')) { if (S.open.includes(st.key.slice(5))) { Core.questHit(S, 'open', st.key, 1, ev, id); emit(ev); } } else if (!S.q[id][2]) { S.q[id][2] = 1; for (const k in S.box) if (k.startsWith(st.key)) delete S.box[k]; } continue; } const p = World.places[st.key]; if (Math.hypot(P.x - p.x, P.z - p.z) < p.r) { const ev = {}; Core.questHit(S, 'go', st.key, 1, ev, id); emit(ev); } }
  }
  // roaming shared by monsters and shy creatures
  function roam(e, dt) {
    e.moving = false; e.wt = (e.wt || 0) - dt;
    if (e.go) { const [x, z] = e.go, d = Math.hypot(x - e.px, z - e.pz), s = dt * 1.3; if (d < s) e.go = null; else { e.px += (x - e.px) / d * s; e.pz += (z - e.pz) / d * s; e.yaw = Math.atan2(x - e.px, z - e.pz); e.moving = true; } }
    else if (e.wt <= 0) { e.wt = 3 + Math.random() * 7; const x = e.hx + (Math.random() * 7 - 3 | 0), z = e.hz + (Math.random() * 7 - 3 | 0); let ok = true; for (let i = 0; i <= 6; i++) if (World.isBlocked(Math.round(e.px + (x - e.px) * i / 6), Math.round(e.pz + (z - e.pz) * i / 6))) ok = false; if (ok) e.go = [x, z]; }
  }

  // ---- movement ----
  const keys = {};
  function move(dt) {
    const speed = 4.4 * (1 + Core.bl(S, 'S') + Core.meal(S, 'run') + Relic.sum(S, 'run')) * (P.wind > 0 ? 1.5 : 1); let kx = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0), kz = (keys.w || keys.arrowup ? 1 : 0) - (keys.s || keys.arrowdown ? 1 : 0); if (stick.on) { kx = stick.x; kz = -stick.y; }
    if (Math.hypot(kx, kz) > .15) {
      if (boss()) P.dodge = true; else { if (S.task) stop(); P.target = null; } P.path = []; P.via = P.intent = null; UI.hush(); const l = Math.max(1, Math.hypot(kx, kz)), a = Render.view.yaw, dx = (Math.sin(a) * kz - Math.cos(a) * kx) / l, dz = (Math.cos(a) * kz + Math.sin(a) * kx) / l, nx = P.x + dx * speed * dt, nz = P.z + dz * speed * dt;
      const f = (x, z) => !World.isBlocked(Math.round(x), Math.round(z)); if (f(nx, nz)) { P.x = nx; P.z = nz; } else if (f(nx, P.z)) P.x = nx; else if (f(P.x, nz)) P.z = nz; P.yaw = Math.atan2(dx, dz); return true;
    }
    let left = speed * dt; const had = P.path.length > 0;
    while (left > 0 && P.path.length) { const [x, z] = P.path[0], d = Math.hypot(x - P.x, z - P.z); if (d > .001) P.yaw = Math.atan2(x - P.x, z - P.z); if (d <= left) { P.x = x; P.z = z; P.path.shift(); left -= d; } else { P.x += (x - P.x) / d * left; P.z += (z - P.z) / d * left; left = 0; } }
    return had;
  }
  function stepMobs(dt) {
    if (Math.hypot(P.x - was[0], P.z - was[1]) > 15) calm = Math.max(calm, 4); was = [P.x, P.z]; if (calm > 0) calm -= dt; risky = calm <= 0 && exposed(); if (S.hp > Core.maxHp(S) * .5) P.flee = 0;
    const mad = mobs.filter(e => e.mad); for (const a of mad) for (const b of mad) if (a !== b) { const d = Math.hypot(a.px - b.px, a.pz - b.pz), w = .9 + (a.m.scale + b.m.scale) * .25; if (d < w) { const q = d > .05 ? (a.px - b.px) / d : 1, u = d > .05 ? (a.pz - b.pz) / d : 0, x = a.px + q * dt * 1.5, z = a.pz + u * dt * 1.5; if (!World.isBlocked(Math.round(x), Math.round(z))) { a.px = x; a.pz = z; } } }
    for (const e of mobs) {
      if (e.fall > 0) e.fall -= dt * 1.6; if (e.swing > 0) e.swing -= dt * 2.6; e.moving = false;
      if (e.dead > 0) { e.dead -= dt; if (e.dead <= 0) { e.hp = Core.mobStats(e.m).hp; e.px = e.hx; e.pz = e.hz; e.fall = 0; } continue; }
      const X = e.m.manual ? Raid : Party, led = X.follow(e, dt); if (led && !(e.m.manual ? P.mob === e && boss() : Party.inIt(e))) { if (e.fight > 0) e.fight = 5; continue; }
      if (e.mad) { if (!risky || dist(e) > RISK.lose || Math.hypot(e.px - e.hx, e.pz - e.hz) > RISK.home) { e.mad = 0; if (P.mob !== e && !Party.fights.has(e)) { e.fight = e.pulled = e.at = 0; e.hp = Core.mobStats(e.m).hp; e.wt = 1; } } else e.fight = 5; } else if (risky && !(e.fight > 0) && Math.abs(e.px - P.x) < 8 && Math.abs(e.pz - P.z) < 8 && angry(e)) provoke(e);
      if (e.fight > 0) {
        if (e.m.still) { if ((e.fight -= dt) <= 0) e.hp = Core.mobStats(e.m).hp; continue; } e.fight -= dt; if (e.at > .6) e.struck = 0; const A = X.aim(e), off = Math.hypot(A.x - e.px, A.z - e.pz); if (!led) e.yaw = Math.atan2(A.x - e.px, A.z - e.pz); if (e.fight <= 0) { e.hp = Core.mobStats(e.m).hp; e.wt = 0; e.pulled = 0; }
        if (e.hold > 0) { e.hold -= dt; if (!(e.m.manual && !boss())) continue; }      // held by roots or ice
        if (e.m.manual) { e.fight = 5; if (dist(e) > 27 || !boss()) { e.fight = 0; e.hp = Core.mobStats(e.m).hp; if (Raid.on === e.m.id) Raid.leave(); continue; } if (!led) e.pt = (e.pt ?? 2.5) - dt; if (!led && e.pt <= 0) { e.pt = 4.6 + BOSS_MOVES[e.m.pat[((e.pn || 0) + 1) % e.m.pat.length]].t; attack(e); } }
        // who is shot at comes closer, up to a point; walls and water stop it
        const gap = off, room = roomFor(e.m); if (!led && ROOM[e.m.look] && gap < room * .85 && gap > .1) { const s = dt * 1.6, nx = e.px - (A.x - e.px) / gap * s, nz = e.pz - (A.z - e.pz) / gap * s; if (!World.isBlocked(Math.round(nx), Math.round(nz))) { e.px = nx; e.pz = nz; } } // steps back when you stand under its chin
        if (!led && gap > Math.max(2.1 + e.m.scale * .3, room - .4) && (!A.me || Core.mode(S) !== 'sword' || Core.arm(S) === 'spear' || e.pulled) && Math.hypot(e.px - e.hx, e.pz - e.hz) < (e.m.manual ? 11 : 17)) { const s = dt * (e.m.manual ? 1.5 : e.mad ? RISK.speed : 2.3), nx = e.px + (A.x - e.px) / gap * s, nz = e.pz + (A.z - e.pz) / gap * s; if (!World.isBlocked(Math.round(nx), Math.round(nz))) { e.px = nx; e.pz = nz; e.moving = true; } }
        e.at = (e.at || 0) + dt; if (e.at >= 2.8 && !A.me) { e.at = 0; if (off < strikeFrom(e.m)) { e.swing = 1; e.struck = 1; } } else if (e.at >= 2.8 && dist(e) < strikeFrom(e.m)) { e.at = 0; e.swing = 1; e.struck = 1; const d = soak(Core.mobHit(S, e.m)); S.hp -= d; if (d) { P.flinch = 1; bear(d, e); } UI.splat(d || 'miss', P.x, World.heightAt(P.x, P.z) + 2, P.z, d ? 'hurt' : 'miss'); UI.dirty(); if (S.hp <= 0) die(); else if (e.mad && !S.task && !P.path.length && !P.intent && !P.flee && P.act !== 'walk') { setTask({ k: 'fight', id: e.m.id }, e, true); P.once = e; } } continue;
      }
      if (Math.abs(e.px - P.x) > 45 || Math.abs(e.pz - P.z) > 45) continue; if (e.m.still) continue; if (e.m.manual) { e.yaw = Math.atan2(P.x - e.px, P.z - e.pz); continue; } roam(e, dt);
    }
    for (const e of mystics) if (!e.dead && Math.abs(e.px - P.x) < 50 && Math.abs(e.pz - P.z) < 50 && !(e.watch > 0)) roam(e, dt); else if (e.watch > 0) { e.watch -= dt; e.moving = false; }
    for (const e of nodes) if (e.down > 0 && (e.down -= dt) <= 0) { e.down = 0; Render.nodeDown(e, false); }
    oreT += dt; for (const q of quarries.values()) if (q.wait.length && oreT - q.seen > 90) reopen(q, oreT);
  }
  let regen = 0;
  // the pet beside you grows: at full speed while you play by hand, a good deal slower while the character works on by itself, not at all when the game is closed
  let bond = 0; function grow(dt) { if (!S.pet || !here() || S.tut) return; if ((bond += dt) < 1) return; const l = Wild.raise(S, bond * (awake() ? 1 : .3)); bond = 0; if (l) { const p = Wild.PET[S.pet], st = Wild.stage(l); if (st > Wild.stage(l - 1)) { UI.toast(`${p.name} can become ${Chibi.NAMES[p.id][st - 1]}`, p.col2, 'In a fight it turns into a stronger form'); Sound.play('level'); Render.burst(P.x, World.heightAt(P.x, P.z) + 1, P.z, [p.col, p.col2, '#fff4c0'], 36, 4); } UI.log(`${p.name} is now level ${l}: ${Wild.help(p, l)}.`, 'good'); UI.dirty(); } }
  function tick(dt) {
    grow(dt);
    clock += dt; S.played += dt; P.act = 'idle'; P.prog = 0; P.was = P.now; P.now = null; P.beat = P.stand = null; if (P.swing > 0) P.swing -= dt * 2.6;
    if (S.buff && S.buff.left > 0) S.buff.left -= dt; if (S.meal && (S.meal.left -= dt) <= 0) { UI.log(`The ${itemName((S.meal.fine ? 'fine' : 'dish') + S.meal.t)} has worn off.`); S.meal = null; S.hp = Math.min(S.hp, Core.maxHp(S)); UI.dirty(); }
    if (P.wind > 0) P.wind -= dt; if (P.shell && (P.shell.t -= dt) <= 0) P.shell = null; for (let i = later.length - 1; i >= 0; i--) if ((later[i].t -= dt) <= 0) later.splice(i, 1)[0].f();
    regen += dt * (P.rest ? 12 : 1 + Core.meal(S, 'regen')); if (regen > 6) { regen = 0; if (S.hp < Core.maxHp(S)) { S.hp += 1 + (P.rest ? Core.maxHp(S) * .02 | 0 : 0); S.hp = Math.min(S.hp, Core.maxHp(S)); UI.dirty(); } }
    const moving = move(dt); if (moving) P.act = 'walk';
    if (P.via && !P.path.length) { const v = P.via; P.via = null; if (cheb(v.p, .6)) { pass(v.p); goto(v.x, v.z, v.reach); } }
    if (P.intent && !P.path.length && !P.via) { const e = P.intent; P.intent = null; if (cheb(e, .5)) { face(e); reached(e); } else if (World.zones[zoneOf(e)]?.lock && !S.open.includes(World.zones[zoneOf(e)].id)) UI.log('A heavy gate bars the way.', 'bad'); }
    else if (Duel.on) Duel.think(dt, moving); else if (Fest.on) Fest.think(dt, moving);
    else if (S.task && !P.intent) think(dt, moving);
    // finish the swing, also when the tree has just come down or the enemy fell
    if (P.beat && P.beat.pre != null) { const post = P.timer ? P.beat.post : 0; P.tail = post < .5 ? { act: P.act, post, at: P.beat.at, stand: P.stand } : null; } else if (P.tail && P.act === 'idle' && (P.tail.post += dt) < .5) { P.act = P.tail.act; P.stand = P.tail.stand; P.beat = { pre: 9, post: P.tail.post, at: P.tail.at }; } else P.tail = null;
    if (P.castT > 0) { const s = .75 - (P.castT -= dt); if (!moving) { P.act = 'cast'; P.stand = null; P.tail = null; P.beat = s < .25 ? { pre: .25 - s, post: 9 } : { pre: 9, post: s - .25 }; } }
    if (P.stove && P.act === 'idle' && UI.isOpen()) { P.act = 'craft'; P.stoveT = ((P.stoveT || 0) + dt) % .9; P.beat = { pre: .9 - P.stoveT, post: P.stoveT, at: 'range' }; } else if (!UI.isOpen()) P.stove = null;
    if (shots.length) stepShots(dt); if (Raid.on && !(S.task && S.task.k === 'fight' && S.task.id === Raid.on)) Raid.leave(); Raid.step(dt); Party.step(dt); Delve.step(dt); Duel.step(dt); Fest.step(dt); stepMobs(dt); stepNpcs(dt); Crew.step(dt); mend(dt); if (zones.length) stepZones(dt);
    // a new land counts once you have been in it for a moment
    below(dt); Hush.tick(dt); Clue.tick(dt); const zk = World.zoneAt(P.x, P.z), r = zk ? P.region : World.regionAt(Math.round(P.x), Math.round(P.z)); P.edge = r === P.region ? 0 : (P.edge || 0) + dt; if (P.edge > 1.2) { P.edge = 0; P.region = r; const T = TIERS[TIER_OF[r]]; UI.arrive(r, T.d === 'N' ? 'The heart of the world' : `${T.name} · level ${REQ(TIER_OF[r])}+${REQ(TIER_OF[r]) > Core.combat(S) + 12 ? ' · too strong for you now' : ''}`); if (!S.cnt['visit:' + r]) { S.cnt['visit:' + r] = 1; UI.dirty(); } }
    const town = World.towns.find(c => Math.hypot(c.x - P.x, c.z - P.z) < c.r - 2); if (town !== P.town) { P.town = town; if (town && clock > 2) UI.toast(town.name, TIERS[TIER_OF[town.d]].col, `${WEEK[dayOf(Date.now()) % 7]}, ${UI.clock()}`); }
    for (const e of stations) if (e.st === 'way' && !S.way[e.d] && dist(e) < 9) { S.way[e.d] = 1; UI.log('Waystone discovered: ' + TIERS[TIER_OF[e.d]].place + '.', 'good'); Sound.play('level'); }
  }

  // ---- caves, crypts and what is in them ----
  function pass(p) {
    const [x, z] = World.nearestFree(...p.go), Z = World.zones[p.to]; P.x = x; P.z = z; P.path = []; P.off = null; Object.assign(Render.view, { x, z, y: World.heightAt(x, z) }); Sound.play('door');
    if (p.stair) { if (!Z) P.region = World.regionAt(x, z); return UI.toast(p.name, '#ffe9b0', 'Wyndholt Castle'); } if (Z && Z.vale) { if (!Folk.guest) UI.toast(Z.name, Z.tint, `Your own ${Vale.stage(S).name.toLowerCase()}`); return; } if (Z) { const s = World.siteOf[Z.id], k = 'site:' + Z.id; UI.toast(Z.name, Z.tint, `Level ${s.lv[0]} to ${s.lv[1]}${s.lv[0] > Core.combat(S) + 12 ? ' · too strong for you now' : ''}`); if (!S.cnt[k]) S.cnt[k] = 1; } else P.region = World.regionAt(x, z);
  }
  let pulled = {}, trapT = 0;
  const things = ents.filter(e => /^(chest|lever|lock)$/.test(e.type)), boxId = e => e.id + e.no;
  // doors that were opened once stay open for this character; chests fill up again after a while
  function showThings() { const now = Date.now(); for (const e of things) { const o = S.open.includes(e.id); Render.thing(e, e.type === 'chest' ? S.box[boxId(e)] > now : o || !!pulled[boxId(e)]); if (e.type === 'lock') World.unlock(e.zone, o); } }
  const BOX_BACK = 20 * 60e3, plots = ents.filter(e => e.type === 'bed'); let bedT = 0;
  const atBeds = at => !(at === 'valley' && Folk.guest) && plots.some(e => !e.dead && e.at === at && dist(e) < (e.vale ? 9 : 7));
  // the beds near you show what grows in them; the picture only changes when a plant is a stage further
  function beds(all) { for (const e of plots) if (all || dist(e) < 60) if (!e.dead) Render.plot(e, e.vale && Folk.guest ? Crew.bed(e) : e.no < Wild.beds(S) ? Wild.bed(S, e.at, e.no) : 0); }
  function below(dt) {
    const Z = World.zones[zoneOn()]; if ((bedT -= dt) <= 0) { bedT = 2; beds(); } if ((trapT -= dt) <= 0) { trapT = .5; if (Z) showThings(); const c = !Z && World.marks.find(c => Math.hypot(c.x - P.x, c.z - P.z) < c.r + 1); if (c !== P.site) { P.site = c; if (c && clock > 2) { UI.toast(c.name, TIERS[TIER_OF[c.d]].col, c.lv ? `Level ${c.lv[0]} to ${c.lv[1]}` : c.way.say); S.cnt['site:' + c.id] = 1; } } const dry = !Z && World.sandAt(P.x, P.z) > .05; if (dry && !P.dry && clock > 2) UI.toast('The Glass Desert', '#f0d8a4', 'Level 55 to 70'); if (!Z) P.dry = dry; }
    if (Z && Z.traps) { P.hurt = (P.hurt || 0) - dt; const t = Date.now() / 1000; for (const [x, z, t0] of Z.traps) { const q = ((t + t0) % 4) / 4; if (q > .04 && q < .4 && P.hurt <= 0 && Math.hypot(P.x - x, P.z - z) < .65) { P.hurt = 1.2; const d = Math.max(2, Math.round(Core.maxHp(S) * .08)); S.hp -= d; P.flinch = 1; UI.splat(d, P.x, 2, P.z, 'hurt'); UI.dirty(); Sound.play('hit'); if (S.hp <= 0) die(); } } }
  }
  function handle(e) {
    if (e.type === 'portal') return pass(e);
    if (e.type === 'lock') return UI.log({ key: 'A heavy gate. There is a keyhole, and no key in it.', levers: `A heavy gate. Chains run into the walls, to ${World.zones[e.zone].keys} levers.`, order: 'The gate has no lock. Four marks are carved in it: one line, two, three, four.' }[e.how]);
    const Z = World.zones[e.zone], id = boxId(e), ev = { at: e };
    if (e.type === 'chest') { if (S.box[id] > Date.now()) return UI.log('Empty. Somebody will hide something here again.'); S.box[id] = Date.now() + BOX_BACK; Core.chest(S, World.siteOf[e.id].lv, TIER_OF[Z.d], ev); quest('open', e.id, 1, ev); showThings(); Sound.play('coin'); Render.burst(e.x, .9, e.z, ['#ffd23a', '#fff2b0', Z.tint], 26, 3); return emit(ev); }
    if (S.open.includes(e.id)) return UI.log('Nothing more happens. The gate is open.');
    if (e.order && Object.keys(pulled).filter(k => pulled[k] && k.startsWith(e.id)).length !== e.no) { for (const k in pulled) if (k.startsWith(e.id)) delete pulled[k]; const d = Math.round(Core.maxHp(S) * .1); S.hp = Math.max(1, S.hp - d); UI.splat(d, P.x, 2, P.z, 'hurt'); Sound.play('no'); UI.log('The stones go dark, and something sharp hits you. Mind the order.', 'bad'); return showThings(); }
    pulled[id] = 1; Sound.play('orebreak'); const n = Object.keys(pulled).filter(k => k.startsWith(e.id)).length; Render.burst(e.x, 1.2, e.z, ['#ffe27a', Z.tint], 14, 2);
    if (n >= Z.keys) { S.open.push(e.id); pulled = {}; UI.toast(e.key ? 'You found the key' : 'The gate opens', '#ffd23a', 'Deeper inside, iron grinds over stone'); Sound.play('level'); quest('open', 'gate:' + e.id, 1, ev); emit(ev); } else UI.log(e.order ? `The stone lights up. ${Z.keys - n} to go.` : `The lever clicks. ${Z.keys - n} to go.`, 'good');
    showThings(); UI.dirty();
  }

  // ---- player actions ----
  // arrived at something that is not a job
  function reached(e) {
    if (e.vale && e.type === 'portal' && Visit.gate(e)) return; if (e.delve && e.type !== 'mob') return Delve.touch(e); if (/^(portal|lock|chest|lever)$/.test(e.type)) return handle(e); if (e.type === 'odd') return Hush.touch(e); if (/^(clue|soul|ride)$/.test(e.type)) return Clue.touch(e);
    if (e.type === 'bed') return e.vale && Folk.guest ? UI.log(`The farm beds of ${Folk.guest.n}.`) : UI.openWin('farm', e.at); if (e.st === 'market' || e.clerk) return MarketUI.open('ge'); if (e.fest) return Fest.meet(e); if (e.type === 'station') return UI.open(e.st, e); if (e.type === 'monument') return UI.open('heart'); if (e.type === 'board') return UI.openWin('board', e.d); if (e.type === 'sign') return UI.openWin('road'); if (e.hand !== undefined) return Crew.meet(e); if (e.type === 'npc') return UI.talk(e); if (e.type === 'player') return UI.openWin('mate', e.id); if (e.type === 'idler') return UI.openWin('idler', e.id);
    if (e.type === 'till' && !e.shop) return UI.openWin('inn', e.at);
    if (e.vale && e.type === 'door') return UI.log(`${Folk.guest ? Folk.guest.n + "'s" : 'Your'} ${e.name.toLowerCase()}.`); if (e.type === 'door' || e.type === 'till') { const at = npcs.filter(n => n.c.id === e.at && n.door === e.no); if (e.shop) { const k = at[0]; if (k.place === 'counter' && !k.moving) return UI.openWin('store', e.shop, e.at); if (k.dead && Talk.mark(S, k.n.id)) return UI.talk(k, true); UI.log(`${k.n.name} is not behind the counter. A note says: "Take what you need and leave the coins in the box."`); return UI.openWin('store', e.shop, e.at); } return UI.log(e.no === 0 ? `The inn of ${CITY[e.at]}. Rest at the bar.` : at.length ? `The home of ${at.map(n => n.n.name).join(' and ')}.` : 'Nobody lives here right now.'); }
    const ev = { at: e }; if (e.type === 'cache') { if (!e.dead && Core.questFind(S, e.d, e.no, ev)) { e.dead = 1; Sound.play('coin'); Render.burst(e.x, e.y + .6, e.z, ['#fff2b0', '#f2c14a'], 16, 3); emit(ev); } return; }
    if (e.type === 'stone') { Core.codexAdd(S, e.key, ev); emit(ev); return UI.openWin('stone', e.key); }
    if (e.type === 'mystic') { if (dist(e) < 2.4) { e.shy = Date.now() + 90000; e.dead = 1; Render.burst(e.px, e.y + .6, e.pz, e.q.col2, 14, 3); return UI.log(`Too close. The ${e.q.name} slips away.`, 'bad'); } e.watch = 6; const isNew = Core.codexAdd(S, e.q.id, ev); emit(ev); UI.log(e.q.say, 'good'); if (isNew) UI.toast(e.q.name, TIERS[TIER_OF[e.q.d]].col, 'New in your codex'); }
  }
  function rest() { S.hp = Core.maxHp(S); UI.dirty(); UI.log('A warm bed and a hot meal. You feel like new.', 'good'); }
  function use(e) { lastInput = performance.now(); UI.hush(); if (e.type === 'node') return setTask({ k: 'gather', kind: e.kind, t: e.t }, e, true); if (e.type === 'mob') return setTask({ k: 'fight', id: e.m.id }, e, true); if (S.task) setTask(null); P.target = e; P.intent = e; if (cheb(e, .3)) P.path = []; else if (e.front || e.spot && e.spot.front && !e.route) goto(...(e.front || e.spot.front)); else goto(e.px ?? e.x, e.pz ?? e.z, World.roomAt(e.px ?? e.x, e.pz ?? e.z) ? 1 : Math.floor(e.reach)); if (!P.path.length && !cheb(e, .5)) P.intent = null; }
  function walk(x, z) { lastInput = performance.now(); UI.hush(); if (boss()) P.dodge = true; else { if (S.task) stop(); P.target = null; } P.intent = null; P.via = null; goto(x, z); Render.setMark(x, z); }
  function travel(d) { jump(...World.outposts[d]); Render.burst(P.x, 1.5, P.z, TIERS[TIER_OF[d]].col, 30, 4); }
  function jump(a, b) { const [x, z] = World.nearestFree(a, b); setTask(null); P.path = []; P.via = null; P.x = x; P.z = z; Render.view.x = x; Render.view.z = z; Render.raiseNear(x, z, true); Sound.play('level'); }

  // ---- saving: this device first, then the account so phone and pc share one character ----
  const Cloud = { ref: null, state: 'zoeken', busy: false, last: 0, n: 0, base: 0, un: 0 }, SEAT = 'shards-sync-seat', TAB = 'shards-idle-tab', seat = () => window.ShardsSync && ShardsSync.seat, synced = () => !Net.server && !!seat() && !!ShardsSync.getCode() && window.ShardsOnline !== false;
  function pack() { S.t = Date.now(); S.pos = [Math.round(P.x), Math.round(P.z)]; return JSON.stringify(S); }
  // gives true when the save is on its way to the other devices
  function save(cloud) { if (paused) return false; const j = pack(); Village.backup(); try { localStorage.setItem(KEY, j); if (synced()) localStorage.setItem(SEAT, JSON.stringify({ n: Cloud.base, un: Math.round(Cloud.un) })); } catch (e) { } if (!cloud || !Cloud.ref || Cloud.busy) return false; const un = Cloud.un; Cloud.busy = true; Cloud.last = S.t; Cloud.ref.set({ dev: DEV, t: S.t, n: Cloud.n || undefined, json: j, end: cloud === 'end' ? 1 : undefined }, () => { Cloud.un = Math.max(0, Cloud.un - un); }).then(() => { Cloud.state = 'ok'; }, () => { Cloud.state = 'fout'; }).then(() => { Cloud.busy = false; }); return true; }
  function load(o) {
    // a device with an older app saves without the newer parts: keep what this device knows about them for the same character
    if (o && !o.nv && S.made && o.made && o.name === S.name) { o = { ...o, xp: { ...o.xp } }; for (const k of ['hunt', 'log', 'pets', 'pet', 'farm']) if (o[k] === undefined) o[k] = S[k]; for (const k of ['hunting', 'farming']) o.xp[k] = Math.max(o.xp[k] || 0, S.xp[k] || 0); }
    if (o && !o.rel && S.made && o.made && o.name === S.name) o = { ...o, rel: S.rel }; if (o && !o.grow && S.made && o.made && o.name === S.name) o = { ...o, grow: S.grow };
    // the same for weapons that an older app does not know
    if (o && (o.nv || 0) < 2 && S.made && o.made && o.name === S.name) { o = { ...o, gear: { ...o.gear }, bank: { ...o.bank } }; for (const a in ARMS) if (GEAR[a].base) { const g = GEAR[a].slot; if (o.gear[g] == null && S.gear[g] != null) o.gear[g] = S.gear[g]; for (const i in S.bank) if (i.replace(/\d+$/, '') === a && !o.bank[i]) o.bank[i] = S.bank[i]; } }
    S = Core.clean(Village.rescue(o)); api.S = S; if (window.Market) Market.adopt(); Village.load(); const [x, z] = World.nearestFree(...S.pos); P.x = x; P.z = z; pulled = {}; showThings(); beds(true); Object.assign(P, { path: [], via: null, node: null, mob: null, trip: null, intent: null, target: null, timer: 0, wait: 0, rest: false, region: World.regionAt(...World.above(x, z)) }); Object.assign(Render.view, { x, z });
    Render.quality(S.opt.gfx); catchUp((Date.now() - S.t) / 1000); UI.dirty();
  }
  function catchUp(sec) { if (sec < 5) return; if (boss()) stop('You lost sight of the boss.'); const more = Core.more; Core.more = 0; const ev = Core.offline(S, sec); Core.more = more; P.node = P.mob = P.trip = null; P.path = []; if (sec > 60 && (ev.xp || ev.stopped)) UI.away(ev); else UI.dirty(); }
  // on our own server the save belongs to a key that this device keeps; the newest device plays, an older one pauses
  async function online(bootT) {
    try {
      const d = await Net.load(); if (d && d.t > Math.max(bootT, Cloud.last)) load(JSON.parse(d.json)); Cloud.base = d ? d.t : 0; Cloud.ref = { set: Net.store }; Cloud.state = 'ok'; if (!d) save(true);
    } catch (e) { Cloud.state = 'fout'; setTimeout(() => { if (!Cloud.ref) online(S.t); }, 20000); }
  }
  // the device that stopped just now has sent its last bit of progress: take that along
  async function recheck() { try { const d = await Net.load(); if (d && Cloud.ref && d.t > Math.max(Cloud.base || 0, Cloud.last)) { Cloud.base = d.t; load(JSON.parse(d.json)); } } catch (e) { /* the next save settles it */ } }
  // another device took over: wait here until the player comes back to this one
  function yield_() { if (paused) return; save(true); paused = true; Cloud.ref = null; UI.elsewhere(async () => { try { const d = await Net.load(); if (d) load(JSON.parse(d.json)); } catch (e) { /* offline: go on with what this device has */ } paused = false; prev = performance.now(); Net.connect(); online(S.t); }); }
  // ---- one character on a phone and a computer. Only the device that has the seat plays and saves (crosssave.js). Whoever opens the game or
  // presses "Play here" takes the seat; the other sends its last bit, leaves the world and waits. After every lost connection, and when a phone
  // wakes up, we first look who has the seat now: until then nothing is saved for the others and no deal or gift comes in.
  let round = 0, joining = false, took = false, resting = 0; const gave = {};
  const until = (f, ms) => new Promise(res => { const t = performance.now(), i = setInterval(() => { const v = f(); if (v || performance.now() - t > ms) { clearInterval(i); res(v); } }, 60); });
  const goOn = () => { paused = false; prev = performance.now(); wall = Date.now(); UI.elsewhere(null); };
  async function join(how) {
    const B = window.ShardsBus; if (!synced()) { Cloud.ref = null; Cloud.n = Cloud.base = 0; round++; joining = false; Cloud.state = 'geen'; if (B) B.hold(false); if (window.Market) Market.adopt(true); return; }
    const K = seat(), my = ++round, here = how === 'here'; joining = true; took = false; Cloud.ref = null; B.hold(true);
    if (how === 'boot') { try { const b = JSON.parse(localStorage.getItem(SEAT)); if (b) { Cloud.base = Math.max(0, Math.floor(+b.n)) || 0; Cloud.un = Math.max(0, +b.un) || 0; } } catch (e) { } if (navigator.onLine !== false) { paused = true; UI.elsewhere(null, 'wait'); } } else if (here) UI.elsewhere(null, 'wait');
    try {
      const l = await K.look(how === 'boot' ? 8000 : 15000); if (my !== round) return;
      if (!l) { joining = false; Cloud.state = 'fout'; if (here) return UI.elsewhere(() => resume(), 'line'); goOn(); B.hold(false); return; }      // no connection: play on with what is here, and look again as soon as there is one
      const c = l.seat; let n = Cloud.n;
      if (c && c.dev === DEV && n && !Cloud.old) { if (c.off) K.say({ dev: DEV, n }, true); }
      else {
        if (!how && c && !c.off && (c.n > Cloud.base || n && c.n === n && c.dev > DEV)) { joining = false; return yieldTo(); }
        n = Cloud.n = Math.max(c ? c.n : 0, l.save && l.save.n || 0, Cloud.base) + 1; took = true; if (c) delete gave[c.dev]; K.say({ dev: DEV, n }, true);
        if (c && !c.off && c.n !== Cloud.base) { const g = await until(() => my !== round || gave[c.dev], 2500); if (g && g.t) await until(() => my !== round || K.save() && K.save().t >= g.t, 3000); } if (my !== round) return;
        const R = K.save(); let newer = !!R && typeof R.json === 'string'; if (newer && S.made && !Cloud.old) newer = Number.isInteger(R.n) && Cloud.base && R.n !== Cloud.base ? R.n > Cloud.base : R.t > S.t;
        if (newer) { const o = JSON.parse(R.json); const sum = q => Object.values(q && q.xp || {}).reduce((m, v) => m + (+v || 0), 0), back = S.made && (!o.made || sum(o) < sum(S) - 50);      // never go back to less without asking
          if (!((Cloud.un > 60 && o.made || back) && S.made && how !== 'load' && await new Promise(res => UI.elsewhere(res, 'pick', { a: [Core.clean(o), R.t], b: [S, S.t] })) === 'b')) { if (S.made && Cloud.un > 60) try { localStorage.setItem('shards-sync-backup', JSON.stringify(S)); } catch (e) { } load(o); Cloud.un = 0; } } if (my !== round) return;
        Cloud.base = n; Cloud.old = 0;
      }
      joining = false; Cloud.ref = ShardsSync.ref; Cloud.state = 'ok'; goOn(); if (window.Market) Market.adopt(true); save(true); B.hold(false);
    } catch (e) { console.error(e); if (my !== round) return; joining = false; Cloud.state = 'fout'; goOn(); B.hold(false); }
  }
  // another device has the seat now. old: a game from before 0.49, that only sends its save
  function yieldTo(old) {
    if (paused && !joining) return; const B = window.ShardsBus, K = seat(); round++; joining = false; if (window.Market && Market.session) Market.tradeCancel();
    if (Cloud.ref) { if (!old) { save('end'); K.say({ dev: DEV, n: Cloud.n, k: 'gave', t: S.t }, false); } else save(false); } else if (!paused) save(false); Cloud.old = old ? 1 : 0;
    paused = true; Cloud.ref = null; B.hold(true); B.bye(); clearTimeout(resting); resting = setTimeout(() => B.rest(true), 900); UI.elsewhere(() => resume());
  }
  function resume() { clearTimeout(resting); joining = true; window.ShardsBus.rest(false); join('here'); }
  if (window.ShardsBus) window.ShardsBus.onLine(on => { if (!synced()) return; if (!on) { if (!paused) { Cloud.ref = null; Cloud.state = 'fout'; } } else if (!joining && !paused && api.on) join(); });
  // the same browser with the game open twice: the tab that opened last plays
  addEventListener('storage', e => { if (e.key !== TAB || !e.newValue || e.newValue === DEV || paused && !joining || Net.server) return; round++; joining = false; paused = true; Cloud.ref = null; const B = window.ShardsBus; if (B) { B.hold(true); B.bye(); setTimeout(() => B.rest(true), 500); } UI.elsewhere(() => location.reload(), 'tab'); });
  function watch() {
    const K = seat(); if (!K) return; K.on(d => { if (d.k === 'gave') { gave[d.dev] = d; return; } if (d.k === 'here') return; if (d.k === 'ask') { if (Cloud.ref && !paused && performance.now() - told > 1500) { told = performance.now(); K.say({ dev: DEV, n: Cloud.n, k: 'here' }, false); save(true); } return; } if (d.dev === DEV || d.off || !Cloud.n || joining && !took || paused && !joining) return; if (d.n > Cloud.n || d.n === Cloud.n && d.dev > DEV) yieldTo(); });
    let back = 0, told = 0; ShardsSync.ref.onSnapshot(s => { const v = s.exists && s.data(); if (!v || v.dev === DEV || !Cloud.ref || paused) return; if (v.n === undefined) { if (v.t > Cloud.last) yieldTo(1); } else if (v.n > Cloud.n) yieldTo(); else if (v.n < Cloud.n && performance.now() - back > 5000) { back = performance.now(); save(true); } });
    addEventListener('pagehide', () => { if (!paused && Cloud.ref) K.say({ dev: DEV, n: Cloud.n, off: 1 }, true); }); addEventListener('pageshow', e => { if (e.persisted && !paused && Cloud.ref) K.say({ dev: DEV, n: Cloud.n }, true); });
  }
  async function cloud(bootT) {
    if (Net.server) return online(bootT); if (seat()) return join('boot');
    try {
      const c = window.claude; if (!c || !c.use) { Cloud.state = 'geen'; return; } const [db, user] = await Promise.all([c.use('db'), c.use('user')]); const id = user && await user.id(); if (!db || !id) { Cloud.state = 'geen'; return; }
      const ref = db.doc('data/users/' + id + '/save'), snap = await ref.get(), d = snap.exists ? snap.data() : null; if (d && d.t > bootT) load(JSON.parse(d.json)); else if (!d && snap.metadata && snap.metadata.fromCache) { Cloud.state = 'fout'; return; }
      Cloud.ref = ref; Cloud.state = 'ok'; const since = Date.now(); save(true);
      ref.onSnapshot(s => { const v = s.exists && s.data(); if (v && v.dev !== DEV && v.t > Math.max(since, Cloud.last)) { paused = true; UI.elsewhere(() => { load(JSON.parse(v.json)); paused = false; prev = performance.now(); save(true); }); } }, () => { Cloud.state = 'fout'; });
    } catch (e) { Cloud.state = 'fout'; }
  }

  // ---- input ----
  const cv = Render.cv, view = Render.view, ptr = new Map(), stick = { on: false, x: 0, y: 0 }; let drag = null, pinch = 0, hold = 0;
  function tap(x, y) { UI.closeMenu(); if (Village.tap(x, y) || Fest.tap(x, y)) return; const h = Render.pick(x, y); if (h.ents.length) { const n = Tutor.on && Tutor.now, w = n && n.at && n.at(S), e = h.ents.includes(w) ? w : h.ents[0]; if (boss() && e.m !== MOB[S.task.id] && h.ground) return walk(...h.ground.map(Math.round)); Render.setMark(e.px ?? e.x, e.pz ?? e.z, true); use(e); } else if (h.ground) walk(...h.ground.map(Math.round)); Sound.wake(); }
  // the camera follows the fingers or the wheel at once
  let mid = [0, 0]; const zoom = k => { view.dist = Math.min(30, Math.max(5, view.dist * k)); view.quick = .5; };
  function menu(x, y) { if (Village.on) return; const h = Render.pick(x, y); UI.menu(x, y, h.ents.slice(0, 4), h.ground && (() => walk(...h.ground.map(Math.round)))); }
  cv.addEventListener('pointerdown', e => { lastInput = performance.now(); cv.setPointerCapture(e.pointerId); ptr.set(e.pointerId, [e.clientX, e.clientY]); if (ptr.size === 1) { drag = { x: e.clientX, y: e.clientY, moved: e.button > 0 ? .1 : 0, b: e.button, t: performance.now() }; clearTimeout(hold); if (e.pointerType !== 'mouse') hold = setTimeout(() => { if (drag && drag.moved < 8 && ptr.size === 1 && !UI.making) { menu(drag.x, drag.y); drag = null; } }, 480); } else { drag = null; clearTimeout(hold); const [a, b] = [...ptr.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; } });
  // turning with the mouse: the pointer is held in place, so it can't leave the game. Where the browser refuses that, the view keeps turning while the pointer is against the edge of the screen
  const held = () => document.pointerLockElement === cv, look = (dx, dy) => { view.yaw -= dx * .007; view.pitch = Math.min(1.35, Math.max(.28, view.pitch + dy * .005)); };
  function grip() { if (drag.grip || !cv.requestPointerLock) return; drag.grip = performance.now(); try { const p = cv.requestPointerLock(); if (p && p.catch) p.catch(() => { }); } catch (e) { } }
  const letGo = () => { if (held()) document.exitPointerLock(); };
  document.addEventListener('pointerlockchange', () => { if (held() ? !drag : drag && drag.locked) { drag = null; ptr.clear(); letGo(); } else if (drag) drag.locked = held(); });
  setInterval(() => { if (drag && drag.edge && !held()) look(drag.edge[0] * 9, drag.edge[1] * 7); }, 16);
  cv.addEventListener('pointermove', e => {
    if (e.pointerType === 'mouse' && ptr.has(e.pointerId) && !e.buttons) { if (!drag || !drag.grip || !held() && performance.now() - drag.grip > 400) up(e); return; }
    if (held() && drag) { const f = v => Math.max(-160, Math.min(160, v || 0)); return look(f(e.movementX), f(e.movementY)); }
    if (!ptr.has(e.pointerId)) { if (e.pointerType === 'mouse') hover = [e.clientX, e.clientY]; return; } const o = ptr.get(e.pointerId); ptr.set(e.pointerId, [e.clientX, e.clientY]);
    if (ptr.size === 2) { const [a, b] = [...ptr.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) { zoom(pinch / d); const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2; view.yaw -= (mx - mid[0]) * .006; view.pitch = Math.min(1.35, Math.max(.28, view.pitch + (my - mid[1]) * .004)); mid = [mx, my]; } else mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; pinch = d; return; }
    if (!drag) return; drag.moved += Math.hypot(e.clientX - o[0], e.clientY - o[1]); if (drag.moved > 7) { look(e.clientX - o[0], e.clientY - o[1]); if (e.pointerType === 'mouse') { grip(); const L = screen.availLeft || 0, U = screen.availTop || 0, x = e.screenX - L, y = e.screenY - U; drag.edge = drag.moved < 40 ? null : [x <= 1 ? -1 : x >= screen.availWidth - 2 ? 1 : 0, y <= 1 ? -1 : y >= screen.availHeight - 2 ? 1 : 0]; } }
  });
  const up = e => { clearTimeout(hold); ptr.delete(e.pointerId); pinch = 0; if (drag && drag.moved < 7 && e.type === 'pointerup') drag.b === 2 ? menu(e.clientX, e.clientY) : UI.making || tap(e.clientX, e.clientY); drag = null; letGo(); if (ptr.size === 1) { const [x, y] = [...ptr.values()][0]; drag = { x, y, moved: 99, b: 0, t: 0 }; } };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('contextmenu', e => e.preventDefault());
  cv.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(Math.max(-60, Math.min(60, e.deltaMode ? e.deltaY * 20 : e.deltaY)) * .0018)); }, { passive: false });
  addEventListener('keydown', e => { if (e.key === 'Escape' && !Village.on) { if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) e.target.blur(); return UI.back(); } if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || e.ctrlKey || e.metaKey) return; const k = e.key.toLowerCase(); if (UI.key(k)) return e.preventDefault(); if (k === 'q' || k === 'e') { view.yaw += k === 'q' ? .25 : -.25; return; } if (/^(w|a|s|d|arrow.*)$/.test(k) && !UI.isOpen()) { keys[k] = true; lastInput = performance.now(); if (k.startsWith('arrow')) e.preventDefault(); } });
  addEventListener('keyup', e => { delete keys[e.key.toLowerCase()]; }); addEventListener('blur', () => { for (const k in keys) delete keys[k]; });
  let hover = null, hoverT = 0;

  // ---- loop ----
  let prev = performance.now(), wall = Date.now(), T = 0, st = 0, ct = 0, skip = 0, last = 0;
  function loop(now) {
    requestAnimationFrame(loop); const w = Date.now(); if (paused) { prev = now; wall = w; return; }
    if (synced()) Cloud.un += Math.min(.25, (now - prev) / 1000); if (w - wall > 5000) { catchUp((w - wall) / 1000); prev = now; } wall = w;
    // 60 pictures a second is enough on a 120 Hz screen, and keeps the phone cool. After a minute without touches half of that, after ten minutes a third
    if (now - prev < 10) return; const rest = now - lastInput; if (rest > 60000 && skip++ % (rest > 600000 ? 3 : 2)) { last = 0; return; } if (last && rest < 60000) Render.pace(now - last); last = now; let dt = Math.min(.25, (now - prev) / 1000); prev = now; T += dt;
    for (let d = dt; d > 0; d -= .05) tick(Math.min(.05, d));
    draw(dt);
    if (hover && now - hoverT > 90) { hoverT = now; const h = Render.pick(...hover); UI.hover(h.ents[0]); hover = null; }
    if ((st += dt) > 8) { st = 0; save(false); } if ((ct += dt) > 40) { ct = 0; save(true); }
  }
  function draw(dt) {
    const tool = S.task ? S.task.k === 'gather' ? GATHER[S.task.kind].tool : S.task.k === 'fight' ? Core.arm(S) : null : Core.mode(S) !== 'sword' || S.gear[Core.slot(S)] != null ? Core.arm(S) : null; Render.flying(Duel.on ? Duel.shots : shots); const jig = P.act === 'dance', hold = jig ? null : P.act === 'craft' ? { forge: 'hammer', wood: 'saw', range: 'ladle', lab: 'pestle' }[P.beat && P.beat.at] : P.act === 'cast' && Core.mode(S) !== 'staff' && S.gear.staff != null ? 'staff' : Fest.tool || tool; Spark.step(dt, P, T); Render.player(UI.making ? { gear: {}, look: UI.making } : jig ? { ...S, gear: { ...S.gear, shield: null, tome: null } } : S, UI.making ? null : hold); Render.zones(zones); Net.frame(S, P, dt, hold); Render.frame(P, dt, T); UI.frame(S, P, dt);
  }
  function start() {
    let o = null; try { o = JSON.parse(localStorage.getItem(KEY)); } catch (e) { } const hot = window.claude && window.claude.hot; if (!o && hot && hot.data && hot.data.save) o = hot.data.save;
    if (hot && hot.snapshot) hot.snapshot(() => ({ save: JSON.parse(pack()) }));
    const bootT = o && Number.isFinite(o.t) ? o.t : 0; if (o) load(o); else { Render.quality('auto'); UI.log('Welcome to Velmora.', 'good'); }
    lastInput = performance.now(); Render.player(S, null); api.on = true; try { localStorage.setItem(TAB, DEV); } catch (e) { } watch(); cloud(bootT); Net.start(); requestAnimationFrame(loop); addEventListener('visibilitychange', () => { if (document.hidden) save('end'); }); addEventListener('pagehide', () => { save('end'); if (window.ShardsBus && window.ShardsBus.bye) window.ShardsBus.bye(); });
  }
  const api = { join, people: stepNpcs, ownSpot, readySpecial, fallen, gone, warned, atBeds, beds, poke: (x, y) => { if (Render.pick(x, y).ents.length) tap(x, y); }, cast, gild, coolOf, cool, around, isPulled: e => !!pulled[boxId(e)], lead: () => { npcT = 0; }, yield_, recheck, leave() { paused = true; }, get paused() { return paused; }, rest, byHand, awake, here, RISK, get risky() { return risky; }, soon() { calm = 0; }, touch: () => { lastInput = performance.now(); }, get zones() { return zones; }, npcs, S, P, Cloud, stick, start, setTask, stop, use, walk, travel, jump, save, load, tick, draw, emit, wipe() { load(Core.fresh()); save(true); }, code: () => btoa(unescape(encodeURIComponent(pack()))) };
  return api;
})();
