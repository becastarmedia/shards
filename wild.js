// Hunting assignments, the collection book, pets and farming: what there is, and the rules for it.
// Like core.js: plain functions on the state, no DOM and no three.js. Core calls kill() and work(); ui.js and play.js do the rest.
// A farm bed is plain data, S.farm[place][no] = { p: what grows, t: when it was planted, w: watered }, so beds can lie anywhere.
const Wild = (() => {
  const rnd = Math.random, ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
  // ---- hunting ----
  // the masters: who sends you out, from which combat and Hunting level, and how much an assignment is worth
  const MASTERS = [
    { npc: 'rurik', combat: 1, lv: 1, pts: 8, up: 4 },
    { npc: 'hakon', combat: 40, lv: 30, pts: 18, up: 10 },
  ];
  const UPS = [
    { id: 'eye', name: "Hunter's Eye", cost: 40, say: '10% more damage to the creature you are hunting.' },
    { id: 'horn', name: 'Hunting Horn', cost: 60, say: 'Blow it and your next assignment comes to you, wherever you are.' },
    { id: 'knife', name: 'Trophy Knife', cost: 90, say: 'The creature you are hunting leaves gear behind twice as often.' },
    { id: 'bait', name: 'Sweet Bait', cost: 140, say: 'You find pets and rare things a quarter more often.' },
  ];
  const UP = {}; UPS.forEach(u => UP[u.id] = u);
  const DAILY = 12, SKIP = 6, SUPPLY = 10;
  const prey = m => !m.manual && !m.still && m.id !== 'hen';
  const today = () => { const d = new Date(); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); };
  // which creatures a master can send you to: near your own level, champions only for who knows the trade
  function game(s, i) {
    const cb = Core.combat(s), hl = Core.lv(s, 'hunting'), M = MASTERS[i], old = s.hunt.last;
    const near = (lo, hi) => MOBS.filter(m => prey(m) && m.id !== old && (!m.champ || hl >= 25) && m.lv <= cb + hi && m.lv >= lo && (i === 0 || m.lv >= 30));
    let l = near(Math.max(1, cb * .5), M.up); if (l.length < 3) l = near(1, M.up); return l.length ? l : [MOB.mouse, MOB.goblin].filter(m => m.id !== old);
  }
  const open = (s, i) => Core.combat(s) >= MASTERS[i].combat && Core.lv(s, 'hunting') >= MASTERS[i].lv;
  function assign(s, i) {
    if (s.hunt.t || !MASTERS[i] || !open(s, i)) return null; const l = game(s, i), m = l[ri(0, l.length - 1)], n = m.champ ? ri(3, 6) : ri(15, 25) + Math.min(15, Math.floor(Core.lv(s, 'hunting') / 5));
    return s.hunt.t = { id: m.id, n, left: n, by: i };
  }
  function skip(s) { const H = s.hunt; if (!H.t || H.pts < SKIP) return false; H.pts -= SKIP; H.last = H.t.id; H.t = null; return true; }
  const target = (s, m) => !!s.hunt.t && s.hunt.t.id === m.id;
  const has = (s, id) => !!s.hunt.up[id];
  function buyUp(s, id) { const u = UP[id], H = s.hunt; if (!u || H.up[id] || H.pts < u.cost) return false; H.pts -= u.cost; H.up[id] = 1; return true; }
  // a bundle for the road: food, arrows and runes of your own level
  function supply(s, ev) { const H = s.hunt; if (H.pts < SUPPLY) return false; H.pts -= SUPPLY; const t = k => Math.min(8, Math.floor(Core.lv(s, k) / 10)); for (const [i, n] of [['food' + t('hitpoints'), 15], ['arrow' + t('archery'), 80], ['rune' + t('magic'), 80]]) Core.receive(s, i, n, ev, 'bank'); return true; }
  function hunted(s, m, ev) {
    const H = s.hunt, T = H.t; if (!T || T.id !== m.id) return; const two = Core.lv(s, 'hunting') >= 60 && rnd() < .08 ? 2 : 1; T.left = Math.max(0, T.left - two); Core.count(s, 'hunted'); Core.addXp(s, 'hunting', Core.mobStats(m).hp * (m.champ ? 1.4 : 2), ev);
    pet(s, 'hunting', 1 / 2500, ev); if (T.left) { ev.hunt = { id: m.id, left: T.left, n: T.n }; return; }
    H.run++; H.done++; const day = today(), first = H.day !== day; H.day = day; const pts = Math.round(MASTERS[T.by].pts * (H.run % 10 === 0 ? 5 : H.run % 5 === 0 ? 3 : 1)) + (first ? DAILY : 0);
    H.pts += pts; H.last = T.id; H.t = null; ev.hunt = { id: m.id, left: 0, pts, first, run: H.run }; Core.addXp(s, 'hunting', Core.mobStats(m).hp * 6, ev);
  }

  // ---- pets: very rare. Each looks like something that lives in Velmora, only a good deal smaller ----
  const P = (id, name, from, rate, base, col, col2, size, say, more) => ({ id, name, from, rate, base, col, col2, size, say, more, perk: more.perk, prop: more.prop });
  const PETS = [
    P('prismling', 'Prismling', 'dragon', 1 / 60, 'dragon', '#a99af0', '#8ff0e8', .95, 'It has decided that you are the mountain it sleeps on.', { perk: { nip: .1 } }),
    P('emberling', 'Emberling', 'drake', 1 / 80, 'drake', '#d8502a', '#ffd76a', .9, 'It sneezes sparks. Keep it away from the hay.', { perk: { nip: .08 } }),
    P('snowcoil', 'Snowcoil', 'wyrm', 1 / 80, 'wyrm', '#a8d8f0', '#ffffff', .8, 'Cold to hold, and it wants to be held all day.', { perk: { slow: .04 } }),
    P('inkling', 'Inkling', 'kraken', 1 / 80, 'kraken', '#5a6fc0', '#ffb8d8', .8, 'It waves. With all of them.', { perk: { twice: .03 } }),
    P('cogling', 'Cogling', 'icol', 1 / 80, 'icol', '#9aa3b0', '#ffcf6a', .8, 'It ticks when it is happy.', { perk: { pierce: .06 } }),
    P('bramblet', 'Bramblet', 'bramble', 1 / 80, 'bramble', '#8a6a3c', '#6fd05a', .75, 'It bites, but only people you do not like.', { perk: { thorn: .08 } }),
    P('ashfeather', 'Ashfeather', 'phoenix', 1 / 80, 'phoenix', '#f07a2a', '#ffe27a', .8, 'It has burned down and got up again twice since breakfast.', { perk: { wind: .15 } }),
    P('littleecho', 'Little Echo', 'echo', 1 / 90, 'echo', '#8a80b0', '#e8dcff', .6, 'Whatever you say, it says it too. A little later.', { perk: { twice: .03 } }),
    P('stinglet', 'Stinglet', 'sting', 1 / 90, 'sting', '#c85a3a', '#ffcf6a', .6, 'The sting is real. The temper is not.', { perk: { nip: .08 } }),
    P('pebbles', 'Pebbles', 'mining', 1 / 9000, 'pebble', '#a8a294', '#8fe8e0', .75, 'You hit a rock, and it got up and followed you.', { perk: { mining: .07 } }),
    P('twig', 'Twig', 'woodcutting', 1 / 9000, 'seedling', '#8fcf5a', '#ffb0d0', .7, 'It counts the trees you cut. It says nothing. It counts.', { perk: { woodcutting: .07 } }),
    P('snip', 'Snip', 'fishing', 1 / 9000, 'crab', '#e8784a', '#ffe0b8', .5, 'It walks sideways, and still gets there first.', { perk: { fishing: .07 } }),
    P('clover', 'Clover', 'foraging', 1 / 9000, 'rhound', '#e08a3c', '#fff4e0', .65, 'A fox. It eats the herbs that you miss.', { skin: 'fox', perk: { foraging: .07 } }),
    P('cinder', 'Cinder', 'smithing', 1 / 6000, 'pup', '#5a2a20', '#ff9a4a', .6, 'It sleeps in the forge and wakes up when you do.', { perk: { save_smithing: .05 } }),
    P('agnes', 'Agnes', 'cooking', 1 / 6000, 'hen', '#f4efe6', '#d8382a', .55, 'She came to the kitchen as an ingredient, and talked her way out.', { perk: { burn: .4 } }),
    P('fizz', 'Fizz', 'alchemy', 1 / 6000, 'swisp', '#35b872', '#b8ffd8', .6, 'It was in the third bottle from the left.', { perk: { save_alchemy: .06 } }),
    P('glint', 'Glint', 'shardcraft', 1 / 60, 'shardling', '#d8c8ff', '#8ff0ff', .6, 'It hums. The shards hum back.', { perk: { shard: .05 } }),
    P('scout', 'Scout', 'hunting', 1, 'rhound', '#7a5a3c', '#e8d0a8', .7, 'It finds the trail before you have found your boots.', { perk: { hush: .2 } }),
    P('crumb', 'Crumb', 'farming', 1 / 400, 'mouse', '#b98d5b', '#f4e2c0', .42, 'It was living in the wheat. Now it lives in your pocket.', { perk: { farm: .5 } }),
    P('grub', 'Grub', 'goblin', 1 / 1200, 'goblin', '#9ac04a', '#e8d8a8', .85, 'Small, green, and very sure that he is your bodyguard.', { perk: { coin: .08 } }),
    // these four come along after a quest
    P('honk', 'Honk', 'q:pk2', 0, '', '#f6f3ea', '#f0962a', .72, 'The second goose. Nobody asked it to come, and nobody dares to send it back.', { prop: 'goose', perk: { ward: .03 } }),
    P('flake', 'Flake', 'q:wf1', 0, 'rwolf', '#eef6fb', '#a8d8f0', .72, 'The smallest of the White Pack. It has the biggest plans.', { perk: { run: .05 } }),
    P('hoot', 'Hoot', 'q:pu1', 0, 'owl', '#8a6ab0', '#ffe27a', .62, 'It knows what time it is. It looks at you as if you should know too.', { perk: { rune: .05 } }),
    P('nibble', 'Nibble', 'q:y11', 0, '', '#f2ead8', '#8a6a4a', .7, 'The one goat too many. It has eaten a map, a hat, and the word “no” from a sign.', { prop: 'goat', perk: { mend: .006 } }),
  ];
  const PET = {}; PETS.forEach(p => PET[p.id] = p);
  const luck = s => has(s, 'bait') ? 1.25 : 1;
  function pet(s, from, rate, ev) { const p = PETS.find(p => p.from === from); if (!p || s.pets[p.id] || rnd() >= (rate || p.rate) * luck(s)) return; s.pets[p.id] = 1; ev.pet = p.id; if (!s.pet) s.pet = p.id; }

  // a pet grows while it walks beside you and you play yourself: twenty levels, the last ones slowly. It helps a little with what it is good at, and more when it is bigger
  const TOP = 20, needs = l => 110 * Math.pow(l - 1, 2.4), levelOf = x => { let l = 1; while (l < TOP && needs(l + 1) <= x) l++; return l; }, lvOf = (s, id) => levelOf(s.grow[id] || 0), stage = l => l >= TOP ? 2 : l >= 8 ? 1 : 0, FORM = s => s.pet ? stage(lvOf(s, s.pet)) : 0, AID = [0, .05, .1], EVERY = 4;   // form 1 and 2 only show in a fight; AID = what they add to your own damage, in one blow of theirs to EVERY four of yours
  const part = l => .4 + .6 * (l - 1) / (TOP - 1), perk = (s, k) => { const p = s.pet && PET[s.pet]; return p && p.perk[k] ? p.perk[k] * part(lvOf(s, p.id)) : 0; };
  // dt seconds together. Gives back the new level when it went up
  function raise(s, dt) { const id = s.pet; if (!id) return 0; const a = lvOf(s, id); s.grow[id] = Math.min(needs(TOP), (s.grow[id] || 0) + dt); const b = lvOf(s, id); return b > a ? b : 0; }
  function questPet(s, q, ev) { const p = PETS.find(p => p.from === 'q:' + q); if (!p || s.pets[p.id]) return; s.pets[p.id] = 1; if (ev) ev.pet = p.id; if (!s.pet) s.pet = p.id; }
  const fromOf = p => p.from[1] === ':' ? `the quest “${questDef(p.from.slice(2)).name}”` : MOB[p.from] ? MOB[p.from].name : SKILLS[p.from][0];
  const pc = v => (v * 100 < 9.95 ? (v * 100).toFixed(1).replace('.0', '') : Math.round(v * 100)) + '%', HELP = { nip: v => `${pc(v)} chance to bite along when you hit`, slow: v => `enemies hit ${pc(v)} less often`, twice: v => `${pc(v)} chance that you strike twice`, pierce: v => `ignores ${pc(v)} of armour`, thorn: v => `${pc(v)} of a blow goes back`, wind: v => `nearly down: ${pc(v)} of your health back`, save_smithing: v => `${pc(v)} chance to keep your bars at the anvil`, save_alchemy: v => `${pc(v)} chance to keep your herbs`, burn: v => `you burn ${pc(v)} less`, shard: v => `${pc(v)} chance of a Shard when you gather`, hush: v => `strong enemies see you ${pc(v)} later`, farm: v => `${pc(v)} chance of two more from a bed`, coin: v => `${pc(v)} more coins from enemies`, ward: v => `${pc(v)} less damage taken`, run: v => `you walk ${pc(v)} faster`, rune: v => `${pc(v)} of your spells are free`, mend: v => `heals ${pc(v)} every 6 seconds in a fight` };
  const help = (p, l) => Object.entries(p.perk).map(([k, v]) => HELP[k] ? HELP[k](v * part(l)) : `${pc(v * part(l))} chance of one more when ${({ mining: 'mining', woodcutting: 'chopping', fishing: 'fishing', foraging: 'picking' })[k]}`).join(', ');

  // ---- keepsakes: one from every boss and champion, and one from every craft ----
  const KEEP = {
    riftwalker: "The Riftwalker's Lantern", bramble: "Bramblemaw's Tooth", seedking: 'Crown of Acorns', icol: 'Heart Spring', kraken: 'Black Pearl', wyrm: 'Unmelting Scale', roc: 'Thunder Egg', drake: 'Coal That Never Cools', wraith: "The Wraith Lord's Bell", phoenix: 'Last Feather', morrigan: "Raven Witch's Key", dragon: 'Scale of Eight Colours',
    echo: 'A Bottled Echo', gravewarden: 'Thorned Ring', foreman: "Foreman's Whistle", mara: 'Knife with Three Names', coldheart: 'Frozen Heartbeat', sting: "Queen's Barb", librarian: 'The Last Page', glassking: 'Glass Sceptre', glassmaw: 'Burnt Glass Eye', abbot: 'Rope Without a Bell',
    sylva: "Sylva's Braid", odo: 'Brass Medal', nerissa: 'Tide Comb', isolde: 'Winter Glove', raiju: 'Bottled Thunder', ignar: 'Ashen Signet', vesper: 'Night Veil', aurelia: 'Dawn Feather',
  };
  const FIND = {
    mining: ['Singing Geode', 1 / 2500], woodcutting: ['Nest with a Gold Egg', 1 / 2500], fishing: ['Message in a Bottle', 1 / 2500], foraging: ['Four-Leaf Clover', 1 / 2500], smithing: ["Master's Hallmark", 1 / 1800], cooking: ["Grandmother's Recipe", 1 / 1800], alchemy: ['Drop of Moonlight', 1 / 1800], hunting: ['White Antler', 1 / 900], farming: ['Golden Turnip', 1 / 120],
  };
  const bossOf = (l, f) => MOBS.filter(m => KEEP[m.id] && f(m)).sort((a, b) => a.lv - b.lv).map(m => ({ id: 'r:' + m.id, name: KEEP[m.id], from: m.name, mob: m.id }));
  const BOOK = [
    { id: 'boss', short: 'Bosses', name: 'Bosses of the lands', items: bossOf(MOBS, m => m.manual && !m.site) },
    { id: 'deep', short: 'Deep', name: 'Bosses of the deep', items: bossOf(MOBS, m => m.manual && m.site) },
    { id: 'champ', short: 'Champions', name: 'Champions', items: bossOf(MOBS, m => m.champ) },
    { id: 'find', short: 'Finds', name: 'Rare finds', items: Object.keys(FIND).map(k => ({ id: 'f:' + k, name: FIND[k][0], from: SKILLS[k][0], skill: k })) },
    { id: 'pets', short: 'Pets', name: 'Pets', items: PETS.map(p => ({ id: 'p:' + p.id, name: p.name, from: fromOf(p), pet: p.id })) },
    ...TIERS.map((T, t) => ({ id: 'g' + t, name: 'Gear of ' + T.place.replace(/^The/, 'the'), items: DROP_GEAR.map(k => dropId(k, t)).map(i => ({ id: 'd:' + i, name: itemName(i), from: 'Creatures and chests', item: i })) })),
  ];
  const LINE = {}; BOOK.forEach(b => b.items.forEach(i => LINE[i.id] = i));
  const own = (s, id) => id.startsWith('p:') ? !!s.pets[id.slice(2)] : !!s.log[id];
  const got = (s, b) => b.items.filter(i => own(s, i.id)).length, full = s => BOOK.filter(b => got(s, b) === b.items.length).length;
  const tally = s => BOOK.reduce((a, b) => [a[0] + got(s, b), a[1] + b.items.length], [0, 0]);
  // writes something in the book; ev.found = what is new in it
  function write(s, id, ev) { if (!LINE[id]) return; if (!s.log[id]) (ev.found = ev.found || []).push(id); s.log[id] = (s.log[id] || 0) + 1; }
  function keepsake(s, m, ev) { if (KEEP[m.id] && rnd() < (m.manual ? 1 / 20 : 1 / 120) * luck(s)) { write(s, 'r:' + m.id, ev); (ev.keep = ev.keep || []).push(KEEP[m.id]); } }

  // called by Core for every creature that falls, and for every piece of work that is done
  function kill(s, m, ev) { hunted(s, m, ev); keepsake(s, m, ev); pet(s, m.id, 0, ev); if (ev.hunt) find(s, 'hunting', ev); }
  function find(s, k, ev) { const F = FIND[k]; if (F && rnd() < F[1] * luck(s)) { write(s, 'f:' + k, ev); (ev.keep = ev.keep || []).push(F[0]); } }
  function work(s, k, ev) { pet(s, k, 0, ev); find(s, k, ev); }

  // ---- farming ----
  // beds open one by one with your Farming level. The same beds can lie on the farm and, later, somewhere else
  const BEDS = [1, 1, 12, 25, 42, 60], beds = s => BEDS.filter(l => Core.lv(s, 'farming') >= l).length;
  const bed = (s, at, i) => (s.farm[at] || [])[i] || null, ripeAt = b => b.t + SEEDS[b.p].min * 6e4;
  const grown = (b, now = Date.now()) => Math.max(0, Math.min(1, (now - b.t) / (SEEDS[b.p].min * 6e4))), ripe = b => !!b && grown(b) >= 1;
  function plant(s, at, i, p, ev) {
    const q = SEEDS[p]; if (!q || i < 0 || i >= beds(s) || bed(s, at, i) || Core.lv(s, 'farming') < q.lv || !Core.have(s, 'seed' + p)) return false;
    Core.take(s, 'seed' + p, 1); const l = s.farm[at] = s.farm[at] || BEDS.map(() => null); while (l.length <= i) l.push(null); l[i] = { p: +p, t: Date.now(), w: 0 }; Core.addXp(s, 'farming', Math.round(xpAt(q.lv) * 2), ev); Core.count(s, 'planted'); return true;
  }
  function water(s, at, i, ev) { const b = bed(s, at, i); if (!b || b.w || ripe(b)) return false; b.w = 1; Core.addXp(s, 'farming', Math.round(xpAt(SEEDS[b.p].lv) * 2), ev); return true; }
  function harvest(s, at, i, ev) {
    const b = bed(s, at, i); if (!ripe(b)) return 0; const q = SEEDS[b.p], n = ri(4, 6) + Math.floor(q.min / 60) + Math.floor(Core.lv(s, 'farming') / 20) + (b.w ? 3 : 0) + (rnd() < perk(s, 'farm') ? 2 : 0); s.farm[at][i] = null;
    Core.receive(s, q.gives, n, ev, 'bank'); Core.count(s, 'harvest'); Core.addXp(s, 'farming', Math.round(xpAt(q.lv) * (6 + q.min * .06)), ev); if (rnd() < .75) Core.receive(s, 'seed' + b.p, rnd() < .35 ? 2 : 1, ev, 'bank'); work(s, 'farming', ev); return n;
  }
  // seeds: for sale at the farm, and now and then between the herbs
  const stock = s => SEEDS.map((q, p) => p).filter(p => SEEDS[p].lv <= Core.lv(s, 'farming') + 3);
  function buySeed(s, p, n) { if (!stock(s).includes(p)) return 0; const c = seedCost(p); n = Math.min(n, Math.floor(s.coins / c)); if (n <= 0) return 0; s.coins -= n * c; Core.toBank(s, 'seed' + p, n); return n; }
  const seedCost = p => itemValue('seed' + p) * 2;
  function gleaned(s, ev) { if (rnd() < .035) { const l = SEEDS.map((q, p) => p).filter(p => SEEDS[p].lv <= Math.max(1, Core.lv(s, 'foraging'))).slice(-5); Core.receive(s, 'seed' + l[ri(0, l.length - 1)], 1, ev, 'bank'); } }

  // ---- the state ----
  const fresh = () => ({ hunt: { t: null, pts: 0, run: 0, done: 0, day: 0, last: null, up: {} }, log: {}, pets: {}, pet: null, grow: {}, farm: {} });
  function clean(o, s, n) {
    const H = o.hunt; if (H && typeof H === 'object') { const T = H.t, h = s.hunt; h.pts = Math.floor(n(H.pts, 0, 1e6, 0)); h.run = Math.floor(n(H.run, 0, 1e6, 0)); h.done = Math.floor(n(H.done, 0, 1e6, 0)); h.day = Math.floor(n(H.day, 0, 1e8, 0)); if (MOB[H.last]) h.last = H.last; for (const u of UPS) if (H.up && H.up[u.id]) h.up[u.id] = 1; if (T && MOB[T.id] && prey(MOB[T.id])) { const q = Math.floor(n(T.n, 1, 200, 1)); h.t = { id: T.id, n: q, left: Math.floor(n(T.left, 1, q, q)), by: MASTERS[T.by] ? +T.by : 0 }; } }
    for (const k in o.log || {}) if (LINE[k]) s.log[k] = Math.floor(n(o.log[k], 1, 1e6, 1)); for (const p of PETS) if (o.pets && o.pets[p.id]) s.pets[p.id] = 1; for (const p of PETS) { if (p.from[1] === ':' && o.qd && o.qd[p.from.slice(2)]) s.pets[p.id] = 1; if (s.pets[p.id] && o.grow && o.grow[p.id]) s.grow[p.id] = n(o.grow[p.id], 0, needs(TOP), 0); } if (s.pets[o.pet]) s.pet = o.pet;
    for (const at in o.farm || {}) if (/^[A-Za-z]{2,12}$/.test(at) && Array.isArray(o.farm[at]) && Object.keys(s.farm).length < 4) s.farm[at] = o.farm[at].slice(0, 12).map(b => b && SEEDS[b.p] ? { p: +b.p, t: n(b.t, 0, Date.now(), Date.now()), w: b.w ? 1 : 0 } : null);
  }
  return { MASTERS, UPS, PETS, PET, TOP, needs, lvOf, stage, FORM, AID, EVERY, perk, raise, questPet, fromOf, help, BOOK, LINE, KEEP, BEDS, DAILY, SKIP, SUPPLY, today, open, assign, skip, target, has, buyUp, supply, pet, own, got, full, tally, write, kill, work, beds, bed, ripeAt, grown, ripe, plant, water, harvest, stock, buySeed, seedCost, gleaned, fresh, clean };
})();
if (typeof module !== 'undefined') module.exports = Wild;
