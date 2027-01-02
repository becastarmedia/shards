// The screens for hunting, the collection book, pets and farming. ui.js hands over its helpers and mixes these into its own lists.
const WildUI = ({ ico, item, mobIcon, row, btn, bar, fmt, say, toast, speak, menuOf, openWin, close, start, dirty }) => {
  const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), mins = m => m < 60 ? Math.max(1, Math.ceil(m)) + ' min' : Math.floor(m / 60) + ' h' + (Math.ceil(m % 60) ? ' ' + Math.ceil(m % 60) + ' min' : ''), where = n => CITY[NPC[n].at];
  let page = 'boss', shelf = 'beasts';
  // ---- hunting ----
  function hunt(S) {
    const H = S.hunt, T = H.t, m = T && MOB[T.id], daily = H.day !== Wild.today();
    return `<p class="note">A hunt master names a creature, you go after it. Every one you beat trains Hunting, also when you work automatically. A finished assignment pays points.</p>
      <p class="purse"><span>${ico('hunting')}<b>${fmt(H.pts)}</b>&nbsp;points</span><span>${H.run} in a row</span></p>
      ${T ? `<div class="row on">${mobIcon(m)}<div><b>${m.name}</b><small>${T.n - T.left} of ${T.n} · level ${m.lv} · ${TIERS[m.t].place} · fears ${WEAK_WORD[weakTo(m)]}</small>${bar(1 - T.left / T.n)}</div>${S.task && S.task.id === m.id ? btn('stop', 'Stop') : btn('fight:' + m.id, 'Hunt', true, 'gold')}</div><p class="btns">${btn('huntskip', `Drop it (${Wild.SKIP} points)`, H.pts >= Wild.SKIP, 'dim')}</p>` : '<p class="note"><b>You have no assignment.</b></p>'}
      <p class="note">${daily ? `The first assignment you finish today is worth ${Wild.DAILY} extra points.` : 'Today\'s extra points are yours already. They come back tomorrow.'} Every fifth one in a row pays three times as much, every tenth five times.</p>
      <h3>Hunt masters</h3>${Wild.MASTERS.map((M, i) => { const n = NPC[M.npc], ok = Wild.open(S, i), horn = Wild.has(S, 'horn'); return `<div class="row ${ok ? '' : 'off'}">${ico('hunting')}<div><b>${n.name}</b><small>${where(M.npc)} · ${M.pts} points each${ok ? '' : ` · needs combat ${M.combat} and Hunting ${M.lv}`}</small></div>${ok && horn && !T ? btn('huntnew:' + i, 'Blow the horn', true, 'gold') : btn('npcgo:' + M.npc, 'Walk')}</div>`; }).join('')}
      <h3>Rewards</h3>${Wild.UPS.map(u => row(ico({ eye: 'attack', horn: 'quest', knife: 'strength', bait: 'bag' }[u.id]), u.name, u.say, 'huntbuy:' + u.id, Wild.has(S, u.id) ? 'Yours' : u.cost + ' pts', !Wild.has(S, u.id) && H.pts >= u.cost, Wild.has(S, u.id))).join('')}${row(ico('bag'), 'Supplies for the road', '15 food, 80 arrows and 80 runes of your own level', 'huntsup', Wild.SUPPLY + ' pts', H.pts >= Wild.SUPPLY)}`;
  }
  const masterOf = id => Wild.MASTERS.findIndex(M => M.npc === id);
  const WORDS = { mouse: 'Do not laugh. They have eaten a whole winter.', goblin: 'They will tell you that they were here first. They were not.' };
  function task(S, i, fresh) { const T = S.hunt.t, m = MOB[T.id]; const at = TIERS[m.t].place.replace(/^The/, 'the'), w = WEAK_WORD[weakTo(m)]; return [m.champ ? `${m.name}. ${T.n} times, because once is luck. Look in ${at}, and bring ${w}.` : `${m.name}, ${T.n} of them. ${WORDS[m.id] || `You find them in ${at}. They fear ${w}.`}`, ...(fresh ? ['Come back when it is done, and I have the next one. Your list is under Quests, at Hunting.'] : [])]; }
  // what a hunt master or the farmer adds to a conversation
  function menu(S, id) {
    const i = masterOf(id), L = [];
    if (i >= 0) L.push([S.hunt.t ? 'What was I hunting?' : 'Do you have work for a hunter?', () => {
      if (S.hunt.t) return speak([`${MOB[S.hunt.t.id].name}. ${S.hunt.t.left} to go. They will not come to you.`], menuOf); if (!Wild.open(S, i)) return speak([`Not yet. Combat level ${Wild.MASTERS[i].combat} and Hunting ${Wild.MASTERS[i].lv}, then we talk. Rurik in Riftgate starts smaller.`], menuOf);
      const first = !S.hunt.done; Wild.assign(S, i); Sound.play('card'); dirty(); speak([...(first ? ['People bring me their problems. Problems with teeth. I send somebody. Today that is you.'] : []), ...task(S, i, first)], menuOf); Play.save(false);
    }, 'gold'], ['What do you give for it?', () => { openWin('hunting'); }]);
    if (id === 'walt') { if (!S.cnt.planted && !Core.have(S, 'seed0')) L.push(['Can I grow something here?', () => speak(['Those six beds are mine, but I have two hands and a bad back. Use them.', 'Here, wheat. Put it in the ground, give it water, and go and do something else. It grows without you. That is the beauty of it.'], () => { Core.toBank(S, 'seed0', 4); say('Walt gives you 4 Wheat Seeds.', 'good'); Sound.play('card'); dirty(); menuOf(); }), 'gold']); L.push(['Do you sell seeds?', () => openWin('seeds')]); }
    return L;
  }
  const mark = (S, id) => id === 'rurik' && !S.hunt.done && !S.hunt.t && !S.tut || id === 'walt' && !S.cnt.planted && !Core.have(S, 'seed0') && !S.tut && S.les.strength === 1;
  const teachers = S => [...(!S.hunt.done && !S.hunt.t ? [{ skill: 'hunting', npc: 'rurik', where: 'in Riftgate, a little off the square' }] : []), ...(!S.cnt.planted ? [{ skill: 'farming', npc: 'walt', where: 'at Marrow Farm' }] : [])];

  // ---- the collection book and the pets, beside the Bestiary ----
  const shelves = S => { const [a, b] = Wild.tally(S); return `<p class="chips">${[['beasts', 'Creatures'], ['book', 'Collection'], ['pets', 'Pets']].map(([k, n]) => `<button class="${shelf === k ? 'on' : ''}" data-act="shelf:${k}">${n}</button>`).join('')}</p>`; };
  const petPic = (id, no, f = 0) => `<i class="petpic ${no ? 'no' : ''}" data-pet="${id}:${f}"></i>`;
  const forms = (p, l) => `<span class="forms">${[1, 2].map(f => { const on = Wild.stage(l) >= f; return `<span>${petPic(p.id, !on, f)}<small>${on ? Chibi.NAMES[p.id][f - 1] : 'level ' + [0, 8, Wild.TOP][f]}</small></span>`; }).join('')}</span>`;
  const pic = i => i.mob ? mobIcon(MOB[i.mob]) : i.skill ? ico(i.skill) : i.item ? item(i.item) : '';
  function book(S) {
    const [a, b] = Wild.tally(S), B = Wild.BOOK.find(q => q.id === page), n = Wild.got(S, B);
    return `<h2>Collection <em>${a}/${b}</em></h2>${shelves(S)}<p class="note">Everything rare that you have found yourself. What you make or buy does not count. Every full page gives 1% more XP in everything${Wild.full(S) ? `, now ${Wild.full(S)}%` : ''}.</p>
      <p class="chips pages">${Wild.BOOK.filter(q => q.short).map(q => `<button class="${q === B ? 'on' : ''}" data-act="page:${q.id}">${q.short}</button>`).join('')}<button class="${B.short ? '' : 'on'}" data-act="page:g0">Gear</button></p>${B.short ? '' : `<p class="chips pages">${TIERS.map((T, t) => `<button class="${B.id === 'g' + t ? 'on' : ''}" data-act="page:g${t}" title="${T.place}" aria-label="${T.place}">${ico('shard', t)}</button>`).join('')}</p>`}<h3>${B.name} <em>${n}/${B.items.length}</em></h3>${bar(n / B.items.length)}
      <div class="keeps">${B.items.map(i => { const on = Wild.own(S, i.id); return `<div class="keep ${on ? 'on' : ''}">${i.pet ? petPic(i.pet, !on) : pic(i)}<b>${on || i.item ? i.name : '???'}</b><small>${i.from}${on && S.log[i.id] > 1 ? ` · ${S.log[i.id]}x` : ''}</small></div>`; }).join('')}</div>`;
  }
  function pets(S) {
    const n = Object.keys(S.pets).length; return `<h2>Pets <em>${n}/${Wild.PETS.length}</em></h2>${shelves(S)}<p class="note">Very rarely something small decides to come with you. Bosses have them, and so does every craft, and a few come along after a quest. The one beside you grows while you play yourself, and it helps you more with every level. From level 8 it turns into a stronger form when you fight, and at level ${Wild.TOP} into its last one.</p>${S.pet ? `<p class="btns">${btn('pet:', 'Send it home')}</p>` : ''}
      ${Wild.PETS.slice().sort((a, b) => !!S.pets[b.id] - !!S.pets[a.id]).map(p => { const on = S.pets[p.id], l = Wild.lvOf(S, p.id), top = l >= Wild.TOP; return `<div class="row ${on ? S.pet === p.id ? 'on' : '' : 'off'}">${petPic(p.id, !on)}<div><b>${on ? p.name : '???'}${on ? ` <em class="plv">level ${l}</em>` : ''}</b><small>${on ? p.say : `Comes from: ${Wild.fromOf(p)}`}</small>${on ? `<small class="yes">${Wild.help(p, l)}</small>${bar(top ? 1 : ((S.grow[p.id] || 0) - Wild.needs(l)) / (Wild.needs(l + 1) - Wild.needs(l)))}${forms(p, l)}` : ''}</div>${on ? S.pet === p.id ? '' : btn('pet:' + p.id, 'Take along') : ''}</div>`; }).join('')}`;
  }
  const beasts = (S, own) => shelf === 'book' ? book(S) : shelf === 'pets' ? pets(S) : own.replace('</h2>', '</h2>' + shelves(S));

  // ---- farming ----
  const farmLine = (S, at) => { const now = Date.now(), l = (S.farm[at] || []).filter(Boolean), r = l.filter(b => Wild.ripe(b)).length, next = l.filter(b => !Wild.ripe(b)).map(b => Wild.ripeAt(b)).sort((a, b) => a - b)[0]; return !l.length ? 'Nothing is growing.' : [r ? `${r} ready to harvest` : '', next ? `next one in ${mins((next - now) / 6e4)}` : ''].filter(Boolean).join(', ') + '.'; };
  function farm(S, at) {
    const near = Play.atBeds(at), n = Wild.beds(S), can = SEEDS.some((q, p) => Core.have(S, 'seed' + p) && q.lv <= Core.lv(S, 'farming'));
    return ['Farm beds', `<p class="note">${near ? 'Everything keeps growing while you are away, also when the game is closed. Water makes for a bigger harvest.' : 'You can look from here. To work in the beds you have to walk to Marrow Farm.'}</p>${near ? '' : `<p class="btns">${btn('farmgo:' + at, 'Walk to the farm', true, 'gold')}</p>`}
      ${Wild.BEDS.map((lv, i) => { if (i >= n) return `<div class="row off">${ico('lock')}<div><b>Bed ${i + 1}</b><small>Farming level ${lv}</small></div></div>`; const b = Wild.bed(S, at, i); if (!b) return `<div class="row">${ico('farming')}<div><b>Empty bed</b><small>${can ? 'Ready for a seed' : 'You have no seeds. Walt sells them, and you find some while foraging.'}</small></div>${near ? btn(`sow:${at}:${i}`, 'Plant', can) : ''}</div>`; const q = SEEDS[b.p], ok = Wild.ripe(b), k = Wild.grown(b);
        return `<div class="row ${ok ? 'on' : ''}">${item(q.gives)}<div><b>${itemName(q.gives)}</b><small>${ok ? 'Ready to harvest' : mins((Wild.ripeAt(b) - Date.now()) / 6e4) + ' to go' + (b.w ? ' · watered' : '')}</small>${ok ? '' : bar(k, '#6fbf5a')}</div>${!near ? '' : ok ? btn(`reap:${at}:${i}`, 'Harvest', true, 'gold') : b.w ? '' : btn(`wet:${at}:${i}`, 'Water')}</div>`; }).join('')}
      ${near ? `<p class="btns">${btn('seeds', 'Buy seeds')}</p>` : ''}`];
  }
  const sow = (S, at, i) => ['Plant a seed', `${SEEDS.map((q, p) => [q, p]).filter(([, p]) => Core.have(S, 'seed' + p)).map(([q, p]) => row(item('seed' + p), q.name, Core.lv(S, 'farming') < q.lv ? `Farming level ${q.lv} needed` : `${mins(q.min)} to grow · ${Core.have(S, 'seed' + p)} owned`, `put:${at}:${i}:${p}`, 'Plant', Core.lv(S, 'farming') >= q.lv)).join('') || '<p class="note">You have no seeds.</p>'}<p class="btns">${btn('farm:' + at, 'Back')}</p>`];
  const seeds = S => ["Walt's seeds", `<p class="note">New kinds appear when your Farming goes up. They go to your bank.</p><p class="purse"><span>${ico('coin')}${fmt(S.coins)} coins</span></p>${Wild.stock(S).slice().reverse().map(p => { const q = SEEDS[p], c = Wild.seedCost(p); return `<div class="row">${item('seed' + p)}<div><b>${q.name}</b><small>${fmt(c)} coins · level ${q.lv} · ${mins(q.min)} · ${Core.have(S, 'seed' + p)} owned</small></div>${btn('seed:' + p + ':1', '1', S.coins >= c)}${btn('seed:' + p + ':6', '6', S.coins >= c * 6)}</div>`; }).join('')}`];
  const plots = () => World.ents.filter(e => e.type === 'bed');
  const did = (S, ev) => { UIx.event(ev, S); dirty(); Play.beds(true); };
  const ACT = {
    huntskip: () => { if (Wild.skip(Play.S)) say('You drop the assignment. A hunt master has another one.'); }, huntnew: i => { const S = Play.S; if (Wild.has(S, 'horn') && Wild.assign(S, +i)) { Sound.play('level'); toast(MOB[S.hunt.t.id].name, MOB[S.hunt.t.id].col2, `New assignment: ${S.hunt.t.n} of them`); } }, huntbuy: id => { if (Wild.buyUp(Play.S, id)) { Sound.play('coin'); toast(Wild.UPS.find(u => u.id === id).name, '#ffd23a', 'Yours for good'); } }, huntsup: () => { const ev = {}; if (Wild.supply(Play.S, ev)) { Sound.play('coin'); say('Supplies are in your bank: ' + Object.keys(ev.items).map(i => `${ev.items[i]}x ${itemName(i)}`).join(', ') + '.', 'good'); } },
    shelf: k => { shelf = k; document.getElementById('panel').scrollTop = 0; }, page: k => { page = k; }, pet: id => { Play.S.pet = id && Play.S.pets[id] ? id : null; },
    farm: at => openWin('farm', at), seeds: () => openWin('seeds'), farmgo: at => { const e = plots().find(e => e.at === at); if (e) Play.walk(...World.nearestFree(e.x, e.z + 2)); start(); close(); }, sow: (at, i) => openWin('sow', at, i), put: (at, i, p) => { const ev = {}; if (Play.atBeds(at) && Wild.plant(Play.S, at, +i, +p, ev)) { Sound.play('herb'); did(Play.S, ev); } openWin('farm', at); }, wet: (at, i) => { const ev = {}; if (Play.atBeds(at) && Wild.water(Play.S, at, +i, ev)) { Sound.play('fish'); did(Play.S, ev); } }, reap: (at, i) => { const ev = {}, S = Play.S; if (!Play.atBeds(at)) return; const b = Wild.bed(S, at, +i); if (Wild.harvest(S, at, +i, ev)) { Sound.play('herb'); say(`Harvested: ${ev.items[SEEDS[b.p].gives]}x ${itemName(SEEDS[b.p].gives)}.`, 'good'); did(S, ev); } }, seed: (p, n) => { if (Wild.buySeed(Play.S, +p, +n)) Sound.play('coin'); },
  };
  const WIN = { farm, sow, seeds, hunting: S => ['Hunting', hunt(S)] };
  // news from the rules
  function news(ev, S) {
    if (ev.hunt) { const m = MOB[ev.hunt.id]; if (ev.hunt.left) { if (ev.hunt.left % 5 === 0 || ev.hunt.left < 4) say(`Hunting: ${ev.hunt.left} ${m.name} to go.`, 'qn'); } else { toast('Assignment done', '#ffd23a', `${ev.hunt.pts} points${ev.hunt.first ? ', the first one today' : ''}`); say(`Hunt finished, ${ev.hunt.run} in a row. You have ${S.hunt.pts} points.`, 'good'); Sound.play('level'); } }
    for (const n of ev.keep || []) { toast(n, '#ffe27a', 'New for your collection'); say(`You found something rare: ${n}!`, 'cn'); Sound.play('card'); }
    if (ev.pet) { const p = Wild.PET[ev.pet]; toast(p.name, p.col2, 'It wants to come with you'); say(p.name + '. ' + p.say, 'cn'); Sound.play('level'); const q = Play.P; Render.burst(q.x, World.heightAt(q.x, q.z) + 1, q.z, [p.col, p.col2, '#fff4c0'], 40, 4); }
  }
  // lines for the report after you were away
  const away = (S, ev) => `${ev.hunt ? `<div class="row on">${mobIcon(MOB[ev.hunt.id])}<div><b>Hunting</b><small>${ev.hunt.left ? `${ev.hunt.left} to go` : `Assignment done, ${ev.hunt.pts} points`}</small></div></div>` : ''}${ev.pet ? `<div class="row on">${petPic(ev.pet)}<div><b>${Wild.PET[ev.pet].name}</b><small>It wants to come with you</small></div></div>` : ''}${(ev.keep || []).map(n => `<div class="row on">${ico('quest')}<div><b>${n}</b><small>New for your collection</small></div></div>`).join('')}${S.farm.farm && S.farm.farm.some(b => Wild.ripe(b)) ? `<div class="row">${ico('farming')}<div><b>Farm</b><small>${farmLine(S, 'farm')}</small></div></div>` : ''}`;
  const skill = (S, k) => k === 'hunting' ? `<p class="btns">${btn('hunts', 'Your assignments')}</p>` : k === 'farming' ? `<p class="note">${farmLine(S, 'farm')}</p><p class="btns">${btn('farm:farm', 'Look at the beds')}</p>` : '';
  const OPENS = { hunting: [[1, 'Assignments from Rurik in Riftgate'], [25, 'Champions as an assignment'], [30, 'Assignments from Hakon in the north (combat 40)'], [60, 'Now and then one kill counts for two']], farming: [...SEEDS.map(q => [q.lv, q.name]), ...Wild.BEDS.map((l, i) => [l, `Bed ${i + 1}`]).slice(2)].sort((a, b) => a[0] - b[0]) };
  // pictures of the pets, one per frame
  const done = {}; function pictures() { for (const el of document.querySelectorAll('i[data-pet]')) { if (el.firstChild) continue; const id = el.dataset.pet, had = done[id]; done[id] = done[id] || Render.petPic(Wild.PET[id.split(':')[0]], 88, +id.split(':')[1] || 0).toDataURL(); const im = new Image(); im.src = done[id]; im.alt = ''; el.append(im); if (!had) return; } }
  const UIx = { event: null };
  return { UIx, hunt, beasts, menu, mark, teachers, WIN, ACT, news, away, skill, OPENS, pictures, farmLine };
};
