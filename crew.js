// The villagers on the screen: where they walk, and the windows for their work, their food and the storehouse. The rules are in folk.js.
const Crew = (() => {
  const V = World.vale, L = V.folk, vil = () => Folk.guest ? Folk.guest.vil : S().vil, H = World.heightAt, near = World.nearestFree, S = () => Play.S, B = (act, txt, ok = true, cls = '') => `<button class="b ${cls}" data-act="${act}" ${ok ? '' : 'disabled'}>${txt}</button>`;
  Object.assign(PLACE_NAME, { fire: 'by the fire', stroll: 'taking a walk', out: 'at work outside the valley' });
  const inside = () => World.zoneAt(Play.P.x, Play.P.z) === V.k; let wait = 0, lay = 0;
  // ---- where somebody stands for a part of the day ----
  function spot(i, pl) {
    const [X, Z] = V.mid, by = (x, z, fx, fz) => { const [a, b] = near(x, z); return { x: a, z: b, fx, fz }; }, thing = f => V.things.filter(q => f(q.t));
    if (pl === 'home') { let n = 0; for (const h of V.houses) { const k = Folk.BEDS[h.id] || 0; if (i >= n + k) { n += k; continue; } const b = i - n, at = h.beds[b]; if (at) { const [x, z] = World.spotIn(h, ...at), t = h.free.reduce((m, t) => Math.hypot(t[0] - x, t[1] - z) < Math.hypot(m[0] - x, m[1] - z) ? t : m); return { x: t[0], z: t[1], fx: x, fz: z, bed: [...World.spotIn(h, at[0], at[1] + .86), h.ry] }; } const q = (h.room.seats || [])[b * 2], t = h.free[b * 3 % h.free.length]; if (q) { const [x, z] = World.spotIn(h, q[0], q[1]), [fx, fz] = World.spotIn(h, q[2], q[3]); return { x: t[0], z: t[1], fx, fz, seat: [x, z] }; } return { x: t[0], z: t[1], fx: h.x, fz: h.z }; } pl = 'fire'; }
    if (pl === 'out') return { x: V.Z.start[0], z: V.Z.start[1], fx: X, fz: Z + 40, gone: 1 };
    if (pl === 'bench' || pl === 'cook') { const e = pl === 'cook' ? V.stations.fire : V.stations.forge.dead ? V.stations.bench : V.stations.forge, a = e.ry + (i % 3 - 1) * .8; return by(e.x + Math.sin(a) * 2.4, e.z + Math.cos(a) * 2.4, e.x, e.z); }
    if (pl === 'wood') { const l = V.woods.filter(e => Math.hypot(e.x, e.z) < V.land / 2 + 6).sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z)), e = l[(i * 5 + 2) % Math.min(l.length, 16)]; if (e) { const d = Math.hypot(e.x, e.z), x = X + e.x, z = Z + e.z; return by(x - e.x / d * 1.4, z - e.z / d * 1.4, x, z); } }
    if (pl === 'field') { const l = thing(t => /^(plots|corn|beds|hives|hay)$/.test(t.id)), q = l[i % (l.length || 1)]; if (q) return by(q.x + Math.sin(q.ry + i) * (q.t.w / 2 + 1), q.z + Math.cos(q.ry + i) * (q.t.l / 2 + 1), q.x, q.z); const a = i * 2.4 + 1, r = V.land / 2 - 2; return by(X + Math.sin(a) * r, Z + Math.cos(a) * r, X + Math.sin(a) * 60, Z + Math.cos(a) * 60); }
    if (pl === 'stroll') { const l = V.things.filter(q => !q.t.flat && !q.t.line && !q.t.st), q = l[(i * 7 + Math.floor(Date.now() / 45000)) % (l.length || 1)]; if (q) return by(q.x + Math.sin(q.ry) * (q.t.l / 2 + 1.1), q.z + Math.cos(q.ry) * (q.t.l / 2 + 1.1), q.x, q.z); }
    const f = V.stations.fire, a = i * .785 + .4; return by(f.x + Math.sin(a) * 2.7, f.z + Math.cos(a) * 2.7, f.x, f.z);
  }
  const ACT = { wood: 'chop', field: 'pluck', bench: 'craft', cook: 'craft' }, KEY = { bench: 'forge', cook: 'range' };
  function settle(e) { const o = e.spot; e.route = null; e.moving = false; e.dead = o.gone ? 1 : 0; e.act = o.bed ? 'sleep' : o.seat ? 'sit' : ACT[e.pl] || null; [e.px, e.pz] = o.bed || o.seat || [o.x, o.z]; e.yaw = o.bed ? o.bed[2] : Math.atan2(o.fx - e.px, o.fz - e.pz); }
  const park = e => { e.px = e.pz = e.x = e.z = 1e6; e.dead = 1; e.pl = null; e.route = null; e.moving = false; };
  // everybody goes on with the day; when the houses change, everybody looks for their place again
  function step(dt) {
    if (!inside()) { if (lay) { L.forEach(park); lay = 0; } return; } wait -= dt; const look = wait <= 0; if (look) wait = 1; const n = Folk.living(vil()), h = bodyHour(Date.now()), first = lay !== V.houses; lay = V.houses;
    L.forEach((e, i) => {
      if (i >= n) { if (e.pl) park(e); return; }
      if (look || first) { const pl = Folk.placeOf(vil(), i, (h - i * .06 + 24) % 24), turn = pl === 'stroll' ? Math.floor(Date.now() / 45000) : 0; if (first || pl !== e.pl || turn !== e.turn) { const was = e.pl; e.pl = pl; e.turn = turn; e.place = KEY[pl] || pl; e.spot = pl === 'out' ? spot(i, pl) : Play.ownSpot(e, spot(i, pl), null, L.filter((q, k) => k < n && q.pl && q.pl !== 'out')); if (!was || first) settle(e); else { e.dead = 0; e.act = null; e.route = World.path(...near(e.px, e.pz), e.spot.x, e.spot.z); } } }
      if (e.route && !e.talk) { let left = dt * 1.7; e.moving = true; while (left > 0 && e.route.length) { const [x, z] = e.route[0], d = Math.hypot(x - e.px, z - e.pz); if (d > .001) e.yaw = Math.atan2(x - e.px, z - e.pz); if (d <= left) { e.px = x; e.pz = z; e.route.shift(); left -= d; } else { e.px += (x - e.px) / d * left; e.pz += (z - e.pz) / d * left; left = 0; } } if (!e.route.length) settle(e); } else if (e.talk) e.moving = false;
      e.x = Math.round(e.px); e.z = Math.round(e.pz);
    });
  }
  // ---- the clock runs on for everybody, wherever you are ----
  let said = '';
  function count() {
    if (!S().made) return; const l = Folk.advance(S()); for (const q of l) UI.log(`${q.name} has come to live in your village.`, 'good'); if (l.length) { UI.toast(l.length > 1 ? `${l.length} new villagers` : 'A new villager', '#ffd23a', l.map(q => q.name.split(' ')[0]).join(', ')); Sound.play('level'); Play.save(true); }
    const w = Folk.stuck(S().vil) || ''; if (w !== said) { said = w; if (inside() && w && !Folk.guest) UI.log({ full: 'The storehouse is full. Your villagers rest until you empty it.', hungry: 'The food is gone. Your villagers rest until you bring more.', idle: 'Your villagers have nothing to do.' }[w]); }
    btn.hidden = !inside() || !!Folk.guest || Village.on || UI.isOpen() || !Folk.living(S().vil); btn.classList.toggle('call', !!w); if (UI.isOpen()) UI.dirty();
  }
  // ---- windows ----
  const time = h => h >= 10 ? `${Math.round(h)} h` : h >= 1 ? `${Math.floor(h)} h${h < 10 && Math.floor(h % 1 * 60) ? ' ' + Math.floor(h % 1 * 60) + ' min' : ''}` : `${Math.max(1, Math.ceil(h * 60))} min`, item = id => UI.item(id), DO = { sleep: 'Asleep', chop: 'Chopping' };
  const doing = i => { const q = S().vil.f.j[i], w = Folk.stuck(S().vil); return !q ? 'Nothing to do' : itemName(Folk.idOf(...q)) + (w === 'full' ? ' · storehouse full' : w === 'hungry' ? ' · needs food' : ''); };
  UI.WIN.crew = s => {
    Folk.advance(s); const v = s.vil, f = v.f, n = Folk.living(v), g = Folk.goods(v), b = Folk.busy(v), full = f.w >= Folk.FULL, M = Folk.meals(s), room = Folk.LARDER - f.e > .5, more = Folk.MAX[v.s] > n ? 'Build another house and somebody new moves in.' : v.s < 4 ? 'More people come when your village grows.' : '';
    return ['Your villagers', `<h3>Storehouse</h3><div class="row"><div><b>${full ? 'Full' : f.w > 0 ? `Full in ${time(Folk.FULL - f.w)}` : 'Empty'}</b><small class="vgoods">${g.map(([id, k]) => `<span class="mat" title="${itemName(id)}">${item(id)}${k}</span>`).join('') || 'What your villagers bring in lies here.'}</small></div>${B('vtake', 'Take all', g.length > 0, 'gold')}</div>
<h3>Food</h3><div class="row"><div><b>${f.e > 0 ? `Enough for ${time(f.e / Math.max(1, b))}` : 'Nothing left'}</b><small>${M.length ? 'Tap to give 10 from your bank. Better food lasts longer.' : 'Cook fish or a dish and bring it here.'}</small></div></div>${M.length ? `<p class="btns vfood">${M.slice(0, 8).map(id => B('vfeed:' + id, `${item(id)}<span>${itemName(id)}<small>${s.bank[id]}</small></span>`, room)).join('')}</p>` : ''}
<h3>People</h3>${Folk.PEOPLE.slice(0, n).map((q, i) => `<div class="row">${f.j[i] ? item(Folk.idOf(...f.j[i])) : ''}<div><b>${q.name}</b><small>${doing(i)}</small></div>${B('vjobs:' + i, 'Work')}</div>`).join('')}${more ? `<p class="note">${more}</p>` : ''}`];
  };
  UI.WIN.vjob = (s, i) => { i = +i; const q = Folk.PEOPLE[i], now = s.vil.f.j[i]; return [q.name, `<p class="note">“${q.say[Math.floor(Date.now() / 6e5) % q.say.length]}”</p>${Object.entries(Folk.KINDS).map(([k, name]) => { const l = Array.from({ length: Folk.SIZE[k] }, (_, t) => t).filter(t => Folk.can(s, k, t)).sort((a, b) => reqOf(k, b) - reqOf(k, a)); return `<h3>${name}</h3><p class="btns vfood">${l.map(t => B(`vjob:${i}:${k}:${t}`, `${item(Folk.idOf(k, t))}<span>${itemName(Folk.idOf(k, t))}</span>`, true, now && now[0] === k && now[1] === t ? 'gold' : '')).join('')}</p>`; }).join('')}<p class="btns">${B('vjob:' + i, 'Take a rest')}${B('vcrew', 'Everybody')}</p>`]; };
  // the farm beds in your own valley use the same rules and windows as the ones at Marrow Farm
  const farm = UI.WIN.farm, skill = UI.WIN.skill; UI.WIN.farm = (s, at) => { const [t, h] = farm(s, at); return [t, at !== 'valley' ? h + (V.beds[0].dead ? '' : `<p class="btns">${B('farm:valley', 'Beds in your village')}</p>`) : h.replace('walk to Marrow Farm', 'walk to your village').replace('Walk to the farm', 'Walk to your village') + `<p class="btns">${B('farm:farm', 'Beds at Marrow Farm')}</p>`]; };
  const bed = (e, own) => Folk.guest ? (Folk.guest.farm || [])[e.no] || null : own;
  const changed = () => { Play.save(true); UI.dirty(); };
  Object.assign(UI.ACT, {
    vcrew: () => UI.openWin('crew'), vjobs: i => UI.openWin('vjob', i), vjob: (i, k, t) => { Folk.advance(S()); const no = Folk.job(S(), +i, k, t); if (no) return UI.log(no + '.', 'bad'); Sound.play('click'); changed(); wait = 0; UI.openWin('crew'); },
    vtake: () => { Folk.advance(S()); const l = Folk.collect(S()); if (!l.length) return; Sound.play('coin'); UI.log(`Into your bank: ${l.map(([id, n]) => `${n} ${itemName(id)}`).join(', ')}.`, 'good'); changed(); },
    vfeed: id => { Folk.advance(S()); const n = Folk.feed(S(), id, 10); if (!n) return; Sound.play('eat'); changed(); },
  });
  const css = document.createElement('style'); css.textContent = `
#vfolk{position:fixed;z-index:3;left:calc(50% + 70px);bottom:16px;display:flex;align-items:center;gap:6px;border:2px solid #4d5488}#vfolk[hidden]{display:none!important}#vfolk.call{border-color:var(--gold)}#vfolk.call::after{content:'!';position:absolute;right:-7px;top:-9px;width:20px;height:20px;border-radius:50%;background:var(--gold);color:#1a1c33;font:700 14px/20px sans-serif;text-align:center}#vfolk svg{width:22px;height:22px}
.vgoods .mat{margin-right:8px}.vgoods .ic{width:20px;height:20px}.vfood{flex-wrap:wrap}.vfood .b{display:flex;align-items:center;gap:6px;text-align:left}.vfood .ic{width:24px;height:24px}.vfood small{display:block;opacity:.75}
@media(hover:none),(max-width:760px),(max-height:520px){#vfolk{left:16px;bottom:188px}}@media(max-width:760px){#vfolk{bottom:292px}}`; document.head.append(css);
  const btn = document.createElement('button'); btn.id = 'vfolk'; btn.className = 'b'; btn.hidden = true; btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="9" cy="8" r="3.4"/><path d="M3 20c0-4 2.6-6.4 6-6.4s6 2.4 6 6.4M15.5 5a3.2 3.2 0 0 1 0 6M17.5 14c2.2.7 3.5 2.8 3.5 6"/></svg><span>Villagers</span>'; document.body.append(btn);
  btn.onclick = () => { Play.touch(); UI.openWin('crew'); }; setInterval(count, 1000);
  return { bed, step, count, meet: e => Folk.guest ? UI.log(`${e.n.name}: ${e.n.say[Math.floor(Math.random() * e.n.say.length)]}`, 'folk') : UI.openWin('vjob', e.hand), spot };
})();
