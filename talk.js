// Conversations and quest texts. Decides what somebody has to say; ui.js draws it.
const Talk = (() => {
  const steps = (S, id) => questDef(id).steps[S.q[id][0]];
  // quest business this person has with the player right now, most important first
  function business(S, npc) {
    const L = []; for (const id in S.q) { const d = questDef(id); if (d.board) continue; if (Core.questReady(S, id)) { if (d.npc === npc) L.push(['end', id]); continue; } const st = steps(S, id); if (st.key !== npc) continue; if (/^(talk|ask|use|puz)$/.test(st.do)) L.push(['talk', id]); else if (st.do === 'bring') L.push([Core.have(S, st.item) >= st.amount ? 'bring' : 'lack', id]); }
    const rank = { end: 0, talk: 1, bring: 2, lack: 3 }; L.sort((a, b) => rank[a[0]] - rank[b[0]]); for (const d of QUEST_LIST) if (d.npc === npc && Core.questOpen(S, d)) L.push(['offer', d.id]); return L;
  }
  function mark(S, npc) { const b = business(S, npc); return b.some(q => /end|talk|bring/.test(q[0])) ? '?' : b.some(q => q[0] === 'offer') || typeof Tutor !== 'undefined' && Tutor.offers(S, npc) || UI.More && UI.More.mark(S, npc) ? '!' : ''; }
  const verbs = { ore: 'Mine', log: 'Chop', fish: 'Catch', herb: 'Pick', bar: 'Smelt', food: 'Cook', pot: 'Brew', arrow: 'Fletch', rune: 'Bind' };
  const count = (n, name) => n > 1 ? `${n}x ${name}` : name;
  function stepText(st) {
    if (st.text) return st.text; if (/^(ask|use|puz)$/.test(st.do)) return `Talk to ${NPC[st.key].name} in ${CITY[NPC[st.key].at]}`;
    if (st.do === 'kill') return `${st.boss ? 'Defeat' : 'Fight'} ${count(st.n, MOB[st.key].name)}`; if (st.do === 'shoot' || st.do === 'cast') return `Defeat ${count(st.n, MOB[st.key].name)} with ${st.do === 'shoot' ? 'a bow' : 'magic'}`; if (st.do === 'get') return `${verbs[parseItem(st.key)[0]] || 'Forge'} ${count(st.n, itemName(st.key).replace('Cooked ', ''))}`; if (st.do === 'find') return `Find ${count(st.n, st.what)} ${CITY[st.d] && st.d.length > 1 ? `near ${CITY[st.d]}` : 'in ' + TIERS[TIER_OF[st.d]].place.replace(/^The/, 'the')}`; if (st.do === 'open') return st.text;
    if (st.do === 'talk') return `Talk to ${NPC[st.key].name} in ${CITY[NPC[st.key].at]}`; if (st.do === 'bring') return `Bring ${count(st.amount, itemName(st.item))} to ${NPC[st.key].name}`; return st.text;
  }
  function now(S, id) { const d = questDef(id); if (Core.questReady(S, id)) return { text: d.board ? `Collect your pay at the notice board in ${CITY[id.split(':')[2]]}` : `Return to ${NPC[d.npc].name} in ${CITY[NPC[d.npc].at]}`, ready: 1, cur: 1, goal: 1 }; const st = steps(S, id); const t = typeof Clue !== 'undefined' ? Clue.left(id) : 0; return { text: stepText(st) + (t ? ` (${t}s)` : ''), cur: S.q[id][1], goal: st.n, st }; }
  // where to go for a quest: {x, z}
  // {x, z} is what an arrow points at: for something under the ground that is the way in or out. gx and gz are the thing itself
  function target(S, id, P) {
    const t = aim(S, id, P); if (!t) return t; const a = World.zoneAt(P.x, P.z), b = World.zoneAt(t.x, t.z); if (a === b) return { ...t, gx: t.x, gz: t.z };
    const p = World.hop(a, b), [x, z] = p ? [p.x, p.z] : World.above(t.x, t.z); return { x, z, gx: t.x, gz: t.z };
  }
  function aim(S, id, P) {
    const here = World.zoneAt(P.x, P.z), me = World.above(P.x, P.z), near = l => l.reduce((b, e) => { const x = e.px ?? e.x, z = e.pz ?? e.z, k = World.zoneAt(x, z), o = World.above(x, z), q = k === here ? Math.hypot(x - P.x, z - P.z) : 60 + Math.hypot(o[0] - me[0], o[1] - me[1]); return !b || q < b.q ? { x, z, q, e } : b; }, null), E = World.ents, who = n => near(E.filter(e => e.type === 'npc' && e.n.id === n)); const d = questDef(id); if (Core.questReady(S, id)) return d.board ? near(E.filter(e => e.type === 'board' && e.d === id.split(':')[2])) : who(d.npc);
    const st = steps(S, id); if (st.do === 'rush' || st.do === 'lead' && S.q[id][2]) return { x: st.end[0], z: st.end[1] }; if (st.spots) return near(E.filter(e => e.q === id && e.k === S.q[id][0] && !(st.do === 'look' && S.q[id][2] >> e.no & 1))); if (/^(talk|bring|ask|use|puz)$/.test(st.do)) return who(st.key); if (/kill|shoot|cast/.test(st.do)) { const l = E.filter(e => e.type === 'mob' && e.m.id === st.key), up = l.filter(e => e.dead <= 0); return near(up.length ? up : l); } if (st.do === 'go') return World.places[st.key]; if (st.do === 'open') { const k = st.key.replace('gate:', ''), inside = World.zones[World.zoneAt(P.x, P.z)], g = k !== st.key; return near(E.filter(e => e.id === k && (g ? e.type === 'lever' && !(Play.isPulled && Play.isPulled(e)) : e.type === 'chest' && !(S.box[k + e.no] > Date.now())))) || World.places['site:' + k]; }
    if (st.do === 'find') return near(E.filter(e => e.type === 'cache' && e.d === st.d && !(S.q[id][2] >> e.no & 1))); const [k, t] = parseItem(st.key), g = Object.keys(GATHER).find(g => (GATHER[g].item || g) === k); return near(g ? E.filter(e => e.type === 'node' && e.kind === g && e.t === t && e.down <= 0) : E.filter(e => e.st === RECIPES[st.key].at));
  }
  const reward = d => { const r = d.reward, l = [r.coins.toLocaleString('en-GB') + ' coins']; for (const k in r.xp || {}) l.push(r.xp[k].toLocaleString('en-GB') + ' ' + SKILLS[k][0] + ' XP'); if (r.shards) l.push(r.shards[1] + ' ' + TIERS[TIER_OF[r.shards[0]]].name + ' Shards'); if (r.items) l.push(r.items[1] + 'x ' + itemName(r.items[0])); return l.join(', ') + (typeof Treasure === 'undefined' ? '' : Treasure.reward(d)) + Wild.PETS.filter(p => p.from === 'q:' + d.id).map(p => `, a pet: ${p.name}`).join(''); };
  function greet(n, door, bed) { if (bed) return ['(You cough. One eye opens.) ' + (n.sched === 'night' ? 'It is far too bright for a visit.' : 'Do you know what time it is? Well, you are here now.')]; if (door) return ['(You knock. After a while the door opens.) ' + (n.sched === 'night' ? 'It is far too bright for a visit.' : 'Do you know what time it is? Well, you are here now.')]; const h = hourOf(Date.now()), g = GREET.filter(g => g[0] <= h).pop() || GREET[3]; return [g[1 + Math.floor(Math.random() * 3)]]; }
  return { business, mark, stepText, now, target, reward, greet };
})();
