// What makes your gear your own: effects you earn with quests, one-of-a-kind items, and the capes of level 99.
// An effect is yours for good and sits on whatever you wear: one on your weapon and one on your armour. An item has its own effect, which
// takes that place as long as you wear it. Items cannot be sold or traded: they live here (s.rel), never in the bank or the bag.
// s.rel: e = effects you have, w and a = the ones you use, u = items you have and how far they are forged, on = which item is in which place,
// k = bosses beaten since their last item, top = when a skill reached 99, cape = the one you wear
const Relic = (() => {
  // what the numbers do. Weapons and armour: att dmg speed multiply (1 = as it was); pierce splash slow twice leech as in ARMS; coin = more coins.
  // ward = less damage taken, thorn = part of a blow that comes back, mend = part of your health every 6 seconds in a fight, run = faster on foot,
  // hush = strong enemies see you from less far, luck = chance of one more when you gather, wind = health you get back when you are nearly down, rune = chance that a spell is free
  const EFF = {
    lamp:    { slot: 'w', q: 'n1', name: 'Lamplight', col: '#ffd98a', say: 'A small warm light travels along your weapon.', dmg: 1.02 },
    gilt:    { slot: 'w', q: 'pk3', name: 'Gilded Edge', col: '#ffcf3a', say: 'A golden edge. Enemies drop more coins, perhaps out of respect.', coin: .12 },
    cog:     { slot: 'w', q: 'i3', name: 'Clockwork', col: '#e0a94a', say: 'A little wheel turns beside the blade and finds the gap in the armour.', pierce: .08 },
    hoar:    { slot: 'w', q: 'pz1', name: 'Hoarfrost', col: '#bdf0ff', say: 'Ice that never melts. Enemies hit you less often.', slow: .06 },
    spark:   { slot: 'w', q: 'pq1', name: "Tuesday's Spark", col: '#f5f07a', say: 'The last bit of a good storm. Now and then it strikes twice.', twice: .04 },
    ember:   { slot: 'w', q: 've', name: 'The First Fire', col: '#ff8a3a', say: 'It has burned since before the mountain. It also licks at what stands close by.', splash: .15 },
    hour:    { slot: 'w', q: 'pu1', name: 'Hour of Splinters', col: '#d8c8ff', say: 'Splinters of a lost hour. You are always a moment earlier.', speed: .96 },
    moss:    { slot: 'a', q: 'g3', name: 'Mosswork', col: '#8fd05a', say: 'Moss grows over your shoulders. Now and then you gather one more.', luck: .05 },
    wolf:    { slot: 'a', q: 'f1', name: 'Wolfwalk', col: '#d8ecf8', say: 'The pack walks with you. You run a little faster.', run: .07 },
    pearl:   { slot: 'a', q: 't3', name: 'Pearl Sheen', col: '#f2e6ff', say: 'Five pearls that think out loud. They take the edge off a blow.', ward: .04 },
    candle:  { slot: 'a', q: 'vh', name: 'Candleglow', col: '#ffcf7a', say: 'A few of the four hundred. They keep you warm in a long fight.', mend: .012 },
    drop:    { slot: 'a', q: 'v_Ua', name: 'Wet Sunlight', col: '#ffe98a', say: 'Drops of sun. When you are nearly down they give back part of your health, once every three minutes.', wind: .3 },
    raven:   { slot: 'a', q: 'hc', name: 'Raven Feathers', col: '#8a6ad8', say: 'Black feathers circle around you. Strong enemies notice you later.', hush: .5 },
  };
  // one item for every boss, and four from quests. kind = what it is, t = how far it is forged when you get it, c = its colours: metal, dark, light
  const U = (id, kind, t, from, name, c, say, stat) => ({ id, kind, t, name, c, say, ...(MOB[from] ? { boss: from } : { q: from }), ...stat });
  const LIST = [
    U('loaf', 'sword', 1, 'rx1', 'The Baker\'s Blade', ['#e8d2a0', '#c9912e', '#ffcf3a'], 'It was made to cut bread. It is very good at it, and it has a golden edge.', { dmg: 1.02, coin: .1 }),
    U('hum', 'bow', 2, 'rx2', 'The Humming Bow', ['#c98a4a', '#5a3a24', '#9affc0'], 'It hums when you get it right. You start to hum back.', { att: 1.06 }),
    U('sail', 'robe', 4, 'rx3', 'The Coat of Good Weather', ['#9fd0e8', '#4a7aa0', '#eaf8ff'], 'Cut from the sail of a ship that was never wet.', { ward: .05, rune: .05 }),
    U('door', 'shield', 8, 'rx4', 'The Door That Stayed', ['#8a5a34', '#c9a045', '#ffb04a'], 'Everything around it burned down. The door did not.', { ward: .07 }),
    U('rift', 'dagger', 1, 'riftwalker', 'Riftcutters', ['#9a7ae0', '#3a2a6a', '#c8a8ff'], 'Two halves of the same step. They strike twice more often.', { dmg: 1.05, twice: .12 }),
    U('crown', 'helm', 1, 'seedking', 'Crown of the Seedling King', ['#7fc45a', '#8a5a34', '#d8ff9a'], 'It is still growing. So are you.', { mend: .015 }),
    U('echo', 'long', 1, 'echo', 'The Second Shot', ['#8d8d9a', '#4a4a5a', '#c8f0ff'], 'Every arrow has an echo, and sometimes the echo hits too.', { dmg: 1.04, twice: .1 }),
    U('hide', 'body', 2, 'bramble', 'Bramblehide', ['#4f8a3a', '#6b4a2e', '#b8f08a'], 'Who hits you learns about thorns.', { thorn: .2 }),
    U('thorn', 'spear', 2, 'gravewarden', 'The Warden\'s Thorn', ['#8fbf5a', '#3f4a2a', '#c8ff8a'], 'It drinks a little of everything it touches.', { dmg: 1.05, leech: .05 }),
    U('wall', 'shield', 3, 'icol', 'Hand of the Colossus', ['#b8a58a', '#6a5a48', '#ffb35a'], 'It was the palm of something that stopped wars.', { ward: .09 }),
    U('shift', 'maul', 3, 'foreman', 'Last Shift', ['#7a7f8a', '#c9a04a', '#ffcf5a'], 'Forty names are scratched into the handle. Armour means nothing to it.', { dmg: 1.05, pierce: .2 }),
    U('mara', 'sword', 3, 'mara', "The Captain's Promise", ['#d8dce8', '#8c2b3c', '#ffd76a'], 'She always promised to pay you back. Enemies drop a good deal more coins.', { dmg: 1.05, coin: .3 }),
    U('tide', 'staff', 4, 'kraken', 'Tidecaller', ['#3f8fb8', '#24506a', '#7af0ff'], 'Every spell comes in with the tide and hits what stands close by.', { dmg: 1.04, splash: .3 }),
    U('cold', 'body', 5, 'coldheart', 'Coldheart Plate', ['#a8dcf0', '#5a8fb0', '#eaffff'], 'Your enemies hit less often. Their hands are cold.', { slow: .08, ward: .03 }),
    U('fang', 'great', 6, 'wyrm', 'Glacierfang', ['#c8f0ff', '#6fb0d0', '#ffffff'], 'One tooth. The wyrm has more, but it misses this one.', { dmg: 1.06, slow: .14 }),
    U('gale', 'long', 6, 'roc', 'Tempest\'s Reach', ['#6a7ad0', '#3a3f7a', '#f5e04a'], 'Strung with a feather as long as you are. It draws itself a little.', { dmg: 1.04, speed: .92 }),
    U('sting', 'cross', 6, 'sting', 'The Queen\'s Sting', ['#c9803a', '#5a2a1a', '#ffe25a'], 'It still twitches. Bolts go through nearly everything.', { dmg: 1.05, pierce: .2 }),
    U('page', 'hat', 6, 'librarian', 'The Last Page', ['#e8dcc0', '#8a5a34', '#ffe9a0'], 'Written by somebody who ran out of paper. One spell in eight costs no runes.', { rune: .125, dmg: 1.02 }),
    U('glass', 'helm', 9, 'glassking', 'Crown of Glass', ['#a8f0ea', '#e8c15a', '#d8ffff'], 'You see every blow a moment before it lands.', { att: 1.06, twice: .05 }),
    U('maw', 'dagger', 9, 'glassmaw', 'Glassfangs', ['#8fe8e0', '#2f8a90', '#e8ffff'], 'So sharp that armour does not notice until later.', { dmg: 1.05, pierce: .3 }),
    U('drake', 'body', 9, 'drake', 'Firestorm Mail', ['#c8452a', '#3a2226', '#ffb04a'], 'It burns whoever you love to fight.', { thorn: .25, ward: .03 }),
    U('grip', 'life', 8, 'wraith', 'Wraithgrip', ['#8f88b8', '#3a3550', '#b8ffd8'], 'The king held on to everything. Your spells heal you far more.', { dmg: 1.04, leech: .09 }),
    U('name', 'robe', 8, 'abbot', 'The Nameless Habit', ['#2f4a50', '#16202a', '#a8ffd8'], 'There was a name in the collar. Your spells hit harder.', { dmg: 1.07 }),
    U('nest', 'coat', 8, 'phoenix', 'Ashes in Spring', ['#e8782a', '#8a2a1a', '#ffe27a'], 'It dies and comes back. So do you: nearly down, half of your health returns, once every three minutes.', { wind: .5, dmg: 1.02 }),
    U('night', 'great', 11, 'morrigan', 'The Raven\'s Verdict', ['#3a2f5a', '#15101f', '#b88aff'], 'It passes judgement on everybody standing around.', { dmg: 1.06, splash: .25, leech: .04 }),
    U('prism', 'sword', 12, 'dragon', 'Heart of the Prism', ['#f4ecff', '#b89ae8', '#ffffff'], 'Eight colours, one blade. Nobody knows what it is.', { dmg: 1.09, att: 1.06, twice: .08 }),
    U('eight', 'shield', 4, 'vwarden', 'Eightfold Aegis', ['#3a5a9a', '#ffd76a', '#aef0ff'], 'Eight small lights, one for everybody who stood beside you.', { ward: .08, mend: .008 }),
  ];
  const UNIQ = {}; LIST.forEach(u => UNIQ[u.id] = u);
  const ODDS = 60, oddsOf = u => u.boss === 'vwarden' ? 12 : ODDS,      // the vault takes a whole party a good while
     SET = { helm: 'helm', hat: 'helm', cap: 'helm', shield: 'shield', tome: 'shield', quiver: 'shield', body: 'body', robe: 'body', coat: 'body' };
  const slotOf = u => GEAR[u.kind].slot, isArm = u => !!SET[u.kind], kindAt = sl => Object.keys(GEAR).find(k => GEAR[k].slot === sl), ofBoss = id => LIST.find(u => u.boss === id);
  // ---- what is working right now ----
  const inHand = s => { const u = UNIQ[s.rel.on[Core.slot(s)]]; return u || EFF[s.rel.w] || null; };
  const onBody = s => { const o = OUTFIT[Core.mode(s)] || {}; for (const p of ['body', 'helm', 'shield']) { const k = o[p] && s.gear[o[p]] != null ? o[p] : p, u = UNIQ[s.rel.on[k]]; if (!u || s.gear[k] == null) continue; if (p === 'shield' && Core.mode(s) === 'sword' && ARMS[Core.arm(s)].two) continue; return u; } return EFF[s.rel.a] || null; };
  const sum = (s, k) => { if (!s.rel) return 0; const a = inHand(s), b = onBody(s); return (a && a[k] || 0) + (b && b[k] || 0) + Wild.perk(s, k); }, mul = (s, k) => { if (!s.rel) return 1; const a = inHand(s), b = onBody(s); return (a && a[k] || 1) * (b && b[k] || 1); };
  function boost(s, p) {
    if (!s.rel) return p; const d = mul(s, 'dmg'), b = p.bolt || {}, both = (a, c) => 1 - (1 - (a || 0)) * (1 - c); p.att *= mul(s, 'att'); p.max = Math.max(1, p.max * d % 1 > .5 ? Math.ceil(p.max * d) : Math.floor(p.max * d)); p.speed *= mul(s, 'speed');
    const q = ['pierce', 'splash', 'slow', 'twice', 'leech'].map(k => sum(s, k)); if (q.some(Boolean)) p.bolt = { ...b, pierce: both(b.pierce, q[0]), splash: Math.min(.8, (b.splash || 0) + q[1]), slow: both(b.slow, q[2]), twice: (b.twice || 0) + q[3], leech: (b.leech || 0) + q[4] }; return p;
  }
  // ---- getting things ----
  function learn(s, id, ev) { const E = EFF[id]; if (!E || s.rel.e[id]) return false; s.rel.e[id] = 1; if (!s.rel[E.slot]) s.rel[E.slot] = id; (ev.relic = ev.relic || []).push('e:' + id); return true; }
  function gain(s, id, ev) { const u = UNIQ[id]; if (!u || s.rel.u[id] != null) return false; s.rel.u[id] = u.t; (ev.relic = ev.relic || []).push('u:' + id); return true; }
  function quest(s, id, ev) { for (const k in EFF) if (EFF[k].q === id) learn(s, k, ev); for (const u of LIST) if (u.q === id) gain(s, u.id, ev); Wild.questPet(s, id, ev); }
  // a boss: one chance in sixty, and after twice as many without luck it is certain
  function roll(s, m, ev, rnd = Math.random) { const u = ofBoss(m.id); if (!u || !s.rel || s.rel.u[u.id] != null) return; const odds = oddsOf(u), n = s.rel.k[m.id] = (s.rel.k[m.id] || 0) + 1; if (n >= odds * 2 || rnd() < 1 / odds) { gain(s, u.id, ev); } }
  // ---- wearing things ----
  const canWear = (s, u, t = s.rel.u[u.id]) => Core.lv(s, GEAR[u.kind].skill) >= reqOf(u.kind, t);
  function off(s, sl) { if (!s.rel.on[sl]) return false; delete s.rel.on[sl]; delete s.gear[sl]; const k = kindAt(sl); for (let t = ladder(k).length - 1; t >= 0; t--) if (s.bank[k + t] > 0 && Core.canEquip(s, k + t)) { Core.equip(s, k + t); break; } if (sl === 'weapon' || sl === 'staff' || sl === 'bow') return true; if (GEAR[k].base && s.gear[sl] == null && s.arm[GEAR[k].base] === k) delete s.arm[GEAR[k].base]; return true; }
  function wear(s, id) {
    const u = UNIQ[id], t = s.rel.u[id]; if (!u || t == null || !canWear(s, u)) return false; const sl = slotOf(u);
    if (isArm(u)) for (const k in SET) { const o = GEAR[k].slot; if (o !== sl && s.rel.on[o]) off(s, o); } if (s.rel.on[sl]) off(s, sl);
    if (s.gear[sl] != null) Core.toBank(s, u.kind + s.gear[sl]); s.gear[sl] = t; s.rel.on[sl] = id; if (!isArm(u)) Core.setArm(s, u.kind); return true;
  }
  // ---- to the next step at an anvil ----
  const next = (s, u) => { const t = s.rel.u[u.id] + 1; return ladder(u.kind)[t] && RECIPES[u.kind + t] ? { t, lv: reqOf(u.kind, t), inp: RECIPES[u.kind + t].inp.map(([i, n]) => [i, n * 2]), shards: RECIPES[u.kind + t].shards } : null; };
  const canForge = (s, u) => { const n = next(s, u); return !!n && Core.lv(s, GEAR[u.kind].skill) >= n.lv && n.inp.every(([i, k]) => Core.have(s, i) >= k) && (!n.shards || (s.shards[n.shards[0]] || 0) >= n.shards[1]); };
  function forge(s, id) { const u = UNIQ[id]; if (!u || s.rel.u[id] == null || !canForge(s, u)) return false; const n = next(s, u); n.inp.forEach(([i, k]) => Core.take(s, i, k)); if (n.shards) s.shards[n.shards[0]] -= n.shards[1]; s.rel.u[id] = n.t; if (s.rel.on[slotOf(u)] === id) s.gear[slotOf(u)] = n.t; return true; }
  // ---- capes: who has level 99 in a skill may wear its cape ----
  const capes = s => Object.keys(SKILLS).filter(k => Core.lv(s, k) >= 99);
  const fresh = () => ({ e: {}, u: {}, w: null, a: null, on: {}, k: {}, top: {}, cape: null });
  // from a save: known things only. Who did the quest before there was an effect gets it now
  function clean(o, s) {
    const r = s.rel = fresh(); o = o && typeof o === 'object' ? o : {}; const has = (x, k) => x && typeof x === 'object' && Object.hasOwn(x, k);
    for (const k in EFF) if (has(o.e, k) || s.qd[EFF[k].q]) r.e[k] = 1; for (const u of LIST) { if (has(o.u, u.id) && Number.isInteger(o.u[u.id]) && ladder(u.kind)[o.u[u.id]]) r.u[u.id] = Math.max(u.t, o.u[u.id]); else if (u.q && s.qd[u.q]) r.u[u.id] = u.t; if (u.boss && has(o.k, u.boss) && Number.isFinite(o.k[u.boss])) r.k[u.boss] = Math.max(0, Math.min(9999, Math.floor(o.k[u.boss]))); }
    for (const p of ['w', 'a']) { const k = o[p]; r[p] = typeof k === 'string' && r.e[k] && EFF[k].slot === p ? k : o[p] === undefined ? Object.keys(EFF).filter(k => r.e[k] && EFF[k].slot === p).pop() || null : null; }
    let worn = 0; for (const sl in o.on && typeof o.on === 'object' ? o.on : {}) { const u = typeof o.on[sl] === 'string' && has(UNIQ, o.on[sl]) && UNIQ[o.on[sl]]; if (!u || slotOf(u) !== sl || r.u[u.id] == null || s.gear[sl] !== r.u[u.id] || isArm(u) && worn++) continue; r.on[sl] = u.id; }
    for (const k in SKILLS) if (Core.lv(s, k) >= 99) { const t = o.top && o.top[k]; r.top[k] = Number.isFinite(t) && t > 0 && t <= Date.now() ? t : Date.now(); } if (typeof o.cape === 'string' && r.top[o.cape]) r.cape = o.cape;
  }
  // in words, for the windows
  const pc = v => Math.round(v * 100) + '%', WORDS = { dmg: v => `+${pc(v - 1)} damage`, att: v => `+${pc(v - 1)} accuracy`, speed: v => `${pc(1 - v)} quicker`, pierce: v => `ignores ${pc(v)} of armour`, splash: v => `${pc(v)} hits others close by`, slow: v => `enemies hit ${pc(v)} less often`, twice: v => `${pc(v)} chance to strike twice`, leech: v => `heals ${pc(v)} of the damage`, coin: v => `+${pc(v)} coins from enemies`, ward: v => `-${pc(v)} damage taken`, thorn: v => `gives back ${pc(v)} of a blow`, mend: v => `heals ${(v * 100).toFixed(1)}% every 6 s in a fight`, run: v => `+${pc(v)} running`, hush: v => `noticed from half as far`, luck: v => `${pc(v)} chance of one more when you gather`, wind: v => `once in 3 minutes ${pc(v)} health when nearly down`, rune: v => `${pc(v)} of your spells are free` };
  const words = E => Object.keys(WORDS).filter(k => E[k]).map(k => WORDS[k](E[k])).join(', ');
  // what others see of it: [weapon, armour, cape]. An item only shows when it is the one in your hand
  const shows = (s, tool) => { if (!s.rel) return null; const id = e => e ? e.id || Object.keys(EFF).find(k => EFF[k] === e) : 0, h = tool && tool === Core.arm(s) ? inHand(s) : null, l = [id(h), id(onBody(s)), s.rel.cape || 0, s.fest && s.fest.on || 0, s.fest && s.fest.s || 0]; return l.some(Boolean) ? l : null; };
  const read = a => { if (!Array.isArray(a)) return null; const E = (k, slot) => typeof k === 'string' && (Object.hasOwn(EFF, k) && EFF[k].slot === slot || Object.hasOwn(UNIQ, k) && isArm(UNIQ[k]) === (slot === 'a')) ? k : 0, l = [E(a[0], 'w'), E(a[1], 'a'), typeof a[2] === 'string' && Object.hasOwn(SKILLS, a[2]) ? a[2] : 0, Fest.has(Fest.HAT, a[3]) ? a[3] : 0, Fest.has(Fest.STRING, a[4]) ? a[4] : 0]; return l.some(Boolean) ? l : null; };
  return { EFF, UNIQ, LIST, oddsOf, slotOf, isArm, ofBoss, inHand, onBody, sum, mul, boost, learn, gain, quest, roll, canWear, wear, off, next, canForge, forge, capes, fresh, clean, words, shows, read };
})();
