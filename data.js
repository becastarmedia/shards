// Static game data. No rendering and no DOM here, so a server can load this file too.
// Domain order follows the Shards logo, clockwise from the top. N is the hub in the middle.
const RING = ['E', 'U', 'S', 'G', 'F', 'T', 'H', 'I'];
// Tier = level bracket. Each domain owns one tier of ore, wood, fish, herbs and monsters.
const TIERS = [
  { d: 'N', name: 'Neutral', place: 'The Breaklands', col: '#c9c2b4', dark: '#8a8172', wood: 'Wanderwood',  fish: 'Shardfin',     herb: 'Wander Mint' },
  { d: 'G', name: 'Grove',   place: 'The Wildheart',      col: '#3bb273', dark: '#257a4d', wood: 'Mosswood',    fish: 'Moss Carp',    herb: 'Bramble Leaf' },
  { d: 'I', name: 'Iron',    place: 'Copperhold',      col: '#8d99ae', dark: '#5d677a', wood: 'Ironbark',    fish: 'Rivet Eel',    herb: 'Cog Thistle' },
  { d: 'T', name: 'Tide',    place: 'The Sunken Coast',   col: '#2d7dd2', dark: '#1b5596', wood: 'Driftpalm',   fish: 'Reef Snapper', herb: 'Kelp Frond' },
  { d: 'F', name: 'Frost',   place: 'Rimevale',    col: '#8fd3f4', dark: '#4e9cc4', wood: 'Frostpine',   fish: 'Ice Trout',    herb: 'Snow Bell' },
  { d: 'S', name: 'Storm',   place: 'The Skyspire',  col: '#f5d547', dark: '#b89a1e', wood: 'Stormwillow', fish: 'Volt Ray',     herb: 'Spark Root' },
  { d: 'E', name: 'Ember',   place: 'The Ash Plains',    col: '#e4572e', dark: '#a83a1c', wood: 'Ashwood',     fish: 'Lava Eel',     herb: 'Cinder Bloom' },
  { d: 'H', name: 'Shadow',  place: 'The Nightwood',      col: '#7b4fbf', dark: '#52328a', wood: 'Gloomwood',   fish: 'Night Angler', herb: 'Duskshade' },
  { d: 'U', name: 'Sun',     place: 'The Dawn Towers', col: '#f6a623', dark: '#b8770f', wood: 'Sunoak',      fish: 'Sunfish',      herb: 'Dawn Lily' },
];
const TIER_OF = {}; TIERS.forEach((t, i) => TIER_OF[t.d] = i);
const REQ = t => t ? t * 10 : 1;                       // level needed for tier t
// Metals: four ordinary ones, then the eight shard metals. Those are mithril, the ore of one land and the shards of that land,
// in the order in which you travel through the lands, each one a step above the one before.
const METALS = [
  { name: 'Bronze',    lv: 1,  col: '#c07a3a', dark: '#7c4a22' },
  { name: 'Iron',      lv: 10, col: '#8f8a84', dark: '#55514d' },
  { name: 'Steel',     lv: 20, col: '#c6ccd6', dark: '#7f8794' },
  { name: 'Mithril',   lv: 30, col: '#5268b8', dark: '#2f3d7c' },
  { name: 'Verdant',   lv: 40, d: 'G', col: '#3bb273', dark: '#257a4d' },
  { name: 'Cogsteel',  lv: 45, d: 'I', col: '#8d99ae', dark: '#b0803a' },
  { name: 'Tidesteel', lv: 50, d: 'T', col: '#2d9dd2', dark: '#1b5596' },
  { name: 'Rimesteel', lv: 55, d: 'F', col: '#8fd3f4', dark: '#4e9cc4' },
  { name: 'Volt',      lv: 60, d: 'S', col: '#f5d547', dark: '#b89a1e' },
  { name: 'Magma',     lv: 70, d: 'E', col: '#e4572e', dark: '#a83a1c' },
  { name: 'Dusk',      lv: 80, d: 'H', col: '#7b4fbf', dark: '#52328a' },
  { name: 'Solar',     lv: 90, d: 'U', col: '#f6a623', dark: '#b8770f' },
  { name: 'Prism',     lv: 95, prism: 1, col: '#f3ecff', dark: '#a78be0' },
];
// Prism, the last metal, holds the light of all eight shards; whoever wears it picks the colour (S.prism). New ones only at the end.
const PRISM = 12, HUES = [['Clear', '#f3ecff', '#a78be0'], ['Ruby', '#e0304a', '#7d1f5e'], ['Coral', '#ff7a5c', '#c23a5a'], ['Amber', '#f7a52a', '#b4531c'], ['Citrine', '#f7e04a', '#c08a1e'], ['Jade', '#35c46e', '#13736a'], ['Lagoon', '#25c4c0', '#17699a'], ['Sapphire', '#2f6df0', '#33289c'],
  ['Sky', '#8fd0ff', '#5a78d8'], ['Amethyst', '#9a54e8', '#51279a'], ['Rose', '#ff8fc4', '#b04a9c'], ['Onyx', '#34323f', '#8a7cc0'], ['Pearl gold', '#f6e7c0', '#c99532']];
const cleanHue = i => HUES[i] && Number.isInteger(i) ? i : 0, setPrism = i => { const [, c, d] = HUES[cleanHue(i)]; METALS[PRISM].col = c; METALS[PRISM].dark = d; };
// Ores: 0 to 8 are the everyday ore of each land, the last four came later. at = the lands where it is dug.
const ORES = [
  { name: 'Copper Ore',  lv: 1,  at: 'N',  col: '#d08040', dark: '#8a4f24' },
  { name: 'Iron Ore',    lv: 10, at: 'GI', col: '#a8553a', dark: '#6b3424' },
  { name: 'Coal',        lv: 20, at: 'I',  col: '#2c2a30', dark: '#17161b' },
  { name: 'Mithril Ore', lv: 30, at: 'T',  col: '#5268b8', dark: '#2f3d7c' },
  { name: 'Rime Ore',    lv: 40, at: 'F',  col: '#8fd3f4', dark: '#4e9cc4' },
  { name: 'Voltite',     lv: 50, at: 'S',  col: '#f5d547', dark: '#b89a1e' },
  { name: 'Magmite',     lv: 60, at: 'E',  col: '#e4572e', dark: '#a83a1c' },
  { name: 'Duskite',     lv: 70, at: 'H',  col: '#7b4fbf', dark: '#52328a' },
  { name: 'Solarite',    lv: 80, at: 'U',  col: '#f6a623', dark: '#b8770f' },
  { name: 'Tin Ore',     lv: 1,  at: 'N',  col: '#d8dce2', dark: '#969ca6' },
  { name: 'Mosstone',    lv: 40, at: 'G',  col: '#3bb273', dark: '#257a4d' },
  { name: 'Cogstone',    lv: 45, at: 'I',  col: '#c9a04a', dark: '#7d6330' },
  { name: 'Pearlstone',  lv: 50, at: 'T',  col: '#c8eef2', dark: '#2d7dd2' },
];
// what the quarries of a land hold, one entry per quarry
const QUARRY = { N: [[0, 9], [9, 0]], G: [[1], [1], [10]], I: [[2], [1, 2], [11]], T: [[3], [3], [12]], F: [[4], [4], [4]], S: [[5], [5], [5]], E: [[6], [6], [6]], H: [[7], [7], [7]], U: [[8], [8], [8]] };
const SHARD_ORE = { G: 10, I: 11, T: 12, F: 4, S: 5, E: 6, H: 7, U: 8 };
const METAL_AT = [0, 1, 2, 3, 4, 6, 8, 9, 10];         // the metal that belongs to the level of tier t: for bows, staves, rods and arrows

const SKILLS = {
  attack:      ['Attack',      'Hit more often and wield better swords.'],
  strength:    ['Strength',    'Hit harder.'],
  defence:     ['Defence',     'Dodge blows and wear better armour.'],
  archery:     ['Archery',     'Shoot better bows, hit harder from a distance.'],
  magic:       ['Magic',       'Cast stronger spells, and learn new ones for your spellbook.'],
  hitpoints:   ['Hitpoints',   'More health.'],
  mining:      ['Mining',      'Dig ore out of rocks.'],
  woodcutting: ['Woodcutting', 'Fell trees for logs.'],
  fishing:     ['Fishing',     'Catch fish in the pools.'],
  foraging:    ['Foraging',    'Pick herbs for potions and ingredients for the kitchen.'],
  smithing:    ['Smithing',    'Smelt ore and forge gear.'],
  cooking:     ['Cooking',     'Cook fish and meat. Dishes also make you better at something for a while.'],
  alchemy:     ['Alchemy',     'Brew potions that boost your XP for a while.'],
  shardcraft:  ['Shardcraft',  'Strengthen domains at the Prism Altar.'],
  hunting:     ['Hunting',     'Go after the creatures that a hunt master sends you to.'],
  farming:     ['Farming',     'Plant seeds. They keep growing while you are away.'],
};
// Gathering kinds: the skill, the tool slot, the item it gives and the verb.
const GATHER = {
  ore:  { skill: 'mining',      tool: 'pick', verb: 'Mine',  busy: 'Mining' },
  tree: { skill: 'woodcutting', tool: 'axe',  verb: 'Chop',   busy: 'Chopping', item: 'log' },
  fish: { skill: 'fishing',     tool: 'rod',  verb: 'Fish',   busy: 'Fishing' },
  herb: { skill: 'foraging',    tool: null,   verb: 'Pick',  busy: 'Picking herbs' },
  crop: { skill: 'foraging',    tool: null,   verb: 'Gather', busy: 'Gathering food' },
};
const GATHER_XP = [10, 16, 24, 34, 46, 60, 76, 94, 115];
// the same ladder for things that need a level in between
const MEAT = [{ name: 'Raw Beef', lv: 1, col: '#c0483a', dark: '#7a2a24' }, { name: 'Raw Chicken', lv: 1, col: '#e8b49a', dark: '#b07a62' }];
const FOODS = [...TIERS, { name: 'Roast Beef', lv: 1, heal: 8, col: '#8a4a2a', dark: '#5a2e1a' }, { name: 'Roast Chicken', lv: 1, heal: 6, col: '#d8954a', dark: '#94602a' }];      // cooked fish of every land, then what comes from a farm
// what grows, buzzes and clucks around the villages: ingredients. at = the lands where it is found
const CROPS = [
  { name: 'Wheat',       lv: 1,  at: 'NUI', col: '#e2bb52', dark: '#a87a28' },
  { name: 'Egg',         lv: 1,  at: 'NGS', col: '#f2e2c4', dark: '#b98a5a' },
  { name: 'Milk',        lv: 3,  at: 'NF',  col: '#f4f4ee', dark: '#8d99ae' },
  { name: 'Onion',       lv: 5,  at: 'NIT', col: '#c9864a', dark: '#6fae4a' },
  { name: 'Potato',      lv: 8,  at: 'NFE', col: '#b98a4e', dark: '#7a5a30' },
  { name: 'Mushroom',    lv: 14, at: 'GH',  col: '#c8583a', dark: '#efe2c8' },
  { name: 'Apple',       lv: 20, at: 'GIT', col: '#d8382a', dark: '#4f9a3e' },
  { name: 'Honey',       lv: 30, at: 'GTU', col: '#f2a92a', dark: '#a8681a' },
  { name: 'Fire Pepper', lv: 40, at: 'SEH', col: '#e2321e', dark: '#4a8a38' },
];
// What you can grow. gives = what you harvest, min = minutes until it is ripe, shape = how it stands in the bed
const S_ = (gives, lv, min, shape) => { const [k, t] = [gives.slice(0, 4), +gives.slice(4)], q = k === 'crop' ? CROPS[t] : TIERS[t]; return { gives, lv, min, shape, name: (k === 'crop' ? q.name : q.herb) + (shape === 'tree' ? ' Sapling' : shape === 'cap' ? ' Spores' : ' Seeds'), col: q.col, dark: q.dark }; };
const SEEDS = [S_('crop0', 1, 10, 'corn'), S_('crop3', 6, 15, 'bulb'), S_('herb0', 10, 20, 'herb'), S_('crop4', 15, 30, 'bush'), S_('herb1', 20, 40, 'herb'), S_('crop5', 26, 50, 'cap'), S_('herb2', 32, 60, 'herb'), S_('herb3', 38, 80, 'herb'), S_('crop8', 44, 90, 'fruit'), S_('herb4', 49, 110, 'herb'), S_('crop6', 54, 200, 'tree'), S_('herb5', 60, 140, 'herb'), S_('herb6', 67, 180, 'herb'), S_('herb7', 76, 240, 'herb'), S_('herb8', 85, 320, 'herb')];
// Dishes: more than one ingredient, and each one does something for you for a while. eff = what it does, in percent.
// steps = what you do when you cook it yourself; the numbers of inp are in the order in which it goes into the pot.
const DISHES = [
  { name: 'Country Bread',     lv: 1,  heal: 9,  eff: { regen: 100 }, inp: [['crop0', 3]], col: '#c98a42', dark: '#8a5424', steps: ['Knead', 'Shape', 'Out of the oven'] },
  { name: 'Farm Omelette',     lv: 8,  heal: 14, eff: { gather: 6 }, inp: [['crop1', 2], ['crop2', 1], ['crop3', 1]], col: '#f2c94a', dark: '#c98a2a', steps: ['Whisk', 'Pour', 'Fold'] },
  { name: 'Beef Stew',         lv: 15, heal: 22, eff: { hp: 10 }, inp: [['meat0', 1], ['crop4', 2], ['crop3', 1]], col: '#8a4a26', dark: '#c98a42', steps: ['Brown the beef', 'Stir', 'Take it off'] },
  { name: 'Creamy Fish Soup',  lv: 22, heal: 27, eff: { fish: 14 }, inp: [['fish1', 1], ['crop2', 1], ['crop3', 1]], col: '#f0dcb0', dark: '#6fae4a', steps: ['Fillet', 'Simmer', 'Ladle'] },
  { name: 'Mushroom Pie',      lv: 30, heal: 32, eff: { magic: 8 }, inp: [['crop5', 3], ['crop0', 2], ['crop1', 1]], col: '#c08a48', dark: '#c8583a', steps: ['Roll the dough', 'Fill', 'Out of the oven'] },
  { name: 'Honey Apple Tart',  lv: 36, heal: 30, eff: { run: 14 }, inp: [['crop6', 3], ['crop0', 2], ['crop7', 1]], col: '#d8983a', dark: '#d8382a', steps: ['Slice', 'Glaze', 'Out of the oven'] },
  { name: "Miner's Pasty",     lv: 44, heal: 38, eff: { mine: 14 }, inp: [['meat0', 1], ['crop4', 2], ['crop0', 2]], col: '#c8904a', dark: '#7a4a22', steps: ['Chop', 'Crimp', 'Out of the oven'] },
  { name: 'Glazed Trout',      lv: 52, heal: 44, eff: { def: 12 }, inp: [['fish4', 1], ['crop7', 1], ['herb4', 1]], col: '#d88a3a', dark: '#8fd3f4', steps: ['Season', 'Baste', 'Turn'] },
  { name: 'Roast Dinner',      lv: 60, heal: 50, eff: { hp: 16, regen: 100 }, inp: [['meat1', 2], ['crop4', 3], ['crop3', 2]], col: '#c8823a', dark: '#6fae4a', steps: ['Season', 'Baste', 'Carve'] },
  { name: 'Fire Curry',        lv: 68, heal: 48, eff: { dmg: 10 }, inp: [['meat1', 2], ['crop8', 2], ['crop2', 1], ['crop3', 1]], col: '#d8501e', dark: '#f4e8c8', steps: ['Toast the pepper', 'Stir', 'Taste'] },
  { name: 'Stargazer Pie',     lv: 77, heal: 58, eff: { cd: 20 }, inp: [['fish6', 1], ['crop1', 2], ['crop4', 2], ['crop0', 2]], col: '#d8a050', dark: '#e4572e', steps: ['Roll the dough', 'Set the fish', 'Out of the oven'] },
  { name: 'Feast of the Dawn', lv: 87, heal: 80, eff: { dmg: 8, def: 8, hp: 12, regen: 100 }, inp: [['fish8', 1], ['meat0', 2], ['crop8', 1], ['crop7', 2], ['crop5', 2]], col: '#f6a623', dark: '#b8402a', steps: ['Light the coals', 'Glaze', 'Serve'] },
];
const EFFECT = { regen: 'health comes back twice as fast', gather: 'faster mining, chopping, fishing and picking', hp: 'more health', fish: 'faster fishing', magic: 'more magic damage', run: 'faster on your feet', mine: 'faster mining and woodcutting', def: 'better defence', dmg: 'more damage', cd: 'spells are ready sooner' };
const effectText = (t, fine) => Object.entries(DISHES[t].eff).map(([k, v]) => k === 'regen' ? EFFECT[k] : `${Math.round(v * (fine ? 1.5 : 1))}% ${EFFECT[k]}`).join(', ');
const MEAL_TIME = [480, 900];      // seconds: an ordinary dish, and a fine one
const xpAt = lv => { const l = [...GATHER_XP, 138], q = Math.max(0, lv < 10 ? 0 : lv / 10), i = Math.min(8, Math.floor(q)); return Math.round(l[i] + (l[i + 1] - l[i]) * (q - i)); };

// Things you can make. inp = [item, amount][]; heavy = multiplies XP.
const GEAR = {
  sword:  { label: 'Sword',   slot: 'weapon', skill: 'attack',      metal: 1, inp: t => [['bar' + t, 3], ['log' + logAt(t), 1]] },
  bow:    { label: 'Bow',     slot: 'bow',    skill: 'archery',     inp: t => [['log' + t, 3], ['bar' + METAL_AT[t], 1]] },
  staff:  { label: 'Staff',   slot: 'staff',  skill: 'magic',       inp: t => [['log' + t, 2], ['bar' + METAL_AT[t], 2]] },
  // other weapons: base = the way of fighting they belong to. What makes each one different is in ARMS
  great:  { label: 'Greatsword',   slot: 'great',  skill: 'attack',  metal: 1, base: 'sword', inp: t => [['bar' + t, 5], ['log' + logAt(t), 1]] },
  dagger: { label: 'Twin Daggers', slot: 'dagger', skill: 'attack',  metal: 1, base: 'sword', inp: t => [['bar' + t, 3], ['log' + logAt(t), 2]] },
  maul:   { label: 'Warhammer',    slot: 'maul',   skill: 'attack',  metal: 1, base: 'sword', inp: t => [['bar' + t, 4], ['log' + logAt(t), 2]] },
  spear:  { label: 'Spear',        slot: 'spear',  skill: 'attack',  metal: 1, base: 'sword', inp: t => [['bar' + t, 2], ['log' + logAt(t), 3]] },
  long:   { label: 'Longbow',      slot: 'long',   skill: 'archery', base: 'bow',   inp: t => [['log' + t, 5], ['bar' + METAL_AT[t], 1]] },
  cross:  { label: 'Crossbow',     slot: 'cross',  skill: 'archery', base: 'bow',   inp: t => [['log' + t, 3], ['bar' + METAL_AT[t], 3]] },
  life:   { label: 'Life Staff',   slot: 'life',   skill: 'magic',   base: 'staff', inp: t => [['log' + t, 3], ['bar' + METAL_AT[t], 1], ['herb' + t, 4]] },
  helm:   { label: 'Helm',    slot: 'helm',   skill: 'defence',     metal: 1, inp: t => [['bar' + t, 2]] },
  body:   { label: 'Plate',   slot: 'body',   skill: 'defence',     metal: 1, inp: t => [['bar' + t, 5]] },
  shield: { label: 'Shield',  slot: 'shield', skill: 'defence',     metal: 1, inp: t => [['bar' + t, 3], ['log' + logAt(t), 2]] },
  pick:   { label: 'Pickaxe', slot: 'pick',   skill: 'mining',      metal: 1, inp: t => [['bar' + t, 2], ['log' + logAt(t), 2]] },
  axe:    { label: 'Axe',     slot: 'axe',    skill: 'woodcutting', metal: 1, inp: t => [['bar' + t, 2], ['log' + logAt(t), 2]] },
  // what you wear with a staff and with a bow. Less of a wall than metal, but it makes you hit harder.
  hat:    { label: 'Hat',     slot: 'hat',    skill: 'magic',   set: 'staff', make: ['alchemy', 'lab', 'Weave'], inp: t => [['cloth' + t, 2]] },
  robe:   { label: 'Robe',    slot: 'robe',   skill: 'magic',   set: 'staff', make: ['alchemy', 'lab', 'Weave'], inp: t => [['cloth' + t, 5]] },
  tome:   { label: 'Tome',    slot: 'tome',   skill: 'magic',   set: 'staff', make: ['alchemy', 'lab', 'Bind'], inp: t => [['cloth' + t, 2], ['rune' + t, 40]] },
  cap:    { label: 'Hood',    slot: 'cap',    skill: 'archery', set: 'bow', make: ['smithing', 'forge', 'Stitch'], inp: t => [['hide' + t, 2]] },
  coat:   { label: 'Jerkin',  slot: 'coat',   skill: 'archery', set: 'bow', make: ['smithing', 'forge', 'Stitch'], inp: t => [['hide' + t, 5]] },
  quiver: { label: 'Quiver',  slot: 'quiver', skill: 'archery', set: 'bow', make: ['smithing', 'forge', 'Stitch'], inp: t => [['hide' + t, 2], ['log' + t, 1]] },
  rod:    { label: 'Rod',     slot: 'rod',    skill: 'fishing',     inp: t => [['bar' + METAL_AT[t], 1], ['log' + t, 3]] },
};
const logAt = t => Math.min(8, Math.floor(METALS[t].lv / 10));
const SLOTS = { weapon: 'Sword', bow: 'Bow', staff: 'Staff', great: 'Two hands', dagger: 'Two hands', maul: 'One hand', spear: 'Two hands', long: 'Two hands', cross: 'Two hands', life: 'Two hands', shield: 'Shield', helm: 'Helm', body: 'Body', pick: 'Pickaxe', axe: 'Axe', rod: 'Rod', hat: 'With magic: head', robe: 'With magic: body', tome: 'With magic: off hand', cap: 'With a bow: head', coat: 'With a bow: body', quiver: 'With a bow: back' };
// the clothes that belong to a way of fighting, and the piece of metal each one stands in for. They go on by themselves with the staff or the bow.
const OUTFIT = { staff: { helm: 'hat', body: 'robe', shield: 'tome' }, bow: { helm: 'cap', body: 'coat', shield: 'quiver' } };
const WEAVE = ['Apprentice', 'Thornweave', 'Cogspun', 'Tidewoven', 'Rimesilk', 'Stormspun', 'Emberweave', 'Duskwoven', 'Sunspun'], LEATHER = ['Leather', 'Mosshide', 'Rivet', 'Reefskin', 'Frostfur', 'Stormhide', 'Cinderhide', 'Nightskin', 'Sunmane'];
const HIDES = /^(quad|bird|bat|crab|whale|serpent|dragon|kraken)$/;      // creatures that leave a hide
// every kind of item runs along one of three ladders: metals, ores or the lands
const isMetal = k => k === 'bar' || !!(GEAR[k] && GEAR[k].metal), ladder = k => isMetal(k) ? METALS : k === 'ore' ? ORES : k === 'meat' ? MEAT : k === 'food' ? FOODS : k === 'crop' ? CROPS : k === 'dish' || k === 'fine' ? DISHES : k === 'seed' ? SEEDS : TIERS;
const reqOf = (k, t) => ladder(k)[t].lv || REQ(t), colOf = (k, t) => ladder(k)[t], metalOf = (k, t) => isMetal(k) ? t : METAL_AT[t];
const power = (k, t) => { const l = reqOf(k, t); return l < 10 ? 0 : l / 10; };      // how strong a step of the ladder is; 1 = level 10
const nodeXp = (kind, t) => kind === 'ore' ? xpAt(ORES[t].lv) : kind === 'crop' ? xpAt(CROPS[t].lv) : GATHER_XP[t];
const RECIPES = {};
// what goes into one bar. Every step up the ladder asks for more, and for more kinds of things (Jari).
// shard metals, from Verdant to Solar: [mithril bars, ore of the land, coal, shards, herbs of the land, potions of the land]
const SMELT = [[1, 3, 4, 4, 0, 0], [1, 4, 5, 5, 0, 0], [2, 4, 6, 6, 0, 0], [2, 5, 7, 8, 1, 0], [2, 6, 8, 10, 2, 0], [3, 7, 10, 12, 3, 0], [3, 8, 12, 15, 3, 1], [4, 10, 14, 20, 4, 1]];
function smelt(M, t) {
  if (M.prism) return [...METALS.flatMap((m, i) => m.d ? [['bar' + i, 1]] : []), ['ore2', 20], ['pot8', 2]];
  if (!M.d) return [[['ore0', 1], ['ore9', 1]], [['ore1', 2]], [['ore1', 2], ['ore2', 2]], [['ore3', 2], ['ore2', 4]]][t];
  const [bar, ore, coal, , herb, pot] = SMELT[t - 4], l = TIER_OF[M.d]; return [['bar3', bar], ['ore' + SHARD_ORE[M.d], ore], ['ore2', coal], ['herb' + l, herb], ['pot' + l, pot]].filter(i => i[1]);
}
METALS.forEach((M, t) => {
  const x = xpAt(M.lv), inp = smelt(M, t);
  RECIPES['bar' + t] = { skill: 'smithing', at: 'forge', req: M.lv, inp, xp: x * (M.prism ? 9 : [1.6, 1.6, 1.9, 2.3][t] || 2.4 + (t - 4) * .35), verb: M.prism ? 'Fuse' : 'Smelt' }; if (M.d) RECIPES['bar' + t].shards = [M.d, SMELT[t - 4][3]];
  for (const g in GEAR) if (GEAR[g].metal) { const inp = GEAR[g].inp(t); RECIPES[g + t] = { skill: 'smithing', at: 'forge', req: Math.min(99, M.lv + (g === 'body' ? 4 : g === 'shield' ? 3 : g === 'helm' ? 2 : 0)), inp, xp: x * 2.2 * inp[0][1], verb: 'Forge' }; }
});
TIERS.forEach((T, t) => {
  const x = GATHER_XP[t];
  for (const g in GEAR) if (!GEAR[g].metal) { const inp = GEAR[g].inp(t); const [skill, at, verb] = GEAR[g].make || ['smithing', 'forge', 'Forge']; RECIPES[g + t] = { skill, at, req: REQ(t), inp, xp: x * 2.2 * inp[0][1], verb }; }
  RECIPES['cloth' + t] = { skill: 'alchemy', at: 'lab', req: REQ(t), inp: [['herb' + t, 2]], xp: x * 1.6, verb: 'Weave' };
  RECIPES['food' + t] = { skill: 'cooking', at: 'range', req: REQ(t), inp: [['fish' + t, 1]], xp: x * 1.3, verb: 'Cook' };
  if (t < 2) RECIPES['food' + (9 + t)] = { skill: 'cooking', at: 'range', req: 1, inp: [['meat' + t, 1]], xp: 15 - t * 2, verb: 'Roast' };
  RECIPES['arrow' + t] = { skill: 'smithing', at: 'forge', req: REQ(t), inp: [['bar' + METAL_AT[t], 1], ['log' + t, 1]], out: t < 4 ? 20 : 20 + (t - 3) * 15, xp: x * 2.6, verb: 'Fletch' };
  RECIPES['rune' + t]  = { skill: 'alchemy', at: 'lab',   req: REQ(t), inp: [['herb' + t, 1], ['ore' + t, 1]], out: 20 + t * 5, xp: x * 2.4, verb: 'Bind' };
  RECIPES['pot' + t]  = { skill: 'alchemy', at: 'lab',   req: REQ(t), inp: [['herb' + t, 3]], xp: x * 2.8, verb: 'Brew' };
});
DISHES.forEach((D, t) => { RECIPES['dish' + t] = { skill: 'cooking', at: 'range', req: D.lv, inp: D.inp, xp: Math.round(xpAt(D.lv) * (1.2 + D.inp.reduce((a, i) => a + i[1], 0) * .35)), verb: 'Cook' }; });

// Monsters and champions of Velmora. look = 3D body type.
const M = (id, name, t, lv, look, col, col2, scale, extra) => ({ id, name, t, lv, look, col, col2, scale, ...extra });
const MOBS = [
  M('mouse', 'Field Mouse', 0, 1, 'quad', '#a98d6b', '#e6cfae', .5),
  M('rhound', 'Rift Hound', 0, 6, 'quad', '#6d6a86', '#c9c2f0', .85),
  M('boar', 'Moss Boar', 1, 12, 'quad', '#4d6b3a', '#8fbf5a', 1, { tusk: 1 }),
  M('treant', 'Elder Treant', 1, 16, 'elder', '#6b4a2c', '#3f8f4d', 1.1),
  M('sylva', 'Sylva, Heart of the Wild', 1, 19, 'hum', '#2f8f55', '#d8f0a0', 1.35, { champ: 1, hair: '#2f7a3e' }),
  M('rivet', 'Rivet Golem', 2, 22, 'golem', '#7c8696', '#d99b4a', .9),
  M('titan', 'Clockwork Titan', 2, 26, 'golem', '#9aa3b0', '#e8c15a', 1.25),
  M('odo', 'Odo, Brass Marshal', 2, 29, 'hum', '#c08a3a', '#f3d58a', 1.4, { champ: 1, hair: '#2a2024' }),
  M('crab', 'Crab Knight', 3, 32, 'crab', '#d9603f', '#f0b08a', 1),
  M('levi', 'Deep Leviathan', 3, 36, 'whale', '#1f5f86', '#cfe8ee', 1.2, {}),
  M('nerissa', 'Nerissa, Tide Queen', 3, 39, 'hum', '#2d7dd2', '#a8f0ea', 1.35, { champ: 1, hair: '#7fd0ee' }),
  M('rwolf', 'Rime Wolf', 4, 42, 'quad', '#b9d8ea', '#ffffff', 1),
  M('fgiant', 'Frost Giant', 4, 46, 'golem', '#8fc4e0', '#eaf8ff', 1.4),
  M('isolde', "Isolde, Winter's Edge", 4, 49, 'hum', '#6fb6dc', '#ffffff', 1.35, { champ: 1, hair: '#eef6ff' }),
  M('hawk', 'Thunder Hawk', 5, 52, 'bird', '#6a5a2c', '#f5d547', 1),
  M('owl', 'Storm Owl', 5, 56, 'bird', '#4c4566', '#f7c531', 1.35, {}),
  M('raiju', 'Raiju, Thunder Fang', 5, 59, 'quad', '#2a7be0', '#ffe27a', 1.7, { champ: 1 }),
  M('pup', 'Cinder Pup', 6, 62, 'quad', '#5a2a20', '#ff8a3a', .8),
  M('mgolem', 'Magma Golem', 6, 66, 'golem', '#3a3036', '#ff7a2a', 1.3, {}),
  M('ignar', 'Ignar, the Ashen Crown', 6, 69, 'hum', '#8c2b1c', '#ffb04a', 1.45, { champ: 1, hair: '#3a2420' }),
  M('ghound', 'Grave Hound', 7, 72, 'quad', '#3c3450', '#a986e6', 1.05),
  M('bone', 'Bone Knight', 7, 76, 'hum', '#d8d2c0', '#6b4fa0', 1.1, { hair: '#d8d2c0' }),
  M('vesper', 'Vesper, Night Queen', 7, 79, 'hum', '#4a2a78', '#d9b8ff', 1.4, { champ: 1, hair: '#cdbfe8' }),
  M('tiger', 'Sun Tiger', 8, 82, 'quad', '#e8942a', '#fff0c0', 1.15),
  M('stitan', 'Solar Titan', 8, 86, 'golem', '#e0c070', '#fff3b0', 1.45),
  M('aurelia', 'Aurelia, Dawnbringer', 8, 89, 'hum', '#f0e2c0', '#f6b93b', 1.45, { champ: 1, hair: '#f2cf6a', wings: 1 }),
  // more creatures of the wild
  M('shardling', 'Shardling', 0, 4, 'shardling', '#b8a8dc', '#f4efe6', .7),
  M('seedling', 'Seedling', 1, 11, 'seedling', '#6fae4a', '#ffd98a', .5),
  M('lasher', 'Vine Lasher', 1, 14, 'plant', '#4d8f45', '#d8537a', .9),
  M('drone', 'Bolt Drone', 2, 24, 'drone', '#7c8696', '#ffcf6a', .8),
  M('shark', 'Reef Shark', 3, 34, 'whale', '#5f7f94', '#e2ebee', .85),
  M('icebat', 'Icicle Bat', 4, 44, 'bat', '#9ccbe4', '#eaf8ff', .9),
  M('swisp', 'Spark Wisp', 5, 54, 'wisp', '#f5e04a', '#fffbd0', .9),
  M('imp', 'Ember Imp', 6, 64, 'imp', '#b0432a', '#ffb04a', .72),
  M('cbat', 'Crypt Bat', 7, 74, 'bat', '#4a3a66', '#c79bff', 1),
  M('eagle', 'Sunwing Eagle', 8, 84, 'bird', '#c08a3a', '#fff0c0', 1.15),
  // bosses: only by hand. pat = attack patterns, see BOSS_MOVES
  M('riftwalker', 'The Riftwalker', 0, 14, 'hum', '#4a3f6c', '#b9a4dc', 1.5, { manual: 1, hair: '#2a2438', pat: ['slam'] }),
  M('bramble', 'Bramblemaw', 1, 21, 'plant', '#7a5a34', '#4f9a3e', 2.3, { manual: 1, pat: ['slam', 'rain'] }),
  M('seedking', 'Seedling King', 1, 15, 'seedling', '#4f9a3e', '#ffd23a', 1.9, { manual: 1, king: 1, pat: ['slam'] }),
  M('icol', 'Iron Colossus', 2, 31, 'golem', '#6d7686', '#d99b4a', 2.3, { manual: 1, pat: ['nova', 'slam'] }),
  M('kraken', 'Abyssal Kraken', 3, 41, 'kraken', '#3a4f8c', '#8ff0ff', 1.9, { manual: 1, pat: ['rain', 'slam'] }),
  M('wyrm', 'Glacier Wyrm', 4, 51, 'serpent', '#7fb4d0', '#eaf8ff', 1.8, { manual: 1, pat: ['line', 'slam'] }),
  M('roc', 'Tempest Roc', 5, 61, 'bird', '#8b7a3a', '#f5e04a', 2.6, { manual: 1, pat: ['rain', 'nova'] }),
  M('drake', 'Firestorm Drake', 6, 71, 'dragon', '#a83a24', '#ffb04a', 1.6, { manual: 1, pat: ['line', 'rain'] }),
  M('wraith', 'The Wraith Lord', 7, 81, 'hum', '#2f2744', '#b48aff', 2, { manual: 1, hair: '#1a1420', pat: ['nova', 'rain'] }),
  M('phoenix', 'The Phoenix', 8, 91, 'bird', '#e8662a', '#ffd76a', 2.4, { manual: 1, pat: ['line', 'rain', 'nova'] }),
  M('morrigan', 'Morrigan, Raven Witch', 7, 93, 'hum', '#1c1628', '#9a7fd0', 1.45, { manual: 1, hair: '#0f0c16', pat: ['rain', 'line', 'slam'] }),
  M('dragon', 'Prism Dragon', 0, 99, 'dragon', '#8f7fd8', '#8ff0e8', 1.9, { manual: 1, boss: 1, pat: ['line', 'nova', 'rain', 'slam'] }),
  // new creatures go at the end: the sheet of creature pictures follows this order. camp = lives in camps instead of all over the land, since = first day on the notice boards
  M('goblin', 'Goblin', 0, 3, 'biped', '#86a83a', '#d8c49a', .95, { camp: [2, 5], since: 1248955 }),
  // the bigger world. site = lives in one fixed spot (see world.js and DUNGEONS in places.js), skin = wears the skin of another creature in its own colours, drop = always leaves this behind
  M('cow', 'Meadow Cow', 0, 3, 'quad', '#efe6d6', '#5a3a28', 1.15, { site: 1, drop: ['meat0', 1] }),
  M('hen', 'Speckled Hen', 0, 1, 'bird', '#c98a4a', '#f4efe6', .42, { site: 1, skin: 'rooster', drop: ['meat1', 1] }),
  M('crow', 'Field Crow', 0, 5, 'bird', '#3a3844', '#8a8498', .55, { site: 1, skin: 'hawk' }),
  M('dummy', 'Straw Dummy', 0, 1, 'dummy', '#d8b46a', '#a8432a', 1, { site: 1, still: 1 }),
  M('spider', 'Whisper Spider', 0, 7, 'crab', '#4a4458', '#c8b4ff', .8, { site: 1, weak: 'sword' }),
  M('cavebat', 'Echo Bat', 0, 8, 'bat', '#6a5a4a', '#e0c8a0', .75, { site: 1, skin: 'cbat' }),
  M('pebble', 'Stone Guardian', 0, 9, 'golem', '#8f897c', '#8fe8e0', .8, { site: 1, skin: 'mgolem' }),
  M('echo', 'Old Echo', 0, 13, 'bat', '#57506e', '#d8c8ff', 2.3, { site: 1, manual: 1, skin: 'cbat', pat: ['rain', 'slam'] }),
  M('skel', 'Restless Bones', 1, 15, 'hum', '#6f7a45', '#d8d2c0', 1, { site: 1, wear: { bone: 1, held: ['sword', 0] } }),
  M('rootling', 'Grave Root', 1, 18, 'plant', '#6b5a3a', '#7f9a72', .9, { site: 1, skin: 'lasher' }),
  M('gravewarden', 'The Thorn Warden', 1, 23, 'hum', '#3f4a2a', '#8fbf5a', 1.6, { site: 1, manual: 1, wear: { bone: 1, held: ['sword', 1], shield: ['#6b5a3a', '#3f8f4d'], cape: '#2f4a2a', antlers: '#a8824a' }, pat: ['slam', 'line'] }),
  M('miner', 'Lost Miner', 2, 23, 'hum', '#7a6a4a', '#ffcf6a', 1, { site: 1, hair: '#5a4a3a', wear: { skin: '#9aa89a', eye: '#ffe27a', beard: 1, hat: '#c9a04a', held: ['pick', 1] } }),
  M('drill', 'Rogue Drill', 2, 26, 'golem', '#8a6238', '#ffcf6a', .85, { site: 1, skin: 'rivet' }),
  M('foreman', 'The Night Foreman', 2, 33, 'golem', '#4a4e58', '#ffb04a', 1.9, { site: 1, manual: 1, skin: 'titan', pat: ['nova', 'line'] }),
  M('smuggler', 'Cove Smuggler', 3, 30, 'hum', '#7a3a34', '#e8d9b0', 1, { site: 1, hair: '#2e2620', wear: { beard: .6, hood: '#2f4a5a', held: ['sword', 1], sash: '#c4532f' } }),
  M('cavecrab', 'Blue Pincher', 3, 33, 'crab', '#2d6aa0', '#a8d8e8', .85, { site: 1, skin: 'crab' }),
  M('mara', 'Captain Mara Knives', 3, 39, 'hum', '#8c2b3c', '#e8c15a', 1.4, { site: 1, manual: 1, hair: '#1f1a22', wear: { fem: 1, long: 1, hat: '#2a2024', held: ['sword', 2], cape: '#3a1a24', sash: '#e8c15a' }, pat: ['line', 'slam'] }),
  M('shardkin', 'Crystal Kin', 4, 38, 'shardling', '#8fd3f4', '#ffffff', .95, { site: 1, skin: 'shardling' }),
  M('frostbat', 'Glimmer Bat', 4, 41, 'bat', '#a8e0ea', '#e8b4ff', .9, { site: 1, skin: 'icebat' }),
  M('coldheart', 'Coldheart', 4, 48, 'golem', '#7fc0e8', '#f0d8ff', 2.1, { site: 1, manual: 1, skin: 'fgiant', pat: ['nova', 'rain'] }),
  M('frostling', 'Frost Spirit', 4, 45, 'wisp', '#8fd8ff', '#ffffff', .95, { site: 1, skin: 'swisp' }),
  M('imphoar', 'Rime Imp', 4, 47, 'imp', '#6fa8c8', '#e6f6ff', .75, { site: 1, skin: 'imp' }),
  M('stormling', 'Storm Spirit', 5, 51, 'wisp', '#9a8ae0', '#fff27a', 1, { site: 1, skin: 'swisp' }),
  M('sparkeye', 'Lightning Owl', 5, 54, 'bird', '#5a5a8a', '#fff27a', 1, { site: 1, skin: 'owl' }),
  M('scorpion', 'Glass Scorpion', 5, 55, 'crab', '#c08a4a', '#8fe8e0', 1, { site: 1 }),
  M('duneling', 'Dune Jackal', 5, 57, 'quad', '#c8a060', '#f0e0b8', .95, { site: 1, skin: 'rhound' }),
  M('vulture', 'Dust Vulture', 5, 56, 'bird', '#6b4a3a', '#e8c8a8', 1.05, { site: 1, skin: 'eagle' }),
  M('sting', 'Queen Sting', 5, 63, 'crab', '#8a3a2a', '#ffb04a', 2.2, { site: 1, manual: 1, skin: 'scorpion', pat: ['slam', 'line'] }),
  M('bandit', 'Red Sash Bandit', 5, 59, 'hum', '#c8a878', '#b8402a', 1, { site: 1, hair: '#2a1d18', wear: { hood: '#d8c8a0', sash: '#c0301f', held: ['sword', 3], skin: '#a8714a' } }),
  M('glassguard', 'Glass Guard', 6, 62, 'hum', '#c89a4a', '#8fe8e0', 1.1, { site: 1, wear: { plate: ['#8fd8d8', '#3f8a90'], helm: ['#a8f0ea', '#3f8a90'], held: ['sword', 6], skin: '#6fb8b8', skirt: '#c89a4a' } }),
  M('scarab', 'Gilded Scarab', 6, 60, 'crab', '#c8962a', '#2d8a8a', .6, { site: 1, skin: 'crab' }),
  M('librarian', 'The Last Librarian', 6, 67, 'hum', '#5a4a7a', '#e8cf90', 1.45, { site: 1, manual: 1, hair: '#e8e0d0', wear: { skirt: '#4a3a68', trim: '#e8cf90', beard: 1.6, staff: '#8fe8e0', skin: '#c8b8a0' }, pat: ['rain', 'line'] }),
  M('mummy', 'Wrapped Servant', 6, 66, 'hum', '#d8ccaa', '#a89468', 1.05, { site: 1, wear: { skin: '#d8ccaa', pants: '#c8ba94', boot: '#b8a880', bald: 1, eye: '#8fe8e0', hood: '#d0c29c', sash: '#a89468' } }),
  M('glassking', 'The Glass King', 6, 76, 'hum', '#2f8a90', '#ffe27a', 1.85, { site: 1, manual: 1, wear: { plate: ['#a8f0ea', '#e8c15a'], crown: '#ffd23a', gem: '#8ff0ff', cape: '#1f5a68', held: ['sword', 8], skin: '#8fd8d8', eye: '#ffffff', skirt: '#e8c15a' }, pat: ['nova', 'line', 'rain'] }),
  M('glassback', 'Glassback Salamander', 6, 64, 'quad', '#4a3a44', '#ff9a4a', 1, { site: 1, skin: 'sala' }),
  M('emberwisp', 'Cinder Wisp', 6, 66, 'wisp', '#ff7a2a', '#ffe27a', .95, { site: 1, skin: 'swisp' }),
  M('glassmaw', 'Glassmaw', 6, 73, 'quad', '#2e2a34', '#ff6a2a', 2.5, { site: 1, manual: 1, skin: 'sala', pat: ['line', 'nova'] }),
  M('drowned', 'Drowned Monk', 7, 75, 'hum', '#3a4a4e', '#8fc8b8', 1.05, { site: 1, wear: { hood: '#2f3d42', skirt: '#33444a', skin: '#8fb0a4', eye: '#a8ffd8', staff: '#8fc8b8' } }),
  M('lanternskull', 'Lantern Wraith', 7, 78, 'wisp', '#8f6ad8', '#d8ffb0', .95, { site: 1, skin: 'swisp' }),
  M('abbot', 'The Nameless Abbot', 7, 85, 'hum', '#1f2a30', '#a8ffd8', 1.7, { site: 1, manual: 1, wear: { bone: 1, hood: '#1a2228', cape: '#16202a', crown: '#8fc8b8', gem: '#a8ffd8', held: ['sword', 7] }, pat: ['rain', 'nova', 'slam'] }),
  M('gilded', 'Gilded Guardian', 8, 85, 'golem', '#c89a3a', '#fff3b0', 1.1, { site: 1, skin: 'titan' }),
  M('sunmote', 'Sun Mote', 8, 88, 'wisp', '#ffc85a', '#ffffff', .95, { site: 1, skin: 'swisp' }),
  M('grudge', 'Grudgewood', 1, 18, 'tree', '#7d5a35', '#63803a', 1, { site: 1, drop: ['log1', 2] }),
];
// Boss attacks: marked ground that hurts when the time is up. count, radius, seconds of warning.
// how far apart a fighter with a sword and this creature stand: a dragon needs room for its neck
const ROOM = { dragon: 1.7, serpent: 1.35, kraken: 1.7, whale: 1.5 }, roomFor = m => 1.5 + m.scale * (ROOM[m.look] || (m.look === 'quad' && m.scale > 1.4 ? .9 : m.manual ? .75 : .35)), strikeFrom = m => Math.max(3 + m.scale * .3, roomFor(m) + .9);
// Ways to fight. A bow uses arrows and a staff uses runes, at most of its own tier; every spell belongs to one domain.
const MODES = { sword: { name: 'Sword', slot: 'weapon', reach: 0 }, bow: { name: 'Bow', slot: 'bow', skill: 'archery', ammo: 'arrow', reach: 7.5 }, staff: { name: 'Magic', slot: 'staff', skill: 'magic', ammo: 'rune', reach: 7.5 } };
// There are no classes: the weapon in your hand decides how you fight, and you can change it whenever you like.
// Every weapon is the best answer to something (see TRAITS) and none is the best at everything; tests/balans.js has the numbers.
// base = way of fighting (which skill, clothes and ammunition), two = no room for a shield. speed, dmg and acc multiply; pierce, splash,
// slow, twice and leech work like they do for spells (see BOLT); sure = how well it finds quick enemies (0 to 1); range = how far it shoots.
// sp = the special attack, only by your own hand: cd = seconds before it is ready again, one clock for all weapons together.
// stop = it also breaks off the attack a boss is preparing
const ARMS = {
  sword:  { base: 'sword', sure: .5, slow: .06, good: 'Good in any fight', say: 'Balanced, with room for a shield', sp: { name: 'Shield Bash', cd: 14, stop: 1, say: 'A hard blow that stuns for 2 seconds and stops a boss in its attack' } },
  great:  { base: 'sword', sure: .2, two: 1, speed: 1.42, dmg: 1.47, splash: .5, good: 'Best against groups and thick hides', say: 'Slow and heavy, also hits what stands close by', sp: { name: 'Whirlwind', cd: 16, say: 'Spins around and hits everything near you' } },
  dagger: { base: 'sword', sure: 1, two: 1, speed: .67, dmg: .6, twice: .16, good: 'Best against quick enemies', say: 'Very quick, and now and then strikes twice', sp: { name: 'Flurry', cd: 13, say: 'Four stabs before they can blink' } },
  maul:   { base: 'sword', sure: .3, speed: 1.25, dmg: 1.07, pierce: .45, slow: .1, good: 'Best against armoured enemies', say: 'Goes through armour, with room for a shield', sp: { name: 'Skullcrack', cd: 18, stop: 1, say: 'Stuns an enemy for 4 seconds, stops a boss in its attack and draws it to you, away from your friends' } },
  spear:  { base: 'sword', sure: .6, two: 1, speed: 1.08, dmg: 1.08, slow: .3, reach: .8, good: 'Best against fierce enemies', say: 'Holds enemies off, so they hit you less', sp: { name: 'Impale', cd: 15, stop: 1, say: 'A deep thrust that pushes an enemy back and stops a boss in its attack' } },
  bow:    { base: 'bow', sure: .8, good: 'Good from a distance, also against quick enemies', say: 'Quick and easy to handle', sp: { name: 'Twin Arrows', cd: 13, say: 'Two arrows at once' } },
  long:   { base: 'bow', sure: .4, speed: 1.5, dmg: 1.45, acc: 1.12, range: 11.5, good: 'Best from far away, and against thick hides', say: 'Slow and hard, from far away', sp: { name: 'Deadeye', cd: 18, say: 'One arrow that never misses and hits very hard' } },
  cross:  { base: 'bow', sure: .3, speed: 1.3, dmg: 1.12, pierce: .45, good: 'Best from a distance against armour', say: 'Heavy bolts that go through armour', sp: { name: 'Breaker Bolt', cd: 16, say: 'Goes through the enemy and hits who stands behind' } },
  staff:  { base: 'staff', sure: .5, good: 'As good as the spell you pick', say: 'The full power of your spells', sp: { name: 'Arcane Surge', cd: 15, say: 'A spell that bursts and hits all around the enemy' } },
  life:   { base: 'staff', sure: .5, dmg: .82, leech: .1, good: 'Best in long fights', say: 'Softer spells that heal you and your party', sp: { name: 'Renewal', cd: 22, say: 'Gives back 30% of your health, and of everybody in your party close by' } },
};
// What an enemy is like, besides what it fears. def, hp and max multiply; evade = how often it slips away from a clumsy weapon;
// soak = taken off every blow (a share of its level), so one heavy blow does more than three light ones
const TRAITS = {
  armour: { name: 'Armoured', def: 1.7, hp: .8, say: 'Warhammers and crossbows go through its armour.' },
  quick: { name: 'Quick', evade: .22, hp: .9, say: 'Daggers and bows find it more easily.' },
  thick: { name: 'Thick hide', soak: .03, hp: .87, say: 'Heavy blows do more than light ones: a greatsword or a longbow.' },
  fierce: { name: 'Fierce', max: 1.18, hp: .93, say: 'It hits hard. Keep it off with a spear or a shield.' },
}, LIKE = { golem: 'armour', crab: 'armour', bird: 'quick', bat: 'quick', drone: 'quick', wisp: 'quick', imp: 'quick', elder: 'thick', tree: 'thick', plant: 'thick', whale: 'thick', kraken: 'thick', quad: 'fierce', dragon: 'fierce', serpent: 'fierce' },
  traitOf = m => TRAITS[m.trait || (m.lv < 6 || m.still ? '' : LIKE[m.look])] || null;
// What each spell is good at. Early ones are cheap and dependable; the high ones eat runes and hit very hard.
// cost = runes per cast, dmg, acc and speed multiply, pierce = part of the armour it ignores, splash = part that hits others close by,
// slow = how much less often the enemy lands a blow, twice = chance of a double hit, leech = part that heals you
const BOLT = [
  { cost: 1, speed: .85, say: 'Cheap and quick' }, { cost: 1, acc: 1.25, sure: 1, say: 'Hardly ever misses, not even quick enemies' }, { cost: 1, pierce: .45, say: 'Goes through armour' },
  { cost: 2, dmg: 1.05, splash: .4, say: 'Also hits what stands close by' }, { cost: 2, dmg: 1.05, slow: .3, say: 'Slows the enemy, who hits you less often' }, { cost: 2, dmg: .97, speed: 1.06, twice: .22, say: 'One in five strikes twice' },
  { cost: 3, dmg: 1.4, speed: 1.3, say: 'Slow and heavy: one big blow' }, { cost: 3, dmg: 1.2, speed: 1.2, leech: .12, say: 'Heals you with part of the damage' }, { cost: 5, dmg: 1.9, speed: 1.7, say: 'The slowest and by far the hardest blow, burns through runes' },
];
// The spellbook: spells you cast yourself while you play. They never go off on their own.
// lv = Magic level, runes = [tier, amount][], cd = seconds before you can cast it again, dmg = times your magic power, r = radius
const BOOK = [
  { id: 'burst',  name: 'Rift Burst',      lv: 1,  d: 0, runes: [[0, 2]], cd: 6, dmg: 1.6, say: 'A hard knock on one enemy. Cheap, and ready again before you know it.' },
  { id: 'mend',   name: 'Mending Light',   lv: 6,  d: 8, runes: [[0, 6]], cd: 30, say: 'Gives back 30% of your health at once.' },
  { id: 'home',   name: 'Homeward',        lv: 10, d: 0, runes: [[0, 10], [1, 2]], cd: 240, say: 'Takes you back to Riftgate. Not in the middle of a boss fight.' },
  { id: 'snare',  name: 'Root Snare',      lv: 14, d: 1, runes: [[1, 4]], cd: 18, dmg: .8, hold: 5, say: 'Roots hold an enemy for 5 seconds. It cannot walk or hit. Bosses break loose sooner.' },
  { id: 'skin',   name: 'Iron Skin',       lv: 22, d: 2, runes: [[2, 6]], cd: 45, say: 'A shell that takes the next blows for you, up to 35% of your health, for 15 seconds.' },
  { id: 'ring',   name: 'Tidal Ring',      lv: 30, d: 3, runes: [[3, 8]], cd: 16, dmg: 1.5, r: 5, say: 'A wave rolls out around you, hits everything and pushes it back.' },
  { id: 'ripen',  name: 'Green Word',      lv: 35, d: 1, runes: [[1, 12]], cd: 90, say: 'Trees, rocks, herbs and crops around you are back at once.' },
  { id: 'nova',   name: "Winter's Breath", lv: 40, d: 4, runes: [[4, 10]], cd: 24, dmg: 1.4, r: 5, hold: 4, say: 'Freezes the enemy and all around it for 4 seconds.' },
  { id: 'wind',   name: 'Tailwind',        lv: 46, d: 5, runes: [[5, 6]], cd: 60, say: 'You run half as fast again for 25 seconds.' },
  { id: 'chain',  name: 'Chain Lightning', lv: 52, d: 5, runes: [[5, 14]], cd: 18, dmg: 2.4, r: 8, say: 'Leaps from one enemy to the next, up to five of them.' },
  { id: 'gold',   name: 'Golden Touch',    lv: 58, d: 6, runes: [[6, 5]], cd: 3, say: 'Turns one item into coins, for far more than a shop pays.' },
  { id: 'meteor', name: 'Meteor',          lv: 65, d: 6, runes: [[6, 25]], cd: 40, dmg: 5, r: 4.5, say: 'A burning rock out of the sky. It takes a moment to come down. You will know when.' },
  { id: 'drain',  name: 'Soul Drain',      lv: 74, d: 7, runes: [[7, 20]], cd: 32, dmg: 3.4, say: 'Tears the life out of an enemy. Half of it is yours.' },
  { id: 'dawn',   name: 'Dawnfall',        lv: 85, d: 8, runes: [[8, 40], [0, 40]], cd: 90, dmg: 9, r: 7, say: 'The morning itself comes down on everything around your enemy. The dearest spell there is.' },
];
const BOOKS = {}; BOOK.forEach(b => BOOKS[b.id] = b);
const SPELLS = ['Rift Bolt', 'Thorn Volley', 'Iron Splinters', 'Tidal Surge', 'Frost Spike', 'Chain Spark', 'Fireball', 'Shadow Lance', 'Sunbeam'];
// what a creature fears most: things that fly fear arrows, things with a thick hide fear magic, the rest fears a blade
const WEAK = { bird: 'bow', bat: 'bow', drone: 'bow', wisp: 'bow', imp: 'bow', dragon: 'bow', golem: 'staff', crab: 'staff', whale: 'staff', kraken: 'staff', serpent: 'staff', shardling: 'staff', tree: 'staff' }, weakTo = m => m.weak || WEAK[m.look] || 'sword', WEAK_WORD = { sword: 'swords', bow: 'arrows', staff: 'magic' };
const DROP_GEAR = ['sword', 'helm', 'body', 'shield', 'bow', 'staff', 'hat', 'robe', 'cap', 'coat'], DROP_STUFF = ['bar', 'log', 'herb', 'food', 'arrow', 'rune'];   // what creatures can drop, always of their own tier
const BOSS_MOVES = { slam: { n: 1, r: 2.5, t: 1.7 }, rain: { n: 6, r: 1.9, t: 2 }, nova: { n: 1, r: 5.6, t: 2.5 }, line: { n: 7, r: 1.6, t: 1.8 } };
// who has a painted portrait: art/hero-<id>.webp, class hero-<id>
const PAINTED = ['kira', 'maelis', 'bramble', 'zephra', 'vesper', 'odo', 'isolde', 'aurelia', 'ignar', 'nerissa', 'sylva', 'raiju', 'morrigan', 'valka', 'kael', 'lumen'];
const MOB = {}; MOBS.forEach(m => MOB[m.id] = m);
// the people of the Eightfold Vault, the dungeon for a party (delve.js). Their level is set when a party goes in, so they stand in no list
for (const [id, name, look, col, col2, scale, more] of [
  ['vguard', 'Vault Guard', 'hum', '#3f5f94', '#e8c15a', 1.1, { like: 'glassguard', trait: 'armour', wear: { plate: ['#4f74ac', '#e8c15a'], helm: ['#4f74ac', '#e8c15a'], held: ['sword', 3], skin: '#7f8fb0', eye: '#aef0ff', skirt: '#2c4470' } }],
  ['vlight', 'Vault Light', 'wisp', '#7fd8ff', '#ffffff', 1, { like: 'swisp', trait: 'quick', skin: 'swisp' }],
  ['vstone', 'Vault Colossus', 'golem', '#8f9ab4', '#aef0ff', 1.15, { like: 'titan', trait: 'thick', skin: 'titan' }],
  ['vcaptain', 'Captain of the Vault', 'hum', '#2c4470', '#ffd76a', 1.45, { like: 'odo', champ: 1, wear: { plate: ['#2f4f88', '#ffd76a'], crown: '#ffd76a', gem: '#aef0ff', cape: '#7a2438', held: ['sword', 6], skin: '#7f8fb0', eye: '#aef0ff' } }],
  ['vwarden', 'The Eightfold Warden', 'golem', '#5c74a8', '#ffd76a', 2.3, { like: 'icol', manual: 1, skin: 'titan', pat: ['slam', 'line', 'rain', 'nova'] }],
]) MOB[id] = { id, name, t: 0, lv: 10, look, col, col2, scale, party: 1, site: 1, ...more };

// Domain blessings, bought with shards at the Prism Altar. pct = effect per level.
const BLESS = {
  G: ['Faster Woodcutting and Foraging', 3], I: ['Faster Mining and Smithing', 3], T: ['Faster Fishing and Cooking', 3], F: ['Less damage from enemies', 2],
  S: ['Walk and attack faster', 1.5], E: ['More damage to enemies', 3], H: ['Chance of double loot', 2], U: ['More XP in everything', 2],
};
const BLESS_MAX = 20;

const STATIONS = {
  market: { name: 'The Great Market', use: 'Trade at' },
  bank:  { name: 'Bank',            use: 'Open bank' },
  forge: { name: 'Forge',        use: 'Smith at' },
  range: { name: 'Cooking Fire',        use: 'Cook at' },
  lab:   { name: 'Alchemist',       use: 'Brew at' },
  shop:  { name: 'Trader',       use: 'Trade with' },
  heart: { name: 'Prism Altar',      use: 'Offer at' },
  way:   { name: 'Waystone',        use: 'Travel by' },
};

// Shops with their own shopkeeper. sells = the kinds of item on the shelf; the same kinds fetch a better price here than at the Trader.
const SHOPS = {
  weapon: { name: 'Weapon Shop', role: 'Weapon seller', sells: ['sword', 'great', 'dagger', 'maul', 'spear', 'bow', 'long', 'cross', 'staff', 'life', 'arrow'] },
  armour: { name: 'Armour Shop', role: 'Armourer', sells: ['helm', 'body', 'shield', 'cap', 'coat', 'quiver', 'hide'] },
  fish:   { name: 'Fish Shop', role: 'Fishmonger', sells: ['fish', 'food', 'rod'] },
  herbs:  { name: 'Herb Shop', role: 'Herb seller', sells: ['herb', 'pot', 'rune', 'cloth', 'hat', 'robe', 'tome'] },
  metal:  { name: 'Metal Shop', role: 'Metal trader', sells: ['ore', 'bar'] },
  tools:  { name: 'Tool Shop', role: 'Tool seller', sells: ['pick', 'axe', 'rod'] },
  pantry: { name: 'Pantry', role: 'Innkeeper', sells: ['crop', 'dish'] },
  timber: { name: 'Timber Yard', role: 'Timber seller', sells: ['log', 'bow', 'arrow'] },
};

const parseItem = id => { const m = /^([a-z]+)(\d{1,2})$/.exec(id); return m && ladder(m[1])[+m[2]] ? [m[1], +m[2]] : null; };
function itemName(id) {
  const [k, t] = parseItem(id), T = TIERS[t], M = METALS[metalOf(k, t)]; if (k === 'ore') return ORES[t].name; if (k === 'fine') return 'Fine ' + DISHES[t].name; if (k === 'cloth') return t ? T.name + ' Cloth' : 'Plain Cloth'; if (k === 'hide') return t ? T.name + ' Hide' : 'Soft Hide'; if (GEAR[k] && GEAR[k].set) return (GEAR[k].set === 'staff' ? WEAVE : LEATHER)[t] + ' ' + GEAR[k].label; if (k === 'meat' || k === 'crop' || k === 'dish' || k === 'seed' || k === 'food' && t > 8) return ladder(k)[t].name;
  return ({ plank: T && T.wood + ' Plank', bar: M.name + ' Bar', log: T && T.wood + ' Log', fish: T && T.fish, food: T && 'Cooked ' + T.fish, herb: T && T.herb, pot: T && T.name + ' Potion', arrow: M.name + ' Arrow', rune: T && T.name + ' Rune', bow: T && T.wood + ' Bow', staff: T && T.wood + ' Staff', rod: T && T.wood + ' Rod', long: T && T.wood + ' Longbow', cross: T && T.wood + ' Crossbow', life: T && T.wood + ' Life Staff' })[k] || M.name + ' ' + GEAR[k].label;
}
const foodHeal = t => FOODS[t].heal || 4 + t * 5;
function itemValue(id) {
  const [k, t] = parseItem(id), b = Math.pow(power(k, t) + 1, 1.7); if (k === 'meat') return 4; if (k === 'crop') return Math.round(3 + CROPS[t].lv * .5); if (k === 'seed') return Math.round(6 + SEEDS[t].lv * 1.4); if (k === 'dish' || k === 'fine') return Math.round(DISHES[t].inp.reduce((s, [i, n]) => s + itemValue(i) * n, 0) * (k === 'fine' ? 2.2 : 1.4)); if (id === 'bar' + PRISM) return RECIPES[id].inp.reduce((s, [i, n]) => s + itemValue(i) * n, 0);
  if (GEAR[k]) return Math.round(GEAR[k].inp(t).reduce((s, [i, n]) => s + itemValue(i) * n, 0) * 1.3);
  return Math.round(({ plank: 3.4, ore: 3, log: 3, fish: 3, herb: 4, cloth: 9, hide: 9, bar: 8, food: 5, pot: 16, arrow: .7, rune: .7 })[k] * b);
}
// what a creature or a shop of tier t gives of kind k: ordinary metal up to mithril, and from tier 4 the shard gear of its own land
const dropId = (k, t) => k + (k === 'bar' ? Math.min(3, t) : isMetal(k) && t > 3 ? METALS.findIndex(m => m.d === TIERS[t].d) : t);
if (typeof module !== 'undefined') module.exports = { CROPS, DISHES, BOLT, BOOK, OUTFIT, RING, TIERS, TIER_OF, REQ, SKILLS, METALS, PRISM, HUES, cleanHue, setPrism, ORES, METAL_AT, isMetal, ladder, reqOf, GATHER, GATHER_XP, GEAR, SLOTS, RECIPES, MOBS, MOB, BLESS, BLESS_MAX, BOSS_MOVES, MODES, ARMS, TRAITS, traitOf, SPELLS, weakTo, roomFor, strikeFrom, STATIONS, SHOPS, parseItem, itemName, foodHeal, itemValue };
// what a player can look like; a look is a list of choices in this order. New kinds go at the end, old saves count on it.
const LOOKS = {
  cape: ['#7b4fbf', '#c0392b', '#2d7dd2', '#3b8f5a', '#d99a1f', '#39405c', '#d8d2c4', '#c65a93', 'None', '#1f2436', '#6f1d2a', '#1f5c4a', '#8a6a42', '#e8c65a', '#5fa8c4', '#a9572a'], hair: ['#8c4a26', '#2a1d18', '#d9b45a', '#b8431f', '#8d8d92', '#5a3a24', '#ece6da', '#3f7fa8', '#4f8a4a', '#8a4fae', '#0f0d12', '#a86a3a', '#f0dc9a', '#c98a9a', '#5f6470', '#2f4f8a'],
  skin: ['#d9a27c', '#f0c8a4', '#a8714a', '#6f4630', '#c48a5e', '#4c2f22', '#f6dcc4', '#3a2219', '#8a5a3c', '#e6b48a', '#b98a63'], build: ['Type A', 'Type B'], beard: ['None', 'Full beard', 'Moustache', 'Goatee', 'Stubble', 'Long beard', 'Braided', 'Sideburns'], cut: ['Short', 'Ponytail', 'Long', 'Shaved', 'Cropped', 'Swept back', 'Bun', 'Braids', 'Mohawk', 'Curls', 'Bob', 'Wild', 'Topknot', 'Side part', 'Balding'],
  top: ['#50619a', '#a13d35', '#3f7a4c', '#7a5a34', '#5d4a86', '#c08a2c', '#2f8a8a', '#d8d0bd', '#3a3c48', '#6f1d2a', '#c65a93', '#5fa8c4', '#8fa05a', '#b5622c', '#8d8d92', '#1f2436'], legs: ['#4b4038', '#2f3550', '#5a3a2a', '#3f4a36', '#6d6a66', '#8a7350', '#25232a', '#6f1d2a', '#2f5c5a', '#5d4a86', '#c9b48a', '#a13d35', '#50619a', '#d8d0bd', '#8a5a2a'], boots: ['#54392a', '#2a2422', '#8a5d34', '#5d5f6a', '#a8824a', '#6f1d2a', '#2f3550', '#3f4a36', '#d8d0bd'],
  eyes: ['#2a1c16', '#2f6fae', '#3f8a4a', '#8a5a20', '#7a4fae', '#6d7684', '#2f8a8a', '#b8431f'], hat: ['None', 'Hat', 'Hood', 'Headband', 'Bandana', 'Straw hat', 'Circlet'],
  face: ['Square', 'Narrow', 'Broad'], shirt: ['Tunic', 'Buttoned', 'Vest', 'Jacket', 'Sweater', 'Two-toned', 'Regal', 'Wrapped', 'Striped', 'Laced'], sleeve: ['Short', 'Long', 'Bare', 'Puffed', 'Rolled up', 'Wide', 'Layered'], hands: ['Bracers', 'Bare', 'Gloves', 'Wraps'],
  trouser: ['Trousers', 'Baggy', 'Shorts', 'Skirt', 'Long skirt', 'Patched', 'Striped'], feet: ['Boots', 'Shoes', 'Sandals', 'Fur boots', 'Barefoot'], second: ['#d8cfb8', '#2a2c38', '#c9b48a', '#8d8d92', '#6b4a2e', '#a13d35', '#50619a', '#3f7a4c', '#5d4a86', '#c08a2c', '#2f8a8a', '#c65a93', '#f4efe6', '#1f2436'],
  hatc: ['Own', '#a13d35', '#50619a', '#3f7a4c', '#5d4a86', '#c08a2c', '#2f8a8a', '#d8d0bd', '#3a3c48', '#6b4a2e', '#c65a93', '#1f2436'],
};
// the character screen: per part of the body the shapes (with small pictures) and the colours that go with them
const LOOK_WORD = { cape: 'Cape', hair: 'Hair', skin: 'Skin', build: 'Body', beard: 'Beard', cut: 'Hairstyle', top: 'Main colour', legs: 'Colour', boots: 'Colour', eyes: 'Eyes', hat: 'Headwear', face: 'Face', shirt: 'Style', sleeve: 'Sleeves', hands: 'Hands', trouser: 'Style', feet: 'Style', second: 'Second colour', hatc: 'Colour' };
const LOOK_PAGE = { body: ['Body', 'build', 'skin'], face: ['Face', 'face', 'eyes'], hair: ['Hair', 'cut', 'hair'], beard: ['Beard', 'beard', 'hair'], head: ['Headwear', 'hat', 'hatc'], top: ['Top', 'shirt', 'top', 'second'], arms: ['Arms', 'sleeve', 'hands', 'top'], legs: ['Legs', 'trouser', 'legs', 'second'], feet: ['Feet', 'feet', 'boots'], cape: ['Cape', 'cape'] };
const LOOK_KEYS = Object.keys(LOOKS), cleanLook = l => LOOK_KEYS.map((k, i) => Array.isArray(l) && Number.isInteger(l[i]) && LOOKS[k][l[i]] !== undefined ? l[i] : k === 'beard' && !Array.isArray(l) ? 1 : k === 'cut' ? (Array.isArray(l) && l[3] === 1 ? 2 : 1) : 0);
const randomLook = () => { const r = n => Math.floor(Math.random() * n), odd = p => Math.random() < p, l = LOOK_KEYS.map(k => k === 'hat' ? odd(.65) ? 0 : r(LOOKS.hat.length) : k === 'hatc' ? odd(.6) ? 0 : r(LOOKS.hatc.length) : k === 'hair' ? r(7) : k === 'cape' ? odd(.5) ? 8 : r(LOOKS.cape.length) : k === 'eyes' ? r(5) : r(LOOKS[k].length)), at = k => LOOK_KEYS.indexOf(k); if (l[at('build')] === 1) { if (odd(.85)) l[at('beard')] = 0; if ([3, 14].includes(l[at('cut')])) l[at('cut')] = r(3); } if (l[at('build')] === 0 && odd(.7) && [3, 4].includes(l[at('trouser')])) l[at('trouser')] = 0; return l; };
const randomName = () => { const p = l => l[Math.floor(Math.random() * l.length)]; return p(['Bran', 'El', 'Tor', 'Mira', 'Ash', 'Fen', 'Kor', 'Syl', 'Wren', 'Dar', 'Isa', 'Rook', 'Nim', 'Vel']) + p(['wyn', 'dric', 'na', 'mir', 'low', 'ric', 'a', 'ven', 'ley', 'mond', 'is', 'or']); };
// names are shown to other players: letters, digits, space, dash and apostrophe only
const cleanName = n => typeof n === 'string' ? n.normalize('NFC').replace(/[^\p{L}\p{N} '-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 16) : '';
const cleanChat = t => typeof t === 'string' ? t.replace(/[\p{C}\s]+/gu, ' ').trim().slice(0, 120) : '';
