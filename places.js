// The places between the cities: small towns, villages and everything there is to find on the way. Plain data.
// [id, kind, x, z, land, the place its road leads to]. The first letter of an id is its land; names are in CITY (lore.js).
// Along the long roads: something to see and to do every few minutes of walking. [id, sign, x, z, name, levels of what lives there, land]
const WAYS = [
  ['mill', 'mill', 108, 108, "Miller's Rise", 0, 'N'], ['fort', 'fort', -108, 108, 'Fort Hollowmark', [4, 8], 'N'], ['fair', 'fair', 9, -171, 'Crossroads Fair', 0, 'N'], ['stump', 'lumber', -63, -288, 'Stump End', 0, 'N'], ['nine', 'stones', -171, -216, 'The Nine Sisters', [7, 9], 'N'], ['vine', 'vine', 225, 180, 'Redvine Hill', 0, 'N'], ['greywatch', 'fort', -234, 189, 'Grey Watch', [10, 14], 'N'], ['halfway', 'inn', -180, 315, 'The Halfway House', 0, 'N'],
  ['grower', 'greattree', -405, 279, 'The Old Grower', [16, 22], 'G'], ['shroom', 'shroom', -522, 117, 'Mushroom Hollow', [12, 18], 'G'], ['char', 'lumber', -612, -360, "Charcoal Burners' Camp", 0, 'G'], ['moss', 'stones', -468, -720, 'The Moss Giants', [18, 24], 'G'],
  ['bigdig', 'quarry', -270, 756, 'The Big Dig', [22, 27], 'I'], ['railend', 'quarry', -495, 441, 'Rail End', 0, 'I'], ['cooper', 'inn', -423, 828, 'The Copper Kettle', 0, 'I'],
  ['hen', 'wreck', -810, 675, 'Wreck of the Merry Hen', [30, 36], 'T'], ['eel', 'light', -837, -630, 'Eelmouth Light', 0, 'T'], ['pools', 'springs', -630, -18, 'The Pearl Pools', [26, 32], 'T'],
  ['fleet', 'wreck', 198, -864, 'The Frozen Fleet', [42, 48], 'F'], ['mammoth', 'bones', -477, -891, 'Mammoth Graves', [40, 45], 'F'], ['bell', 'abbey', -45, -621, 'Bellmoor Abbey', 0, 'F'], ['steam', 'springs', -207, -855, 'The Warm Springs', 0, 'F'],
  ['blacklight', 'light', 876, -792, 'The Black Lamp', [64, 69], 'E'], ['glass', 'quarry', 748, -640, 'The Obsidian Pits', [62, 67], 'E'], ['banner', 'field', 655, -285, 'Field of Broken Banners', [60, 66], 'E'], ['slag', 'lumber', 504, -783, 'Slagtown Yard', 0, 'E'], ['longbones', 'bones', 590, -128, 'The Long Bones', [60, 64], 'Nw'],
  ['lastinn', 'inn', 828, 288, 'The Last Candle', 0, 'H'], ['hollowmile', 'field', 531, 270, 'The Hollow Mile', [71, 76], 'H'], ['ferry', 'inn', 866, 450, "Ferryman's Rest", 0, 'H'], ['pier', 'light', 868, -144, 'The Drowned Light', [70, 74], 'H'],
  ['steps', 'abbey', 567, 765, 'The Sun Steps', [82, 86], 'U'], ['orchard', 'vine', 198, 558, 'The Golden Orchard', 0, 'U'], ['dawnmill', 'mill', 414, 639, 'Dawnmill', 0, 'U'],
];
const NEW_TOWNS = [
  ['Nr', 'town', 243, 32, 'N', 'N'], ['No', 'town', 18, 423, 'N', 'N'], ['Nb', 'village', 256, -311, 'N', 'N'], ['Nt', 'village', 224, -467, 'N', 'F'],
  ['Im', 'village', -172, 449, 'I', 'I'], ['It', 'village', -78, 668, 'I', 'I'], ['Ir', 'town', -471, 677, 'I', 'I'], ['Ia', 'village', -577, 650, 'I', 'I'],
  ['Gf', 'village', -563, -618, 'G', 'G'], ['Gb', 'village', -364, -577, 'G', 'G'], ['Gr', 'village', -739, -426, 'G', 'G'], ['Gw', 'village', -497, -160, 'G', 'S'],
  ['Tg', 'town', -739, -222, 'T', 'T'], ['Ts', 'village', -687, 449, 'T', 'Tv'], ['Tm', 'village', -803, 64, 'T', 'T'],
  ['Fd', 'village', -341, -785, 'F', 'F'], ['Ff', 'town', -85, -764, 'F', 'F'], ['Fi', 'village', 343, -730, 'F', 'F'], ['Fp', 'village', 334, -462, 'F', 'E'],
  ['Sc', 'village', -384, 21, 'S', 'S'], ['Es', 'town', 428, -483, 'E', 'E'], ['Ek', 'village', 728, -416, 'E', 'E'], ['Ea', 'village', 666, -714, 'E', 'E'],
  ['Ug', 'town', 359, 220, 'U', 'H'], ['Us', 'town', 359, 778, 'U', 'U'], ['Ud', 'village', 18, 595, 'U', 'U'], ['Ua', 'village', 165, 725, 'U', 'U'],
  ['Hr', 'town', 769, -7, 'H', 'H'], ['Hg', 'village', 753, 554, 'H', 'U'],
  ['Nf', 'village', 60, -334, 'N', 'N'], ['Ni', 'village', -50, 247, 'N', 'N'], ['Nw', 'town', 426, -160, 'N', 'E'],
];
// [id, kind, x, z, name, levels, radius of level ground, the place its road leads to]
const SITES = [
  ['lantern', 'wiz', 178, -165, 'Lanternspire', [3, 6], 9, 'N'], ['hunter', 'camp', -60, -444, "Hunter's Rest", [6, 8], 9, 'G'], ['whisper', 'cave', -192, -403, 'Whisper Cave', [7, 10], 7, 'G'],
  ['thorn', 'crypt', -577, -215, 'Thornwood Crypt', [14, 20], 8, 'G'], ['seam', 'cave', -192, 540, 'The Deep Seam', [22, 29], 7, 'I'],
  ['cove', 'cave', -764, 343, "Smugglers' Cove", [28, 35], 7, 'T'], ['grotto', 'cave', -169, -531, 'Crystal Grotto', [36, 43], 7, 'F'], ['hoar', 'wiz', 211, -600, 'Hoarfrost Tower', [44, 50], 9, 'F'], ['storm', 'wiz', -105, -41, 'Stormglass Spire', [50, 56], 9, 'S'],
  ['redsash', 'camp', 362, -55, 'Red Sash Camp', [58, 62], 9, 'Nw'], ['hollow', 'cave', 366, -238, 'Scorpion Hollow', [55, 60], 7, 'Nw'], ['buried', 'ruin', 540, -220, 'The Buried Tower', [60, 65], 8, 'Nw'],
  ['pyramid', 'pyramid', 508, -46, 'Tomb of the Glass King', [65, 70], 15, 'Nw'], ['vents', 'cave', 471, -600, 'Cinder Vents', [62, 68], 7, 'E'],
  ['mere', 'crypt', 645, 407, 'Black Mere Catacombs', [74, 80], 8, 'H'], ['sundial', 'wiz', 540, 563, 'Sundial Tower', [84, 90], 9, 'U'],
  ['castle', 'castle', 108, 259, 'Wyndholt Castle', [1, 12], 20, 'N'],
];
// the places along the long roads join the others. ISLES: no road goes there, only a spit of sand that lies dry
const ISLES = ['mammoth', 'eel', 'hen', 'blacklight', 'pier'], WAY_R = { quarry: 12, fort: 11, fair: 12, abbey: 11, vine: 12, field: 12, inn: 10, bones: 11, greattree: 10, wreck: 10, light: 8 };
{ const C = { N: [0, 0], S: [-327, -82], F: [74, -707], E: [614, -513], U: [364, 491], G: [-476, -483], I: [-353, 558], T: [-699, 164], H: [677, 141] }, all = [...Object.entries(C).map(([id, q]) => [id, ...q]), ...NEW_TOWNS.map(t => [t[0], t[2], t[3]])];
  for (const [id, kind, x, z, name, lv, d] of WAYS) { const to = all.reduce((a, b) => Math.hypot(b[1] - x, b[2] - z) < Math.hypot(a[1] - x, a[2] - z) ? b : a)[0]; SITES.push([id, 'w_' + kind, x, z, name, lv || 0, WAY_R[kind] || 9, to]); } }
// farm, inn and oasis are lived in: the world treats them as small settlements
const SITE_LAND = { lantern: 'N', hunter: 'N', whisper: 'N', thorn: 'G', seam: 'I', cove: 'T', grotto: 'F', hoar: 'F', storm: 'S', redsash: 'N', hollow: 'N', buried: 'N', pyramid: 'N', vents: 'E', mere: 'H', sundial: 'U', castle: 'N', ...Object.fromEntries(WAYS.map(w => [w[0], w[6] === 'Nw' ? 'N' : w[6]])) };
// what a settlement has. shops: kinds from SHOPS; work: where you can make things; turn: angle of the shop in a village
const kit = (shops, work, more) => ({ shops, work, ...more });
const TOWN_KIT = {
  // the villages beside the cities
  Gv: kit(['herbs']), Iv: kit(['metal']), Tv: kit(['tools']), Fv: kit(['timber']), Sv: kit(['tools']), Ev: kit(['metal']), Hv: kit(['herbs']), Uv: kit(['timber']),
  Nr: kit(['weapon', 'armour', 'tools'], ['forge', 'range']), No: kit(['herbs', 'fish', 'timber', 'tools'], ['range', 'lab']), Ir: kit(['fish', 'metal', 'tools'], ['forge', 'range']), Tg: kit(['fish', 'tools', 'timber'], ['range']), Ff: kit(['fish', 'armour', 'herbs'], ['range', 'lab']),
  Es: kit(['metal', 'weapon', 'armour'], ['forge', 'range']), Ug: kit(['timber', 'tools', 'herbs'], ['range', 'lab']), Us: kit(['fish', 'weapon', 'herbs'], ['range', 'lab']), Hr: kit(['weapon', 'herbs', 'armour'], ['lab', 'range']),
  Nb: kit(['tools']), Nt: kit(['herbs'], 0, { turn: 48 }), Im: kit(['timber'], 0, { turn: 74 }), It: kit(['tools']), Ia: kit(['fish'], 0, { turn: 48 }), Gf: kit(['timber']), Gb: kit(['herbs'], 0, { turn: 74 }), Gr: kit(['fish']), Gw: kit(['tools'], 0, { turn: 48 }),
  Ts: kit(['fish'], 0, { turn: 74 }), Tm: kit(['herbs']), Fd: kit(['fish'], 0, { turn: 48 }), Fi: kit(['armour']), Fp: kit(['timber'], 0, { turn: 74 }), Sc: kit(['tools'], 0, { turn: 74 }), Ek: kit(['metal']), Ea: kit(['weapon'], 0, { turn: 48 }), Ud: kit(['timber'], 0, { turn: 74 }), Ua: kit(['herbs']), Hg: kit(['armour'], 0, { turn: 48 }),
  // the settlements on the way
  Nf: kit([], 0, { farm: 1, houses: [[-34, 3, 9.5], [40, 'barn', 11]], st: [['range', -88, 7]] }), Ni: kit([], 0, { houses: [[0, 0], [70, 'stable', 9]], st: [['range', -70, 6.4], ['bank', -120, 7]] }),
  Nw: kit(['metal', 'herbs', 'weapon'], ['lab', 'range'], { style: 'D', pool: 1 }),
};
// spots near Riftgate where teachers wait and beginners practise: x, z, where they look
const SPOTS = { grove: [-35, -60, -40, -63], quarry: [-73, 5, -79, 5], yard: [63, -31, 66, -36], yard2: [68, -31, 66, -36], brook: [74, -1, 77, 6] };
// Caves, crypts and tombs under the ground. look: how it is built; mobs: how many of each; chests; ore and herb: what can be gathered inside;
// lock: what keeps the last room shut (key: hidden in a chest, levers: pull them all, order: touch them in the right order)
const DUNGEONS = {
  whisper: { name: 'Whisper Cave', look: 'cave', d: 'N', rooms: 6, mobs: { spider: 5, cavebat: 5, pebble: 4 }, boss: 'echo', chests: 2, ore: [0, 9, 1], tint: '#7d86a0' },
  thorn: { name: 'Thornwood Crypt', look: 'crypt', d: 'G', rooms: 7, mobs: { skel: 7, rootling: 5 }, boss: 'gravewarden', chests: 3, lock: 'key', tint: '#7f9a72' },
  seam: { name: 'The Deep Seam', look: 'mine', d: 'I', rooms: 7, mobs: { miner: 7, drill: 5 }, boss: 'foreman', chests: 2, ore: [2, 2, 1], lock: 'levers', tint: '#b08a5a' },
  cove: { name: "Smugglers' Cove", look: 'cave', d: 'T', rooms: 6, mobs: { smuggler: 7, cavecrab: 4 }, boss: 'mara', chests: 4, tint: '#6fa0b4' },
  grotto: { name: 'Crystal Grotto', look: 'ice', d: 'F', rooms: 6, mobs: { shardkin: 6, frostbat: 5 }, boss: 'coldheart', chests: 2, ore: [4], tint: '#9fd8f0' },
  hollow: { name: 'Scorpion Hollow', look: 'sand', d: 'N', rooms: 6, mobs: { scorpion: 8, duneling: 4 }, boss: 'sting', chests: 2, ore: [5], tint: '#d8b070' },
  buried: { name: 'The Buried Tower', look: 'tomb', d: 'N', rooms: 6, mobs: { glassguard: 5, scarab: 6 }, boss: 'librarian', chests: 4, lock: 'levers', tint: '#c8a878' },
  vents: { name: 'Cinder Vents', look: 'lava', d: 'E', rooms: 6, mobs: { glassback: 6, emberwisp: 5 }, boss: 'glassmaw', chests: 2, ore: [6], tint: '#e07a4a' },
  pyramid: { name: 'Tomb of the Glass King', look: 'tomb', d: 'N', rooms: 8, mobs: { glassguard: 7, scarab: 5, mummy: 6 }, boss: 'glassking', chests: 3, lock: 'order', traps: 1, tint: '#e8cf90' },
  mere: { name: 'Black Mere Catacombs', look: 'crypt', d: 'H', rooms: 9, mobs: { drowned: 8, lanternskull: 6 }, boss: 'abbot', chests: 4, lock: 'key', tint: '#8f7ab8' },
};
// where the three dragons sleep. isles: [x, z, radius, height] inside the zone, the first is where you come in, the last is the lair;
// ways: [from, to, half width]. solid: [x, z, radius]. at: the way in, out in the world, and r how much ground is made level there
const NESTS = {
  prism: { name: 'The Doorstep', d: 'S', boss: 'dragon', at: [-364, 93], look: [-378, 90], r: 8, lv: [92, 99], tint: '#8f7fd8', s: 46, isles: [[23, 41, 3.6, 0], [12.5, 34.5, 3.1, .9], [24, 28.6, 2.6, 1.7], [23, 13.5, 10.4, 2.4]], ways: [[0, 1, 1.3], [1, 2, 1.3], [2, 3, 1.5]], solid: [...Array(8)].map((_, i) => [23 + Math.sin(i * .7854 + .3927) * 9, 13.5 + Math.cos(i * .7854 + .3927) * 9, .6]) },
  cradle: { name: 'The Ember Cradle', d: 'E', boss: 'drake', at: [806, -577], look: [819, -545], r: 9, lv: [64, 71], tint: '#c8482a', s: 46, isles: [[23, 41, 3.8, 1.5], [33.5, 33, 3, .7], [23, 14.5, 10, .5]], ways: [[0, 1, 1.4], [1, 2, 1.5]], solid: [[23, 6.2, 3.4]] },
  deep: { name: 'The Sleeping Deep', d: 'F', boss: 'wyrm', at: [-160, -618], look: [-133, -586], r: 9, lv: [45, 51], tint: '#7fc4e8', s: 46, isles: [[23, 41, 3.6, 2.6], [23, 17.5, 13.2, 0]], ways: [[0, 1, 2]], solid: [...Array(8)].map((_, i) => [23 + Math.sin(i * .7854 + .3927) * 11.6, 17.5 + Math.cos(i * .7854 + .3927) * 11.6, .7]) },
};
// how high the ground is in there, and whether there is any
function nestAt(D, x, z) {
  let best = null, near = 1e9, y0 = 0; D.isles.forEach(([a, b, r, y]) => { const q = Math.hypot(x - a, z - b) - r; if (q < near) { near = q; y0 = y; } }); if (near <= 0) return [y0, true];
  for (const [i, j, w] of D.ways) { const [a, b, r, y] = D.isles[i], [c, d, s, v] = D.isles[j], u = c - a, m = d - b, l = Math.hypot(u, m), t = Math.max(0, Math.min(1, ((x - a) * u + (z - b) * m) / l / l)), q = Math.hypot(x - a - u * t, z - b - m * t) - w; if (best === null || q < best[0]) best = [q, y + (v - y) * Math.max(0, Math.min(1, (t * l - r) / (l - r - s)))]; }
  return best[0] < near ? [best[1], best[0] <= 0] : [y0, false];
}
if (typeof module !== 'undefined') module.exports = { NEW_TOWNS, SITES, WAYS, ISLES, SITE_LAND, TOWN_KIT, SPOTS, DUNGEONS, NESTS, nestAt };
