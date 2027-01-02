// The people of your own village: who comes to live there, what they do, what they eat and what lies in the storehouse. Rules only.
// crew.js shows them. Everything counts in hours of the real clock, so it is the same whether the game is open or not.
const Folk = (() => {
  // the same eight for everybody, in the order in which they arrive
  const PEOPLE = [
    ['alder', 'Alder Finch', 'Settler', { hair: '#6b4a2e', beard: .7, tunic: '#4f6b38', belt: '#3c2a1e' }, 'A tent, a fire and good ground. I have started with less.', 'Tell me what you need and I will see to it.'],
    ['tansy', 'Tansy Rook', 'Settler', { fem: 1, hair: '#a8623a', tail: 1, tunic: '#a8623a', skirt: '#50619a', sash: '#efe3c8' }, 'You can hear the wind in the hills here. In Riftgate you only hear carts.', 'I sleep better with a wall behind my bed.'],
    ['osric', 'Osric Penn', 'Settler', { hair: '#c9c4bc', beard: 1.4, tunic: '#5d677a', hat: '#4a4e58' }, 'My knees are old, but my hands still know the work.', 'A village needs a well and a bench. The rest is luxury.'],
    ['maud', 'Maud Ferris', 'Settler', { fem: 1, hair: '#2e2620', long: 1, tunic: '#3f7a5a', skirt: '#6b4a2e' }, 'I came for one night. That was a while ago.', 'Whoever cooks here cooks well. Do not tell the inn at Riftgate.'],
    ['bram', 'Bram Tolley', 'Settler', { hair: '#d8a04a', tunic: '#b8863a', bald: 1, beard: .4 }, 'I carried stone for the wall of Solenne. This is nicer.', 'Is there more to do? I like it when there is more to do.'],
    ['linnet', 'Linnet Shaw', 'Settler', { fem: 1, hair: '#e0b050', tail: 1, tunic: '#6d5fa0', skirt: '#4c4566', trim: '#f4efe6' }, 'I know the name of every bird in this valley. There are eleven.', 'In the evening everybody sits by the fire. That is the best hour.'],
    ['corby', 'Corby Dunn', 'Settler', { hair: '#3a2c22', tunic: '#7a4a34', sash: '#c9a45a' }, 'They said: go and see that village behind the gate. So I went and saw.', 'You build, I carry. That is fair.'],
    ['yara', 'Yara Holt', 'Settler', { fem: 1, hair: '#8c4a26', long: 1, tunic: '#c8702a', skirt: '#4c3a36', hat: '#4c3a36' }, 'My whole street in Cinderhold talks about this place.', 'A town already! I remember when it was a tent. Well, I was told about it.'],
  ].map(([id, name, role, look, ...say], i) => ({ id: 'vale:' + id, name, role, look, say, d: 'N', at: 'village', sched: 'villager', i }));
  // most people per stage, beds per kind of house, things one person brings in per hour, hours until the storehouse is full, most meals kept (in hours for one person)
  const MAX = [0, 1, 3, 5, 8], BEDS = { cabin: 1, house: 2, manor: 2, inn: 2, great: 3 }, RATE = 20, FULL = 12, LARDER = 192, HOUR = 36e5;
  const KINDS = { tree: 'Chop wood', ore: 'Mine ore', fish: 'Catch fish', herb: 'Pick herbs', crop: 'Gather food' }, SIZE = { tree: 9, ore: ORES.length, fish: 9, herb: 9, crop: CROPS.length }, idOf = (k, t) => (GATHER[k].item || k) + t;
  const fresh = () => ({ j: PEOPLE.map(() => null), n: 0, t: 0, w: 0, e: 0, g: {} });
  const num = (v, a, b, d) => Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d, isJob = q => Array.isArray(q) && Object.prototype.hasOwnProperty.call(KINDS, q[0]) && Number.isInteger(q[1]) && q[1] >= 0 && q[1] < SIZE[q[0]];
  // { j: [[work, tier] or null], n: how many have moved in, t: counted until, w: hours in the storehouse, e: hours of food for one person, g: { item: how many } }
  function clean(o) {
    const f = fresh(); if (!o || typeof o !== 'object') return f; if (Array.isArray(o.j)) f.j = PEOPLE.map((_, i) => isJob(o.j[i]) ? [o.j[i][0], o.j[i][1]] : null); f.n = Math.round(num(o.n, 0, PEOPLE.length, 0)); f.t = num(o.t, 0, 1e14, 0); f.w = num(o.w, 0, FULL, 0); f.e = num(o.e, 0, LARDER, 0);
    if (o.g && typeof o.g === 'object') for (const k in KINDS) for (let t = 0; t < SIZE[k]; t++) { const id = idOf(k, t), v = Object.prototype.hasOwnProperty.call(o.g, id) ? num(o.g[id], 0, PEOPLE.length * RATE * FULL, 0) : 0; if (v > 0) f.g[id] = v; } return f;
  }
  const beds = V => V.b.reduce((n, b) => n + (BEDS[b[0]] || 0), 0), living = V => Math.min(MAX[V.s], beds(V));
  const can = (S, k, t) => isJob([k, t]) && Core.lv(S, GATHER[k].skill) >= reqOf(k, t), busy = V => V.f.j.slice(0, living(V)).filter(Boolean).length;
  // catch up with the clock. Nobody works without food or when the storehouse is full, and then nobody eats either
  function advance(S, now = Date.now()) {
    const V = S.vil, f = V.f, had = f.n, L = living(V); if (!f.t || f.t > now) f.t = now; let h = Math.min((now - f.t) / HOUR, FULL - f.w); f.t = now; const team = f.j.slice(0, L).filter(Boolean);
    if (h > 0 && team.length) { h = Math.min(h, f.e / team.length); if (h > 0) { for (const [k, t] of team) { const id = idOf(k, t); f.g[id] = (f.g[id] || 0) + RATE * h; } f.w = Math.min(FULL, f.w + h); f.e = Math.max(0, f.e - h * team.length); if (f.e < 1e-6) f.e = 0; } }
    // somebody new brings food for the first half day, only the first time
    if (L > had) { f.e = Math.min(LARDER, f.e + (L - had) * 6); f.n = L; for (let i = had; i < L; i++) f.j[i] = f.j[i] || ['tree', 0]; return PEOPLE.slice(had, L); } return [];
  }
  // a friend helped for a while: an hour of everybody's work on top, for free. In a village without workers, some planks
  function help(S) { const V = S.vil, f = V.f, team = f.j.slice(0, living(V)).filter(Boolean); if (!team.length) { Core.toBank(S, 'plank0', 10); return [['plank0', 10]]; } const l = {}; for (const [k, t] of team) { const id = idOf(k, t); l[id] = (l[id] || 0) + RATE; } for (const id in l) Core.toBank(S, id, l[id]); return Object.entries(l); }
  // friends: { k: your own code, o: 1 when they may visit, l: [[code, name]], h: { friend: when you helped there }, g: { friend: when they helped here } }
  function social(o) {
    const code = c => typeof c === 'string' && /^[a-z2-9]{24}$/.test(c), v = { k: '', o: 1, l: [], h: {}, g: {} }; if (!o || typeof o !== 'object') return v; if (code(o.k)) v.k = o.k; if (o.o === 0) v.o = 0;
    for (const f of Array.isArray(o.l) ? o.l.slice(0, 20) : []) if (Array.isArray(f) && code(f[0]) && f[0] !== v.k && !v.l.some(q => q[0] === f[0])) v.l.push([f[0], cleanName(f[1]) || 'Friend']); for (const k of ['h', 'g']) for (const id in o[k] && typeof o[k] === 'object' ? o[k] : {}) if (/^[0-9a-f]{10}$/.test(id) && Number.isFinite(o[k][id]) && Object.keys(v[k]).length < 60) v[k][id] = o[k][id]; return v;
  }
  const goods = V => Object.entries(V.f.g).map(([id, n]) => [id, Math.floor(n + 1e-6)]).filter(q => q[1] > 0);
  function collect(S) { const f = S.vil.f, l = goods(S.vil); for (const [id, n] of l) { Core.toBank(S, id, n); f.g[id] -= n; if (f.g[id] < 1e-6) delete f.g[id]; } if (l.length) f.w = 0; return l; }
  function job(S, i, k, t) { if (!(i >= 0 && i < living(S.vil))) return 'Nobody lives there'; if (k && !can(S, k, +t)) return 'You cannot do that yourself yet'; S.vil.f.j[i] = k ? [k, +t] : null; return null; }
  // cooked fish and dishes: the better the food, the longer one person can work on it
  const isMeal = id => /^(food|dish|fine)\d+$/.test(id), lasts = id => { const [k, t] = parseItem(id); return Math.max(.5, (k === 'food' ? foodHeal(t) : DISHES[t].heal * (k === 'fine' ? 1.25 : 1)) / 8); };
  const meals = S => Object.keys(S.bank).filter(id => isMeal(id) && S.bank[id] > 0).sort((a, b) => lasts(a) - lasts(b));
  function feed(S, id, n) { const f = S.vil.f; if (!isMeal(id)) return 0; n = Math.min(n, S.bank[id] || 0, Math.ceil((LARDER - f.e) / lasts(id) - 1e-6)); if (n <= 0) return 0; if ((S.bank[id] -= n) <= 0) delete S.bank[id]; f.e = Math.min(LARDER, f.e + n * lasts(id)); return n; }
  // why nothing happens, or null
  const stuck = V => { const n = busy(V), f = V.f; return !living(V) ? null : f.w >= FULL ? 'full' : !n ? 'idle' : f.e <= 0 ? 'hungry' : null; };
  // the day of a villager: [from hour, place]
  const DAY = { tree: [[6, 'wood'], [12, 'fire'], [13, 'wood'], [18, 'fire'], [22, 'home']], herb: [[6, 'field'], [12, 'fire'], [13, 'field'], [18, 'fire'], [22, 'home']], ore: [[6, 'out'], [12, 'fire'], [13.5, 'bench'], [18, 'fire'], [22, 'home']], fish: [[5, 'out'], [11, 'cook'], [14, 'stroll'], [18, 'fire'], [22, 'home']], none: [[7, 'stroll'], [12, 'fire'], [14, 'stroll'], [18, 'fire'], [22, 'home']] };
  const placeOf = (V, i, h) => { const q = V.f.j[i], l = DAY[!q || stuck(V) ? 'none' : q[0] === 'crop' ? 'herb' : q[0]]; let b = l[l.length - 1]; for (const s of l) if (s[0] <= h) b = s; return b[1]; };
  return { PEOPLE, MAX, BEDS, RATE, FULL, LARDER, KINDS, SIZE, idOf, fresh, clean, beds, living, can, busy, advance, goods, collect, help, social, guest: null, job, isMeal, lasts, meals, feed, stuck, placeOf };
})();
if (typeof module !== 'undefined') module.exports = { Folk };
