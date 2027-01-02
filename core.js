// Game rules: state, XP, combat maths, crafting and offline progress.
// Pure functions on a state object: no DOM, no three.js. This is the part a multiplayer server would run.
const Core = (() => {
  const MAX_LV = 99, OFFLINE_CAP = 12 * 3600;
  const OLD_AT = [0, 0], XP_AT = [0, 0]; for (let l = 2; l <= MAX_LV; l++) OLD_AT[l] = Math.floor(800 * (Math.pow(1.1, l - 1) - 1));
  // The road to the top is long on purpose (Jari, 2027-01-02): the first levels come quickly, level 50 takes an evening or three, level 99 about 300 hours.
  // STEEP = how many times longer a level takes than it did up to app 0.37, at levels 2, 10, 20, 40, 65 and 99
  const STEEP = [[2, 1.2], [10, 1.8], [20, 3.2], [40, 5], [65, 5], [99, 2.9]], steep = l => { for (let i = 1; i < STEEP.length; i++) { const [a, p] = STEEP[i - 1], [b, q] = STEEP[i]; if (l <= b) return p + (q - p) * (l - a) / (b - a); } return 1; };
  for (let l = 2; l <= MAX_LV; l++) XP_AT[l] = Math.round(XP_AT[l - 1] + (OLD_AT[l] - OLD_AT[l - 1]) * steep(l));
  // a save from before that: every level stays, and so does the part of the next one that was already done
  const stretch = xp => { let l = 1; while (l < MAX_LV && OLD_AT[l + 1] <= xp) l++; return l >= MAX_LV ? XP_AT[l] + (xp - OLD_AT[l]) : XP_AT[l] + (xp - OLD_AT[l]) / (OLD_AT[l + 1] - OLD_AT[l]) * (XP_AT[l + 1] - XP_AT[l]); };
  // Work that goes on by itself (the Auto tab, or while you are away) is slower than playing: a quarter of the pace for a third of the XP.
  // Crafting eats materials, so there the XP stays whole and only the pace drops.
  const IDLE = { pace: 1 / 4, xp: 1 / 3, craft: 1 / 16 };
  const levelOf = xp => { let a = 1, b = MAX_LV; while (a < b) { const m = (a + b + 1) >> 1; XP_AT[m] <= xp ? a = m : b = m - 1; } return a; };
  const rnd = Math.random, ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));

  function fresh() {
    const xp = {}; for (const k in SKILLS) xp[k] = 0;
    return { v: 1, t: Date.now(), xp, coins: 0, bag: [], bagSize: 28, bank: {}, kit: 1, gear: { pick: 0, axe: 0, rod: 0 }, shards: {}, bless: {}, domain: null, faction: null, cnt: {}, q: {}, qd: {}, qc: {}, track: null, codex: {},
      style: 'attack', melee: 'attack', spell: null, hp: 12, task: null, buff: null, pos: [0, 5], map: 4, mt: 1, open: [], box: {}, made: 0, tut: [0, 0, 0, 0], les: {}, way: { N: 1 }, opt: { sound: 1, sfx: 100, music: 50, gfx: 'auto', autogear: 1 }, played: 0, name: '', look: cleanLook(), prism: 0, arm: {}, slots: ['burst', null, null, null, null], meal: null, hush: { t: [], b: 0, k: 0 }, nv: 2, cv: 2, vil: Vale.fresh(), own: {}, rel: Relic.fresh(), fest: Fest.fresh(), ...Wild.fresh() };
  }
  // what a newer version of the game has put in the save and this one does not know: carried along unchanged, up to a limit
  const KNOWN = new Set([...Object.keys(fresh()), 'cards', 'kit', 'box']);
  function unknown(o, s) { const x = {}; let room = 60000; for (const k in o) if (!KNOWN.has(k) && /^[a-zA-Z]\w{0,15}$/.test(k) && !(k in Object.prototype)) { const j = JSON.stringify(o[k]); if (j && (room -= j.length) > 0) x[k] = JSON.parse(j); } Object.assign(s, x); for (const k in o.xp || {}) if (!SKILLS[k] && /^[a-z]{3,14}$/.test(k) && Number.isFinite(o.xp[k]) && Object.keys(s.xp).length < 40) s.xp[k] = Math.min(2e8, Math.max(0, o.xp[k])); }
  // Rebuild a state from untrusted input (old save, pasted code): only known keys and finite numbers survive.
  // Saves from before the metals (no mt): one metal per land then, now it becomes the metal of the same level.
  function clean(o) {
    const s = fresh(); if (!o || typeof o !== 'object') return s;
    if (!o.mt) { const up = i => { const m = typeof i === 'string' && /^([a-z]+)(\d)$/.exec(i); return m && isMetal(m[1]) && m[2] < 9 ? m[1] + METAL_AT[m[2]] : i; }, b = {}; for (const i in o.bank || {}) b[up(i)] = o.bank[i];
      o = { ...o, bank: b, bag: Array.isArray(o.bag) ? o.bag.map(up) : o.bag, gear: { ...o.gear }, task: o.task && o.task.k === 'craft' ? { ...o.task, id: up(o.task.id) } : o.task, cnt: Object.fromEntries(Object.entries(o.cnt || {}).map(([k, v]) => [up(k), v])) }; for (const k in GEAR) if (GEAR[k].metal && METAL_AT[o.gear[GEAR[k].slot]] != null) o.gear[GEAR[k].slot] = METAL_AT[o.gear[GEAR[k].slot]]; }
    const n = (v, lo, hi, d) => Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d;
    s.t = n(o.t, 0, Date.now(), s.t); s.coins = Math.floor(n(o.coins, 0, 1e12, 0)); s.bagSize = Math.floor(n(o.bagSize, 28, 60, 28)); s.played = n(o.played, 0, 1e10, 0);
    for (const k in SKILLS) { s.xp[k] = n(o.xp && o.xp[k], 0, 2e8, 0); if (o.cv !== 2) s.xp[k] = Math.min(2e8, stretch(s.xp[k])); }
    if (Array.isArray(o.bag)) s.bag = o.bag.filter(i => typeof i === 'string' && parseItem(i)).slice(0, s.bagSize);
    if (!o.kit) s.bank = { arrow0: 80, rune0: 80 };      // a save from before bows and magic gets the starter arrows and runes, once
    if (!o.les) Object.assign(s.gear, { bow: 0, staff: 0 });      // and before the teachers everybody had a bow and a staff
    for (const i in o.bank || {}) if (parseItem(i)) { const q = Math.floor(n(o.bank[i], 0, 1e9, 0)); if (q) s.bank[i] = q; }
    for (const g in SLOTS) { const q = o.gear && o.gear[g]; if (Number.isInteger(q) && ladder(Object.keys(GEAR).find(k => GEAR[k].slot === g))[q]) s.gear[g] = q; }
    for (const m in MODES) { const a = o.arm && o.arm[m]; if (typeof a === 'string' && Object.hasOwn(ARMS, a) && ARMS[a].base === m) s.arm[m] = a; }
    for (const d in BLESS) { s.shards[d] = Math.floor(n(o.shards && o.shards[d], 0, 1e9, 0)); s.bless[d] = Math.floor(n(o.bless && o.bless[d], 0, BLESS_MAX, 0)); }
    if (BLESS[o.domain]) s.domain = o.domain; if (FACTION[o.faction]) s.faction = o.faction;
    for (const c in o.cards || {}) s.coins += 25 * Math.floor(n(o.cards[c], 0, 1e4, 0));     // saves from before the card album was removed: paid out once
    for (const k in o.cnt || {}) if (/^[a-z:]{1,14}[A-Z\d]?\d?$/.test(k)) s.cnt[k] = n(o.cnt[k], 0, 1e12, 0);
    for (const id in o.qd || {}) if (questDef(id)) s.qd[id] = 1;
    for (const id in o.q || {}) { const d = questDef(id), a = o.q[id]; if (d && !s.qd[id] && Array.isArray(a) && Object.keys(s.q).length < 30) s.q[id] = d.tale && !Number.isFinite(a[3]) ? [0, 0, 0, luck()] : [Math.floor(n(a[0], 0, d.steps.length, 0)), Math.floor(n(a[1], 0, 1e4, 0)), Math.floor(n(a[2], 0, 4095, 0)), Math.floor(n(a[3], 0, 996, 0))]; }
    for (const id in o.qc || {}) if (questDef(id)) s.qc[id] = Math.floor(n(o.qc[id], 0, 9, 0));
    if (s.q[o.track]) s.track = o.track; for (const k in o.codex || {}) if (STONES[k] || MYSTIC.some(m => m.id === k)) s.codex[k] = 1;
    for (const g in SLOTS) if (o.own && o.own[g]) s.own[g] = 1; if (['attack', 'strength', 'defence', 'archery', 'magic'].includes(o.style)) s.style = o.style; if (['attack', 'strength', 'defence'].includes(o.melee)) s.melee = o.melee; if (TIERS[o.spell]) s.spell = +o.spell;
    const T = o.task;
    if (T && ((T.k === 'gather' && GATHER[T.kind] && ladder(T.kind)[T.t]) || (T.k === 'fight' && MOB[T.id] && !MOB[T.id].manual) || (T.k === 'craft' && RECIPES[T.id]))) s.task = T.k === 'gather' ? { k: T.k, kind: T.kind, t: +T.t } : T.k === 'craft' && T.n > 0 ? { k: T.k, id: T.id, n: Math.min(999, Math.floor(T.n)) } : { k: T.k, id: T.id };
    if (o.buff) s.buff = { m: n(o.buff.m, 0, 1, 0), left: n(o.buff.left, 0, 3600, 0) };
    if (Array.isArray(o.pos) && o.map >= 2) { const k = (o.map === 2 ? 1.625 : 1) * (o.map < 4 ? 2.2885 : 1), h = Math.hypot(+o.pos[0], +o.pos[1]) < 34 ? 1 : k; s.pos = [Math.round(n(o.pos[0] * h, -950, 950, 0)), Math.round(n(o.pos[1] * h, -950, 950, 5))]; }     // map 1 was the round world: those saves start at the hub; maps 2 and 3 were the same land, but smaller
    if (Array.isArray(o.open)) s.open = Object.keys(DUNGEONS).filter(k => o.open.includes(k)); for (const k in o.box || {}) if (/^[a-z]{3,8}\d$/.test(k) && o.box[k] > Date.now()) s.box[k] = n(o.box[k], 0, Date.now() + 36e5, 0);
    for (const T of TIERS) if (o.way && o.way[T.d]) s.way[T.d] = 1;
    if (o.opt) { s.opt.sfx = Number.isFinite(o.opt.sfx) ? Math.max(0, Math.min(100, Math.round(o.opt.sfx))) : o.opt.sound ? 100 : 0; s.opt.sound = s.opt.sfx ? 1 : 0; if (Number.isFinite(o.opt.music)) s.opt.music = Math.max(0, Math.min(100, Math.round(o.opt.music))); s.opt.autogear = o.opt.autogear ? 1 : 0; if (['auto', 'low', 'medium', 'high'].includes(o.opt.gfx)) s.opt.gfx = o.opt.gfx; }
    if (o.les && typeof o.les === 'object') for (const k of [...Object.keys(SKILLS), 'start', 'story']) if (o.les[k] === 1 || o.les[k] === 2) s.les[k] = o.les[k];
    s.tut = !Array.isArray(o.tut) ? null : o.les ? [Math.floor(n(o.tut[0], 0, 15, 0)), Math.floor(n(o.tut[1], -1, 9, 0)), Math.floor(n(o.tut[2], 0, 99, 0)), o.tut[3] ? 1 : 0] : [0, 0, 0, 0];      // null: saves from before the tutorial know the game already
    if (o.hush && Array.isArray(o.hush.t)) s.hush = { t: [...new Set(o.hush.t.filter(k => /^[a-z]{2,9}$/.test(k)))].slice(0, 20), b: Math.floor(n(o.hush.b, 0, 2, 0)), k: Math.floor(n(o.hush.k, 0, 1e6, 0)) };
    if (o.meal && DISHES[o.meal.t]) s.meal = { t: +o.meal.t, fine: o.meal.fine ? 1 : 0, left: n(o.meal.left, 0, MEAL_TIME[1], 0) };
    if (Array.isArray(o.slots)) s.slots = s.slots.map((_, i) => BOOKS[o.slots[i]] && o.slots.indexOf(o.slots[i]) === i && lv(s, 'magic') >= BOOKS[o.slots[i]].lv ? o.slots[i] : null); else for (const b of BOOK) if (lv(s, 'magic') >= b.lv) learn(s, b.id);
    Wild.clean(o, s, n); Relic.clean(o.rel, s); Fest.clean(o.fest, s); s.vil = Vale.clean(o.vil); unknown(o, s);
    s.made = o.made === 0 ? 0 : 1; s.name = cleanName(o.name); s.look = cleanLook(o.look); s.prism = cleanHue(o.prism);
    s.hp = Math.floor(n(o.hp, 1, maxHp(s), maxHp(s)));
    return s;
  }

  const lv = (s, k) => levelOf(s.xp[k]);
  // what the last dish does, as a fraction; a fine dish does half as much again
  const meal = (s, k) => s.meal && s.meal.left > 0 && DISHES[s.meal.t].eff[k] ? DISHES[s.meal.t].eff[k] * (s.meal.fine ? 1.5 : 1) / 100 : 0;
  const maxHp = s => Math.round((12 + 2 * (lv(s, 'hitpoints') - 1)) * (1 + meal(s, 'hp')));
  // a new spell goes to the first free button; the player can move them around in the book
  const learn = (s, id) => { const i = s.slots.indexOf(null); if (i >= 0 && !s.slots.includes(id)) s.slots[i] = id; };
  const total = s => Object.keys(SKILLS).reduce((a, k) => a + lv(s, k), 0);
  const combat = s => Math.max(1, Math.round((Math.max(lv(s, 'attack') + lv(s, 'strength'), 2 * lv(s, 'archery'), 2 * lv(s, 'magic')) + lv(s, 'defence') + lv(s, 'hitpoints')) / 4));
  const bl = (s, d) => (s.bless[d] || 0) * BLESS[d][1] / 100;
  // extra XP for who stands close to the others of the party, see party.js
  let more = 0;
  const xpMult = s => 1 + bl(s, 'U') + Wild.full(s) * .01 + (s.buff && s.buff.left > 0 ? s.buff.m : 0);
  // ev collects what happened, so any client (or the offline report) can show it.
  function addXp(s, k, amt, ev) {
    const before = lv(s, k), g = amt * xpMult(s) * (ev.idle ? IDLE.xp : 1 + more); s.xp[k] = Math.min(2e8, s.xp[k] + g);
    ev.xp = ev.xp || {}; ev.xp[k] = (ev.xp[k] || 0) + g;
    const after = lv(s, k); if (after > before) { if (after >= MAX_LV && !s.rel.top[k]) s.rel.top[k] = Date.now(); (ev.lv = ev.lv || {})[k] = after; if (k === 'hitpoints') s.hp += 2 * (after - before); if (k === 'magic') for (const b of BOOK) if (b.lv > before && b.lv <= after) learn(s, b.id); }
  }
  const count = (s, k, n = 1) => s.cnt[k] = (s.cnt[k] || 0) + n;
  const got = (ev, id, n = 1) => { ev.items = ev.items || {}; ev.items[id] = (ev.items[id] || 0) + n; };
  const addShard = (s, d, n, ev) => { s.shards[d] = (s.shards[d] || 0) + n; ev.shards = ev.shards || {}; ev.shards[d] = (ev.shards[d] || 0) + n; };
  const have = (s, id) => (s.bank[id] || 0) + s.bag.reduce((a, i) => a + (i === id), 0);
  function take(s, id, n) { while (n > 0) { const i = s.bag.indexOf(id); if (i >= 0) s.bag.splice(i, 1); else { s.bank[id] -= 1; if (s.bank[id] <= 0) delete s.bank[id]; } n--; } }
  const toBank = (s, id, n = 1) => s.bank[id] = (s.bank[id] || 0) + n;
  function withdraw(s, id, n = 1) { let k = 0; while (k < n && s.bank[id] > 0 && !bagFull(s)) { if (--s.bank[id] <= 0) delete s.bank[id]; s.bag.push(id); k++; } return k; }
  const bagFull = s => s.bag.length >= s.bagSize;
  function deposit(s, keepFood) { const keep = []; for (const i of s.bag) keepFood && /^(food|dish|fine)/.test(i) ? keep.push(i) : toBank(s, i); s.bag = keep; }

  // ---- gathering ----
  function gatherTime(s, kind, t) {
    const G = GATHER[kind], g = s.gear[G.tool], tool = G.tool ? g == null ? 0 : power(G.tool, g) + 1 : 3;
    const b = bl(s, kind === 'ore' ? 'I' : kind === 'fish' ? 'T' : 'G') + meal(s, 'gather') + (kind === 'fish' ? meal(s, 'fish') : kind === 'ore' || kind === 'tree' ? meal(s, 'mine') : 0);
    return 3.4 / (1 + tool * .07 + (lv(s, G.skill) - reqOf(kind, t)) * .012 + b);
  }
  function gather(s, kind, t, ev, sink) {
    const G = GATHER[kind], id = (G.item || kind) + t, d = kind === 'ore' ? ORES[t].at[0] : kind === 'crop' ? 'N' : TIERS[t].d, n = (rnd() < bl(s, 'H') ? 2 : 1) + (rnd() < Relic.sum(s, 'luck') + Wild.perk(s, G.skill) ? 1 : 0);
    for (let i = 0; i < n; i++) if (sink === 'bank') toBank(s, id); else if (!bagFull(s)) s.bag.push(id);
    got(ev, id, n); count(s, id, n); addXp(s, G.skill, nodeXp(kind, t), ev); Wild.work(s, G.skill, ev); if (G.skill === 'foraging') Wild.gleaned(s, ev);
    if (rnd() < .12 + Wild.perk(s, 'shard')) addShard(s, d === 'N' ? RING[ri(0, 7)] : d, 1, ev);
  }
  // ---- crafting ----
  const craftTime = (s, id) => { const r = RECIPES[id]; return (id.startsWith('bar') || r.skill !== 'smithing' ? 1.9 : 2.8) / (1 + (lv(s, r.skill) - r.req) * .01 + (r.skill === 'smithing' ? bl(s, 'I') : r.skill === 'cooking' ? bl(s, 'T') : 0)); };
  // shards are not items but a purse of their own, so a recipe names them apart
  const purse = (s, r) => r.shards ? Math.floor((s.shards[r.shards[0]] || 0) / r.shards[1]) : 1e9;
  const canCraft = (s, id) => RECIPES[id].inp.every(([i, n]) => have(s, i) >= n) && purse(s, RECIPES[id]) > 0;
  const maxCraft = (s, id) => Math.min(purse(s, RECIPES[id]), ...RECIPES[id].inp.map(([i, n]) => Math.floor(have(s, i) / n)));
  function craft(s, id, ev) {
    const r = RECIPES[id], [k, t] = parseItem(id); if (rnd() < Wild.perk(s, 'save_' + r.skill)) ev.saved = 1; else r.inp.forEach(([i, n]) => take(s, i, n)); if (r.shards) s.shards[r.shards[0]] -= r.shards[1];
    if ((k === 'food' || k === 'dish') && rnd() < Math.max(0, .3 - (lv(s, 'cooking') - r.req) * .025) * (1 - Wild.perk(s, 'burn'))) { ev.burnt = (ev.burnt || 0) + 1; addXp(s, 'cooking', r.xp * .2, ev); return false; }
    const out = r.out || 1; toBank(s, id, out); got(ev, id, out); count(s, id, out); if (k === 'pot') count(s, 'brew'); addXp(s, r.skill, r.xp, ev); Wild.work(s, r.skill, ev);
    if (GEAR[k] && s.opt.autogear && !s.own[GEAR[k].slot] && !s.rel.on[GEAR[k].slot] && t > (s.gear[GEAR[k].slot] ?? -1) && canEquip(s, id)) { equip(s, id); ev.equip = id; }
    return true;
  }
  // cooked by your own hand at the fire: three moments, hits = how many you got right. Three makes a fine dish, none burns it.
  function handCook(s, id, hits, ev) {
    const r = RECIPES[id], [k, t] = parseItem(id); if (!canCraft(s, id) || lv(s, 'cooking') < r.req) return null; r.inp.forEach(([i, n]) => take(s, i, n));
    if (!hits) { ev.burnt = 1; addXp(s, 'cooking', r.xp * .3, ev); return 'burnt'; }
    const out = hits > 2 && k === 'dish' ? 'fine' + t : id; receive(s, out, 1, ev); count(s, id); if (hits > 2) count(s, 'fine'); addXp(s, 'cooking', r.xp * [0, 1, 1.25, 1.75][hits], ev); Wild.work(s, 'cooking', ev); return out;
  }
  const canEquip = (s, id) => { const [k, t] = parseItem(id); return lv(s, GEAR[k].skill) >= reqOf(k, t); };
  function equip(s, id) {
    if (!canEquip(s, id) || !have(s, id)) return false; const [k, t] = parseItem(id), sl = GEAR[k].slot; take(s, id, 1);
    if (s.rel.on[sl]) delete s.rel.on[sl]; else if (s.gear[sl] != null) toBank(s, k + s.gear[sl]); else if (GEAR[k].base) s.arm[GEAR[k].base] = k; s.gear[sl] = t; return true;
  }
  function unequip(s, sl) { const k = Object.keys(GEAR).find(g => GEAR[g].slot === sl); if (s.rel.on[sl]) return Relic.off(s, sl); if (!canStrip(sl) || s.gear[sl] == null) return false; toBank(s, k + s.gear[sl]); delete s.gear[sl]; return true; }
  // what the player picks by hand stays on: s.own remembers the places where the best is not wanted. Picking the best there gives the choice back to the game
  const canStrip = sl => { const k = Object.keys(GEAR).find(g => GEAR[g].slot === sl); return !!GEAR[k].set || ['helm', 'body', 'shield'].includes(sl); };
  const owned = (s, k) => ladder(k).map((_, t) => t).filter(t => have(s, k + t) || s.gear[GEAR[k].slot] === t && !s.rel.on[GEAR[k].slot]);
  function pick(s, k, t) {
    const sl = GEAR[k].slot; if (t == null) { const was = s.gear[sl] != null && unequip(s, sl); if (was && s.gear[sl] != null) unequip(s, sl); if (was) s.own[sl] = 1; return !!was; }
    if (s.gear[sl] !== t || s.rel.on[sl]) { if (!equip(s, k + t)) return false; } if (owned(s, k).some(q => q > t && canEquip(s, k + q))) s.own[sl] = 1; else delete s.own[sl]; return true;
  }
  // ---- combat ----
  const ar = (g, a, b) => g == null ? 0 : a + b * g, mt = g => g == null ? null : power('sword', g);      // mt: the strength of a piece of metal gear
  const mode = s => s.style === 'archery' ? 'bow' : s.style === 'magic' ? 'staff' : 'sword';
  // the weapon in your hand: the one you chose for this way of fighting, as long as you have it
  const arm = (s, m = mode(s)) => { const a = s.arm && s.arm[m]; return a && s.gear[GEAR[a].slot] != null ? a : m; }, slot = s => GEAR[arm(s)].slot, armed = (s, m) => m === 'sword' || Object.keys(ARMS).some(a => ARMS[a].base === m && s.gear[GEAR[a].slot] != null);
  function setArm(s, a) { const A = ARMS[a]; if (!A || s.gear[GEAR[a].slot] == null && a !== 'sword') return false; s.arm[A.base] = a; if (mode(s) !== A.base) setMode(s, A.base); return true; }
  // the best arrows or runes you own that fit the bow or staff; a chosen spell goes first. -1 = none left
  const need = (k, t) => k === 'rune' ? BOLT[t].cost : 1;      // a strong spell takes more than one rune
  function ammo(s) { const M = MODES[mode(s)]; if (!M.ammo) return 0; const top = s.gear[slot(s)] ?? -1; if (M.ammo === 'rune' && s.spell != null && s.spell <= top && have(s, 'rune' + s.spell) >= need('rune', s.spell)) return s.spell; for (let t = top; t >= 0; t--) if (have(s, M.ammo + t) >= need(M.ammo, t)) return t; return -1; }
  // one shot or spell: uses one arrow or rune (half of the arrows can be picked up again). Returns the tier, or -1 when there is nothing left
  function loose(s) { const t = ammo(s), k = MODES[mode(s)].ammo; if (k && t >= 0 && (k === 'rune' ? !(suit(s, 'staff') > 2 && rnd() < .1) && !(rnd() < Relic.sum(s, 'rune')) : rnd() < (suit(s, 'bow') > 2 ? .3 : .5))) take(s, k + t, need(k, t)); return t; }
  function setMode(s, m) { s.style = m === 'sword' ? s.melee : MODES[m].skill; }
  // from a distance: one skill for aim and power, a little less damage, and less so with simple arrows or runes
  // clothes for the staff or the bow: how many pieces you wear, and what they add to aim and damage
  const WORTH = { helm: .25, body: .45, shield: .3 }, suit = (s, k) => OUTFIT[k] ? Object.values(OUTFIT[k]).filter(q => s.gear[q] != null).length : 0;
  const worn = (s, k) => { let att = 0, dmg = 0; for (const p in WORTH) { const t = OUTFIT[k] && s.gear[OUTFIT[k][p]]; if (t == null) continue; att += WORTH[p] * (3 + t * 1.8); dmg += WORTH[p] * (k === 'staff' ? .09 + t * .017 : .07 + t * .013); } return { att, dmg }; };
  const far = (s, k, t = Math.max(0, ammo(s))) => { const M = MODES[k], l = lv(s, M.skill), g = s.gear[slot(s)], w = worn(s, k), up = (1 + bl(s, 'E') + meal(s, 'dmg') + w.dmg + (k === 'staff' ? meal(s, 'magic') : 0)), B = BOLT[t]; return k === 'bow' ? { att: l + 9 + ar(g, 4, 5) + w.att, max: Math.floor((2.5 + l * .17 + ar(g, 1, .82) + t) * up), speed: 2.4 } : { att: (l + 11 + ar(g, 4, 5) + w.att) * (B.acc || 1), max: Math.floor((2.4 + l * .19 + ar(g, 1, .9) + 1.4 * t) * up * (B.dmg || 1)), speed: 2.9 * (B.speed || 1), bolt: B }; };
  // the strength of a spell from the book: your Magic level, your staff and your robes. Without the staff in your hands it is a good deal weaker
  const spellPower = s => { const l = lv(s, 'magic'), on = mode(s) === 'staff', g = on ? s.gear[slot(s)] : s.gear.staff; return (2.4 + l * .19 + ar(g, 1, .9) + 1.4 * Math.min(8, l / 10)) * (1 + bl(s, 'E') + meal(s, 'dmg') + meal(s, 'magic') + (on ? worn(s, 'staff').dmg : 0)) * (on ? 1 : .65); };
  const canCast = (s, id) => { const b = BOOKS[id]; return lv(s, 'magic') < b.lv ? 'level' : b.runes.every(([t, n]) => have(s, 'rune' + t) >= n) ? '' : 'runes'; };
  const payCast = (s, id) => BOOKS[id].runes.forEach(([t, n]) => take(s, 'rune' + t, n));
  // damage by a spell of your own: it does not miss, and it teaches like any other spell
  function spellHit(s, m, mult, left, ev) { const d = Math.max(1, Math.min(left, Math.round(spellPower(s) * mult * (.85 + rnd() * .3) * (weakTo(m) === 'staff' ? 1.15 : 1)))); addXp(s, 'magic', d * 4, ev); addXp(s, 'defence', d, ev); addXp(s, 'hitpoints', d * 2, ev); return d; }
  function stats(s, m) {
    const k = mode(s), p = near(s); if (k !== 'sword') { const f = far(s, k); p.att = f.att; p.max = f.max; p.speed = f.speed / (1 + bl(s, 'S')); p.bolt = f.bolt; }
    const A = ARMS[arm(s)], b = p.bolt || {}; if (A.dmg || A.pierce || A.leech || A.slow) { p.att *= A.acc || 1; p.max = Math.max(1, Math.round(p.max * (A.dmg || 1))); p.speed *= A.speed || 1; p.bolt = { ...b, splash: A.splash || b.splash, pierce: 1 - (1 - (A.pierce || 0)) * (1 - (b.pierce || 0)), slow: 1 - (1 - (A.slow || 0)) * (1 - (b.slow || 0)), twice: (A.twice || 0) + (b.twice || 0), leech: (A.leech || 0) + (b.leech || 0) }; } p.sure = Math.max(A.sure, b.sure || 0); Relic.boost(s, p);
    if (m && weakTo(m) === k) { p.att *= 1.15; p.max = Math.max(p.max + 1, Math.floor(p.max * 1.15)); } if (m && Wild.has(s, 'eye') && Wild.target(s, m)) p.max = Math.max(p.max + 1, Math.floor(p.max * 1.1)); return p;
  }
  // worn against blows: every piece of cloth or leather stands in for the metal in the same place
  function guard(s) { const o = OUTFIT[mode(s)] || {}; let d = lv(s, 'defence') + 4; for (const [p, a, b] of [['helm', 2, 2], ['shield', 3, 3], ['body', 4, 4]]) { const t = o[p] && s.gear[o[p]]; if (p === 'shield' && mode(s) === 'sword' && ARMS[arm(s)].two) continue; d += t != null ? (a + b * power(o[p], t)) * (o[p] === 'cap' || o[p] === 'coat' || o[p] === 'quiver' ? .8 : .62) : ar(mt(s.gear[p]), a, b); } return d * (1 + meal(s, 'def')); }
  const near = s => ({
    att: lv(s, 'attack') + 8 + ar(mt(s.gear[slot(s)]), 4, 5), max: Math.floor((2 + lv(s, 'strength') * .18 + ar(mt(s.gear[slot(s)]), 2, 2.1)) * (1 + bl(s, 'E') + meal(s, 'dmg'))),
    def: guard(s), speed: 2.4 / (1 + bl(s, 'S')),
  });
  const mobStats = m => { const T = traitOf(m) || {}; return { hp: Math.round((5 + m.lv * 1.9) * (m.crowd || 1) * (m.boss ? 4.5 : m.id === 'morrigan' ? 3.2 : m.manual ? 3.6 : m.champ ? 4 : 1) * (T.hp || 1)), att: m.lv + 8, def: (m.lv * .9 + 8) * (T.def || 1), max: Math.round((1 + m.lv * .2) * (m.manual ? 1.45 : m.champ ? 1.35 : 1) * (T.max || 1)), speed: 2.8, evade: T.evade || 0, soak: T.soak ? Math.max(1, Math.round(m.lv * T.soak)) : 0 }; };
  const cl = (v, a, b) => Math.min(b, Math.max(a, v));
  const hitP = (p, q) => cl(p.att / (p.att + q.def * (1 - (p.bolt && p.bolt.pierce || 0))) * 1.35, .15, .97) * (1 - (q.evade || 0) * (1 - (p.sure ?? .5))), hurtP = (p, q) => cl(q.att / (q.att + p.def) * 1.1, .08, .92) * (1 - (p.bolt && p.bolt.slow || 0));
  // what one blow that lands does on average; a thick hide takes the same off every blow, but never all of it
  const blowOf = (p, q) => { const M = p.max, k = Math.min(M - 1, q.soak || 0); return (k + (M - k) * (M - k + 1) / 2) / M; }, dpsOf = (p, q) => hitP(p, q) * blowOf(p, q) / p.speed * (1 + (p.bolt && p.bolt.twice || 0));
  // who fights from a distance also learns a little about staying out of reach
  const train = (s, d, ev) => { if (mode(s) === 'sword') addXp(s, s.style, d * 5, ev); else { addXp(s, s.style, d * 4, ev); addXp(s, 'defence', d, ev); } };
  function playerHit(s, m, left, ev) {
    const p = stats(s, m), q = mobStats(m), b = p.bolt || {}, two = rnd() < (b.twice || 0) ? 2 : 1, d = rnd() < hitP(p, q) ? Math.min(left, Math.max(1, ri(1, p.max) - q.soak) * two) : 0; if (d && b.leech) s.hp = Math.min(maxHp(s), s.hp + Math.max(1, Math.round(d * b.leech))); if (d && two > 1) ev.twice = 1;
    if (d) { train(s, d, ev); addXp(s, 'hitpoints', d * 2, ev); } return d;
  }
  // a special attack: does not miss, and teaches like any other blow
  function armHit(s, m, mult, left, ev) { const p = stats(s, m), d = Math.max(1, Math.min(left, Math.round(p.max * .55 * mult * (.85 + rnd() * .3)))); train(s, d, ev); addXp(s, 'hitpoints', d * 2, ev); return d; }
  const mobHit = (s, m) => { const p = stats(s), q = mobStats(m); return rnd() < hurtP(p, q) ? Math.max(1, Math.round(ri(1, q.max) * (1 - bl(s, 'F')) * (1 - Relic.sum(s, 'ward')))) : 0; };
  // a marked boss attack that lands: always hits, and hard
  const zoneHit = (s, m) => Math.max(1, Math.round(mobStats(m).max * (2.4 + rnd() * .6) * (1 - bl(s, 'F')) * (1 - Relic.sum(s, 'ward'))));
  const receive = (s, id, n, ev, sink) => { for (let i = 0; i < n; i++) if (sink === 'bank' || bagFull(s)) toBank(s, id); else s.bag.push(id); got(ev, id, n); };
  function loot(s, m, ev, sink) {
    if (m.still) { (ev.kills = ev.kills || {})[m.id] = (ev.kills[m.id] || 0) + 1; return; }
    const d = TIERS[m.t].d, dbl = rnd() < bl(s, 'H') ? 2 : 1, c = Math.round((2 + m.lv * 1.1) * (m.manual ? 25 : m.champ ? 8 : 1) * (.7 + rnd() * .6) * (1 + Relic.sum(s, 'coin'))) * dbl;
    s.coins += c; ev.coins = (ev.coins || 0) + c; (ev.kills = ev.kills || {})[m.id] = (ev.kills[m.id] || 0) + 1; count(s, 'kill:' + m.id); const prey = Wild.has(s, 'knife') && Wild.target(s, m) ? 2 : 1; Wild.kill(s, m, ev); if (m.manual) Relic.roll(s, m, ev, rnd);
    if (HIDES.test(m.look) && rnd() < (m.manual ? 1 : .4)) receive(s, 'hide' + m.t, m.manual ? 6 : m.champ ? 3 : 1, ev, sink);
    if (m.drop) receive(s, m.drop[0], m.drop[1], ev, sink);
    if (m.boss) for (const r of RING) addShard(s, r, 10 * dbl, ev); else addShard(s, d === 'N' ? RING[ri(0, 7)] : d, (m.manual ? ri(18, 26) : m.champ ? ri(8, 14) : ri(1, 2)) * dbl, ev);
    if (rnd() < (m.manual ? 1 : m.champ ? .8 : .3)) { const k = DROP_STUFF[ri(0, 5)]; receive(s, dropId(k, m.t), (m.manual ? ri(8, 14) : m.champ ? ri(3, 6) : ri(1, 2)) * (/arrow|rune/.test(k) ? 8 : 1), ev, 'bank'); }
    if (rnd() < (m.manual ? 1 : m.champ ? .2 : .02) * prey) { const k = DROP_GEAR[ri(0, DROP_GEAR.length - 1)], id = dropId(k, m.t), t = parseItem(id)[1]; receive(s, id, 1, ev, sink); (ev.rare = ev.rare || []).push(id); Wild.write(s, 'd:' + id, ev); if (s.opt.autogear && !s.own[GEAR[k].slot] && !s.rel.on[GEAR[k].slot] && t > (s.gear[GEAR[k].slot] ?? -1) && canEquip(s, id)) { equip(s, id); ev.equip = id; } }
  }
  // a chest below the ground: coins, shards, supplies, and now and then something to wear. lv: the levels of the place, t: its land
  function chest(s, lv, t, ev) {
    const L = (lv[0] + lv[1]) / 2, m = Math.min(8, Math.floor(L / 10)), c = Math.round((60 + L * 14) * (.8 + rnd() * .5)), d = TIERS[t].d; s.coins += c; ev.coins = (ev.coins || 0) + c; count(s, 'chests');
    addShard(s, d === 'N' ? RING[ri(0, 7)] : d, ri(3, 6) + Math.floor(L / 12), ev); receive(s, 'pot' + m, ri(1, 2), ev, 'bank'); const k = DROP_STUFF[ri(0, 5)]; receive(s, dropId(k, m), ri(4, 8) * (/arrow|rune/.test(k) ? 8 : 1), ev, 'bank');
    if (rnd() < .3) { const id = dropId(DROP_GEAR[ri(0, DROP_GEAR.length - 1)], m); receive(s, id, 1, ev); (ev.rare = ev.rare || []).push(id); Wild.write(s, 'd:' + id, ev); }
  }
  const bestFood = (s, src) => { let b = null; for (const i of src === 'bag' ? s.bag : Object.keys(s.bank)) if (i.startsWith('food') && (!b || foodHeal(parseItem(i)[1]) > foodHeal(parseItem(b)[1]))) b = i; return b; };
  function eat(s, src) { const f = bestFood(s, src); if (!f) return 0; if (src === 'bag') s.bag.splice(s.bag.indexOf(f), 1); else if (--s.bank[f] <= 0) delete s.bank[f]; const h = foodHeal(parseItem(f)[1]); s.hp = Math.min(maxHp(s), s.hp + h); return h; }
  // a dish: heals at once, and does its work for a while. Only the last one counts
  function dine(s, id) { const [k, t] = parseItem(id); if (!have(s, id)) return 0; take(s, id, 1); s.meal = { t, fine: k === 'fine' ? 1 : 0, left: MEAL_TIME[k === 'fine' ? 1 : 0] }; const h = Math.round(DISHES[t].heal * (k === 'fine' ? 1.5 : 1)); s.hp = Math.min(maxHp(s), s.hp + h); return h; }
  // Golden Touch: far more than a shop pays, but less than a shop asks
  const goldFor = id => Math.max(1, Math.round(itemValue(id) * 1.8));
  function drink(s, id) { const t = parseItem(id)[1]; if (!have(s, id)) return; take(s, id, 1); s.buff = { m: .1 + t * .05, left: 600 }; }

  // ---- shop and Prism Altar ----
  const foodTier = s => Math.min(8, Math.floor(lv(s, 'hitpoints') / 10)), foodCost = s => itemValue('food' + foodTier(s)) * 30, bagCost = s => 300 * Math.pow(2.2, (s.bagSize - 28) / 4) | 0;
  function buyFood(s) { const c = foodCost(s); if (s.coins < c) return false; s.coins -= c; receive(s, 'food' + foodTier(s), 10, {}); return true; }
  function buyBag(s) { const c = bagCost(s); if (s.coins < c || s.bagSize >= 60) return false; s.coins -= c; s.bagSize += 4; return true; }
  // shops: the shelf follows the tier of the land, up to two tiers back. at = key of the town or village
  const shopTiers = at => { const t = TIER_OF[at[0]]; return t ? [t, t - 1, t - 2].filter(q => q >= 0) : [1, 0]; }, stock = (shop, at) => SHOPS[shop].sells.flatMap(k => k === 'crop' ? CROPS.map((_, i) => i).filter(i => CROPS[i].at.includes(at[0]) || CROPS[i].lv < 9).map(i => k + i) : k === 'dish' ? DISHES.map((_, i) => i).filter(i => DISHES[i].lv <= REQ(TIER_OF[at[0]]) + 8).slice(-2).map(i => k + i) : k === 'ore' ? ORES.map((_, i) => i).filter(i => [...ORES[i].at].some(d => shopTiers(at).includes(TIER_OF[d]))).sort((a, b) => ORES[b].lv - ORES[a].lv).map(i => k + i) : isMetal(k) ? [...new Set([0, 1, 2].map(i => Math.max(0, Math.min(3, Math.max(1, TIER_OF[at[0]])) - i)))].map(t => k + t) : shopTiers(at).map(t => k + t));
  const price = id => itemValue(id) * (GEAR[parseItem(id)[0]] ? 4 : 3), offer = (id, shop) => Math.round(itemValue(id) * (shop && SHOPS[shop].sells.includes(parseItem(id)[0]) ? 1.5 : 1));
  function buy(s, shop, at, id, n) { if (!stock(shop, at).includes(id)) return 0; n = Math.min(n, Math.floor(s.coins / price(id))); if (n <= 0) return 0; s.coins -= n * price(id); toBank(s, id, n); count(s, 'buy', n); return n; }
  function sell(s, id, n, shop) { const v = offer(id, shop); n = Math.min(n, have(s, id)); if (n <= 0) return 0; for (let i = 0; i < n && s.bag.includes(id); n--, s.coins += v) s.bag.splice(s.bag.indexOf(id), 1); if (n > 0) { s.bank[id] -= n; if (s.bank[id] <= 0) delete s.bank[id]; s.coins += n * v; } return 1; }
  const blessCost = l => Math.round(8 * Math.pow(l + 1, 1.5)), blessReq = l => Math.max(1, l * 4);
  function blessUp(s, d, ev) { const l = s.bless[d] || 0, c = blessCost(l); if (l >= BLESS_MAX || (s.shards[d] || 0) < c || lv(s, 'shardcraft') < blessReq(l)) return false; s.shards[d] -= c; s.bless[d] = l + 1; count(s, 'bless'); Wild.work(s, 'shardcraft', ev); addXp(s, 'shardcraft', c * 25, ev); return true; }

  // ---- quests ----
  // s.q[id] = [step, count, found spots as bits], s.qd = finished. The client only reports progress made by hand.
  const questOpen = (s, d) => !s.qd[d.id] && !s.q[d.id] && d.after.every(a => s.qd[a]);
  const questReady = (s, id) => s.q[id] && s.q[id][0] >= questDef(id).steps.length;
  // every quest gets a number of its own when it starts: who did it, what the code is
  function luck() { return Math.floor(Math.random() * 997); }
  // the odds and ends a quest has put in your pocket: follows from the steps that are behind you
  function questBag(s, id) {
    const a = s.q[id], L = []; if (!a) return L; const get = g => { for (const i of [g || []].flat()) L.push(i); };
    questDef(id).steps.forEach((st, k) => { if (k > a[0]) return; (st.spots || []).forEach((p, i) => { if (k < a[0] || a[2] >> i & 1) get(p.give); }); if (k === a[0]) return; for (const i of [st.take || []].flat()) { if (i === '*') L.length = 0; const n = L.indexOf(i); if (n >= 0) L.splice(n, 1); } get(st.give); }); return L;
  }
  // one of the things of a step has been looked at
  function questSpot(s, id, i, ev) { const a = s.q[id]; if (!a || a[2] >> i & 1) return false; a[2] |= 1 << i; questMove(s, id, 1, ev); return true; }
  const questBack = (s, id, n) => { const a = s.q[id]; a[0] = Math.max(0, a[0] - n); a[1] = 0; a[2] = 0; };
  const questStep = (s, id) => s.q[id] ? questDef(id).steps[s.q[id][0]] : null;
  function questStart(s, id) { const d = questDef(id); if (!d || !questOpen(s, d) || Object.keys(s.q).length >= 30) return false; s.q[id] = [0, 0, 0, luck()]; delete s.qc[id]; if (!s.track || !d.board) s.track = id; return true; }
  const questDrop = (s, id) => { delete s.q[id]; if (s.track === id) s.track = Object.keys(s.q)[0] || null; };
  // reports one kind of progress to every running quest; tells which quests moved on
  function questHit(s, what, key, n, ev, only) {
    for (const id in s.q) { if (only && id !== only) continue; const st = questStep(s, id); if (!st || st.do !== what || st.key !== key) continue; questMove(s, id, n, ev); }
  }
  function questMove(s, id, n, ev) { const a = s.q[id], st = questStep(s, id); a[1] = Math.min(st.n, a[1] + n); (ev.quest = ev.quest || []).push({ id, step: a[0], cur: a[1], goal: st.n, done: a[1] >= st.n }); if (a[1] >= st.n) { a[0]++; a[1] = 0; a[2] = 0; } }
  // a choice inside a quest: your first domain, or the faction you walk with
  function choose(s, what, k, ev) {
    if (what === 'faction') { if (!FACTION[k]) return false; s.faction = k; return true; }
    if (!BLESS[k]) return false; s.domain = k; s.way[k] = 1; addShard(s, k, 25, ev); return true;
  }
  // which hidden things in land d can be found now
  const questFinds = (s, d) => Object.keys(s.q).filter(id => { const st = questStep(s, id); return st && st.do === 'find' && st.d === d; });
  function questFind(s, d, no, ev) { let ok = false; for (const id of questFinds(s, d)) { if (s.q[id][2] >> no & 1) continue; s.q[id][2] |= 1 << no; questMove(s, id, 1, ev); ok = true; } return ok; }
  function questFinish(s, id, ev) {
    if (!questReady(s, id)) return false; const d = questDef(id), r = d.reward; s.qd[id] = 1; questDrop(s, id); s.coins += r.coins; for (const k in r.xp || {}) addXp(s, k, r.xp[k], ev); if (r.shards) addShard(s, ...r.shards, ev); if (r.items) receive(s, ...r.items, ev, 'bank'); count(s, d.board ? 'job' : 'quest'); Relic.quest(s, id, ev);
    for (const k in s.qd) if (k.startsWith('b:') && +k.split(':')[1] < boardOf(Date.now()) - 1) delete s.qd[k]; return true;
  }
  // first visit to an old stone or first good look at a shy creature
  function codexAdd(s, k, ev) { if (s.codex[k]) return false; s.codex[k] = 1; const m = MYSTIC.find(m => m.id === k), t = TIER_OF[m ? m.d : k[0]]; addXp(s, 'foraging', GATHER_XP[t] * (m ? 20 : 8), ev); if (m) addShard(s, m.d === 'N' ? RING[ri(0, 7)] : m.d, 15, ev); return true; }

  // ---- offline progress: replays the task action by action, up to 12 hours ----
  function offline(s, sec) {
    const ev = { sec: Math.min(sec, OFFLINE_CAP), capped: sec > OFFLINE_CAP, idle: 1 }; if (s.task && s.task.k === 'fight' && (MOB[s.task.id].manual || MOB[s.task.id].party)) s.task = null; const T = s.task; let left = ev.sec;
    if (!T) { s.hp = maxHp(s); for (const b of [s.buff, s.meal]) if (b) b.left = Math.max(0, b.left - sec); return ev; }
    const spend = d => { left -= d; for (const b of [s.buff, s.meal]) if (b) b.left = Math.max(0, b.left - d); };
    if (T.k === 'gather') {
      deposit(s); let n = 0;
      while (left > 0) { spend(gatherTime(s, T.kind, T.t) / IDLE.pace + .7); if (left < 0) break; gather(s, T.kind, T.t, ev, 'bank'); if (++n % s.bagSize === 0) spend(24); }
    } else if (T.k === 'craft') {
      ev.idle = 0; while (left > 0 && canCraft(s, T.id)) { spend(craftTime(s, T.id) / IDLE.craft); if (left < 0) break; craft(s, T.id, ev); if (T.n && !--T.n) { s.task = null; break; } }
      if (s.task && !canCraft(s, T.id)) { ev.stopped = 'Out of materials'; s.task = null; }
    } else {
      const m = MOB[T.id], q = mobStats(m); let debt = 0;
      while (left > 0) {
        const p = stats(s, m), dps = dpsOf(p, q), kill = q.hp / dps, M = MODES[mode(s)], at = ammo(s), shots = M.ammo ? Math.ceil(kill / p.speed * (M.ammo === 'arrow' ? .5 : need('rune', Math.max(0, at)))) : 0;
        if (M.ammo && (at < 0 || have(s, M.ammo + at) < shots)) { if (at > 0 || at === 0 && have(s, M.ammo + 0) >= shots) { take(s, M.ammo + at, have(s, M.ammo + at)); continue; } ev.stopped = 'Out of ' + M.ammo + 's'; s.task = null; break; }
        debt = Math.max(0, debt + hurtP(p, q) * (q.max + 1) / 2 / q.speed * (1 - bl(s, 'F')) * (1 - Relic.sum(s, 'ward')) * kill - kill / 6 - (p.bolt && p.bolt.leech || 0) * q.hp); let wait = m.champ ? 30 : 5;
        if (kill > 1800) { ev.stopped = m.name + ' is still too strong'; s.task = null; break; }
        while (debt > maxHp(s) * .5) { const h = eat(s, 'bag') || eat(s, 'bank'); if (!h) { wait += debt / .8; debt = 0; break; } debt -= h; ev.eaten = (ev.eaten || 0) + 1; }
        spend(kill / IDLE.pace + wait); if (left < 0) break; if (shots) take(s, M.ammo + at, shots);
        train(s, q.hp, ev); addXp(s, 'hitpoints', q.hp * 2, ev); loot(s, m, ev, 'bank');
      }
      s.hp = maxHp(s);
    }
    ev.used = s.task ? ev.sec : Math.max(0, ev.sec - left);      // how long the job went on
    return ev;
  }
  return { get more() { return more; }, set more(v) { more = v; }, dpsOf, hurtP, receive, chest, IDLE, MAX_LV, XP_AT, OFFLINE_CAP, levelOf, fresh, clean, lv, maxHp, total, combat, bl, xpMult, addXp, count, have, take, toBank, withdraw, bagFull, deposit, gatherTime, gather, craftTime, canCraft, maxCraft, craft, canEquip, pick, owned, canStrip, equip, unequip, meal, learn, handCook, spellPower, canCast, payCast, spellHit, dine, goldFor, suit, worn, need, guard,
    stats, arm, slot, armed, setArm, armHit, mode, setMode, ammo, loose, mobStats, hitP, hurtP, playerHit, mobHit, loot, bestFood, eat, drink, foodTier, foodCost, bagCost, buyFood, buyBag, sell, stock, price, offer, buy, blessCost, blessReq, blessUp, zoneHit, questOpen, questReady, questStep, questStart, questDrop, questHit, questFinds, questFind, questBag, questSpot, questBack, questFinish, codexAdd, offline, choose };
})();
if (typeof module !== 'undefined') module.exports = Core;
