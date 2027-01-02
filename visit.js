// Friends and visiting. Your real village is in your own save; online lies a sealed copy that only somebody with your code can find and read.
// A code goes from hand to hand once, when two players become friends. Nothing that arrives is trusted: Vale.clean keeps only what is known.
const Visit = (() => {
  const V = World.vale, bus = () => window.ShardsBus, X = window.ShardsSync._test, S = () => Play.S, v = () => S().vil.v, on = () => bus() && Net.state === 'on', KEEP = 'shards-idle-friends', DAY = 20 * 36e5, MAX = 20;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]), B = (act, txt, ok = true, cls = '') => `<button class="b ${cls}" data-act="${act}" ${ok ? '' : 'disabled'}>${txt}</button>`, memo = {}, tag = c => memo[c] || (memo[c] = X.hashStr('shards-vale-id:' + c).slice(0, 10)), topic = c => 'shards-v1/vale/' + X.hashStr('shards-vale-topic:' + c), mail = (to, from) => 'shards-v1/valehelp/' + X.hashStr('shards-vale-help:' + to + ':' + from);
  const newCode = () => { const a = 'abcdefghijkmnpqrstuvwxyz23456789', r = crypto.getRandomValues(new Uint8Array(24)); return [...r].map(b => a[b & 31]).join(''); }, me = () => v().k || (v().k = newCode()), inside = () => World.zoneAt(Play.P.x, Play.P.z) === V.k;
  let copies = {}; try { const o = JSON.parse(localStorage.getItem(KEEP)) || {}; for (const c in o) if (o[c] && o[c].vil) copies[c] = { n: cleanName(o[c].n) || 'Friend', t: +o[c].t || 0, vil: Vale.clean({ ...o[c].vil, v: null }), farm: o[c].farm }; } catch (e) { } const keep = () => { const l = new Set(v().l.map(f => f[0])); for (const c in copies) if (!l.has(c)) delete copies[c]; try { localStorage.setItem(KEEP, JSON.stringify(copies)); } catch (e) { } };
  const nameOf = c => (v().l.find(f => f[0] === c) || [])[1] || 'Your friend', stageOf = d => Vale.STAGES[d.vil.s].name;

  // ---- the copy of your own village: sent when something changed, and once each time that you play ----
  let sent = '', due = 0, told = {}; const heardTopics = new Set();
  function send(now) { if (!on() || !S().made || !v().k) return; const s = S(), f = s.vil.f, d = !v().o || !v().l.length ? null : { n: s.name, p: s.vil.b.some(b => b[0] === 'plots') ? (s.farm.valley || []).slice(0, 6) : [], a: v().l.map(q => tag(q[0])), vil: { s: s.vil.s, l: s.vil.l, b: s.vil.b, f: { j: f.j, n: f.n, w: Math.floor(f.w), e: Math.ceil(f.e) } } }, j = JSON.stringify([me(), d]); if (j === sent || !now && Date.now() < due) return; sent = j; due = Date.now() + 15000; bus().publishTopic(topic(me()), d ? X.seal(me(), { ...d, t: Date.now() }) : '', { retain: true, qos: 1 }); }
  const crops = l => (Array.isArray(l) ? l : []).slice(0, 6).map(b => b && Number.isInteger(b.p) && SEEDS[b.p] && Number.isFinite(b.t) ? { p: b.p, t: Math.min(b.t, Date.now()), w: b.w ? 1 : 0 } : null);
  // a copy of a friend's village, or an empty message when it is closed
  function got(c, text) {
    if (!v().l.some(f => f[0] === c)) return; if (!text) { delete copies[c]; } else { if (text.length > 60000) return; const d = X.unseal(c, text); if (!d || !d.vil || typeof d.vil !== 'object') return; const n = cleanName(d.n), vil = Vale.clean({ ...d.vil, v: null }); if (n.length < 2) return; if (Array.isArray(d.a) && !d.a.includes(tag(me()))) delete copies[c]; else { copies[c] = { n, t: Date.now(), vil, farm: crops(d.p) }; const f = v().l.find(f => f[0] === c); f[1] = n; } }
    keep(); if (Folk.guest && Folk.guest.c === c) copies[c] ? show(c) : home('Your friend closed the gate.'); UI.dirty();
  }
  // somebody came to help while you were here or away. The same person counts once a day
  function helped(c, text) { const d = text && X.unseal(me(), text), f = v().l.find(f => f[0] === c); if (!d || !f || !Number.isFinite(d.t)) return; const last = v().g[tag(c)] || 0, t = Math.min(d.t, Date.now()); if (t < last + DAY) return; v().g[tag(c)] = t; const l = Folk.help(S()); UI.log(`${f[1]} helped out in your village: ${l.map(([i, n]) => `${n} ${itemName(i)}`).join(', ')}.`, 'good'); Play.save(true); }
  function listen() { if (!bus() || !S().made) return; for (const [c] of v().l) { const a = topic(c), b = mail(me(), c); if (!heardTopics.has(a)) { heardTopics.add(a); bus().subscribeTopic(a, t => got(c, t)); } if (!heardTopics.has(b)) { heardTopics.add(b); bus().subscribeTopic(b, t => helped(c, t)); } } }

  // ---- becoming friends: ask, say yes, and both send their code ----
  const asked = {}, asks = {}, yes = {}; const post = (to, k, more) => bus().publish('vale', { to, k, n: S().name, ...more });
  const friendOf = id => { const e = Render.players.find(e => e.id === id); return e && e.p.f && v().l.find(f => tag(f[0]) === e.p.f); };
  function add(c, n) { if (!/^[a-z2-9]{24}$/.test(c || '') || c === me()) return false; const f = v().l.find(f => f[0] === c); if (f) f[1] = n; else { if (v().l.length >= MAX) { UI.log('Your list of friends is full.', 'bad'); return false; } v().l.push([c, n]); } listen(); sent = ''; send(1); Play.save(true); UI.toast('New friend', '#7fdc9a', n); UI.log(`${n} is your friend now. You can visit through the gate at Riftgate.`, 'good'); Sound.play('level'); UI.dirty(); return true; }
  if (bus()) bus().subscribe('vale', (from, m) => {
    if (!m || m.to !== bus().me || from === bus().me || !S().made) return; const n = cleanName(m.n); if (n.length < 2) return;
    if (m.k === 'ask') { if (v().no || asks[from] || Object.keys(asks).length > 5) return; asks[from] = n; UI.log(`${n} wants to be your friend. Answer under Players.`, 'good'); UI.toast(n, '#5fe0ff', 'wants to be your friend'); Sound.play('talk'); if (!UI.isOpen() && !S().task) UI.openWin('vask', from); UI.dirty(); }
    else if (m.k === 'yes' && asked[from]) { delete asked[from]; if (add(m.c, n)) post(from, 'card', { c: me() }); }
    else if (m.k === 'card' && yes[from]) { delete yes[from]; add(m.c, n); }
  });

  // ---- through the gate ----
  let going = null;
  function swap(vil) { if (S().task) Play.stop(); Play.P.path = []; Play.P.via = null; Village.leave(); Valley.draw(vil); }
  function show(c) { const d = copies[c]; Folk.guest = { c, n: d.n, vil: d.vil, farm: crops(d.farm) }; Valley.draw(d.vil); const P = Play.P; if (inside() && World.isBlocked(Math.round(P.x), Math.round(P.z))) [P.x, P.z] = World.nearestFree(P.x, P.z); draw(); }
  function visit(c) { const d = copies[c]; if (!d) return UI.log('The gate stays closed. This village is not open to you.', 'bad'); if (S().task) Play.stop(); Village.leave(); Folk.guest = { c, n: d.n, vil: d.vil, farm: crops(d.farm) }; Valley.draw(d.vil); Play.jump(...V.Z.start); UI.toast(`The ${stageOf(d).toLowerCase()} of ${d.n}`, '#8fae5c', 'You are a guest here'); draw(); }
  function home(why) { if (!Folk.guest) return; if (S().task && inside()) Play.stop(); const was = inside(); Folk.guest = null; Valley.draw(S().vil); if (was) Play.jump(...V.Z.start); if (why) UI.log(why); draw(); }
  // walked to the gate outside: with friends you choose where it leads. Returns true when the window takes over
  function gate(e) { if (e.zone) return false; if (going) { const c = going; going = null; visit(c); return true; } if (!v().l.length) return false; UI.openWin('friends'); return true; }
  function go(c) { UI.close(); if (!copies[c]) return visit(c); if (inside()) return visit(c); const [x, z] = V.Z.gate, d = Math.hypot(Play.P.x - x, Play.P.z - z); if (d < 6) return visit(c); going = c; Play.walk(...V.Z.door); UI.log(`On your way to ${nameOf(c)}. The gate is just outside Riftgate.`); }
  function help() { const g = Folk.guest; if (!g || !ready(g.c)) return; if (!on()) return UI.log('You need a connection to help.', 'bad'); v().h[tag(g.c)] = Date.now(); const s = S(), ev = {}; bus().publishTopic(mail(g.c, me()), X.seal(g.c, { t: Date.now(), n: s.name }), { retain: true, qos: 1 }); Core.addXp(s, 'building', Math.round(xpAt(Core.lv(s, 'building')) * 15), ev); UI.event(ev, s); UI.log(`You carry, sweep and mend for a while. ${g.n} will see it.`, 'good'); Sound.play('wood'); Render.burst(Play.P.x, Vale.BASE + 1, Play.P.z, ['#ffd23a', '#fff2b0', '#8fae5c'], 20, 3); Play.save(true); draw(); }
  const ready = c => Date.now() - (v().h[tag(c)] || 0) > DAY;

  // ---- who sees whom: everybody walks in the same valley, but only people in the same village meet ----
  const room = () => inside() ? tag(Folk.guest ? Folk.guest.c : me()) : undefined, hide = e => World.zoneAt(e.px, e.pz) === V.k && (!inside() || e.p.v !== room());

  // ---- windows ----
  UI.WIN.friends = s => { const l = v().l, h = Folk.guest; return ['Through the gate', `<div class="row ${inside() && !h ? 'on' : ''}">${UI.ico('building')}<div><b>Your own village</b><small>${Vale.stage(s).name}</small></div>${B('vhome', 'Go', !(inside() && !h))}</div>${l.map(([c, n]) => { const d = copies[c], here = h && h.c === c, near = Render.players.some(e => e.p.f === tag(c)); return `<div class="row ${here ? 'on' : ''}">${UI.ico('building')}<div><b>${esc(n)}${near ? ' <i class="vdot" title="Online"></i>' : ''}</b><small>${d ? stageOf(d) + (ready(c) ? '' : ' · you helped today') : 'Not open now'}</small></div>${B('vvisit:' + c, 'Visit', !!d && !here)}${B('vdrop:' + c, 'Remove')}</div>`; }).join('')}${l.length ? '' : '<p class="note">No friends yet. Tap another player and choose Add friend.</p>'}<h3>Your gate</h3><div class="row"><div><b>${v().o ? 'Open for friends' : 'Closed'}</b><small>Guests can look around and help. They cannot build or take anything.</small></div>${B('vopen', v().o ? 'Close' : 'Open')}</div>`]; };
  UI.WIN.vask = (s, id) => [asks[id] ? esc(asks[id]) : 'Too late', asks[id] ? `<p class="note"><b>${esc(asks[id])} wants to be your friend.</b> Friends can visit each other's village.</p><p class="btns">${B('vyes:' + id, 'Yes', true, 'gold')}${B('vno:' + id, 'No')}</p>` : '<p class="note">This question is gone.</p>'];
  UI.WIN.vdrop = (s, c) => [esc(nameOf(c)), `<p class="note"><b>Remove ${esc(nameOf(c))} from your friends?</b> You cannot visit each other any more.</p><p class="btns">${B('vdrop2:' + c, 'Remove', true, 'gold')}${B('vfriends', 'Keep')}</p>`];
  const mate = UI.WIN.mate, online = UI.WIN.online;
  UI.WIN.mate = (s, id) => { const [t, h] = mate(s, id), f = friendOf(id); return [t, Render.players.some(e => e.id === id) ? h + `<p class="btns">${f ? B('vgo:' + f[0], 'Visit the village', !!copies[f[0]]) : asks[id] ? B('vyes:' + id, 'Become friends', true, 'gold') : B('vadd:' + id, asked[id] ? 'Asked' : 'Add friend', on() && !asked[id])}</p>` : h]; };
  UI.WIN.online = s => { const [t, h] = online(s); return [t, `${Object.entries(asks).map(([id, n]) => `<div class="row on"><div><b>${esc(n)}</b><small>wants to be your friend</small></div>${B('vyes:' + id, 'Yes', true, 'gold')}${B('vno:' + id, 'No')}</div>`).join('')}<p class="btns">${B('vfriends', 'Friends and villages')}</p>${h}`]; };
  const meet = UI.ACT.meet; Object.assign(UI.ACT, {
    meet: id => { const e = Render.players.find(e => e.id === id); if (e && Math.abs(e.px) > 1e5) return UI.log(`${e.p.n} is in a village behind the gate.`); return meet(id); },
    vfriends: () => UI.openWin('friends'), vvisit: c => go(c), vgo: c => go(c), vhome: () => { UI.close(); going = null; if (Folk.guest) return home(); if (!inside()) { const [x, z] = V.Z.gate; Math.hypot(Play.P.x - x, Play.P.z - z) < 6 ? Play.jump(...V.Z.start) : Play.walk(...V.Z.start); } },
    vadd: id => { if (!on()) return; asked[id] = 1; setTimeout(() => { delete asked[id]; }, 60000); post(id, 'ask'); const e = Render.players.find(e => e.id === id); UI.log(`You asked ${e ? e.p.n : 'them'} to be your friend.`); },
    vyes: id => { if (!asks[id]) return; if (!on()) return UI.log('No connection right now.', 'bad'); delete asks[id]; yes[id] = 1; setTimeout(() => { delete yes[id]; }, 60000); post(id, 'yes', { c: me() }); UI.close(); }, vno: id => { delete asks[id]; UI.close(); },
    vdrop: c => UI.openWin('vdrop', c), vdrop2: c => { if (Folk.guest && Folk.guest.c === c) home(); v().l = v().l.filter(f => f[0] !== c); delete copies[c]; keep(); sent = ''; send(1); Play.save(true); UI.openWin('friends'); },
    vopen: () => { v().o = v().o ? 0 : 1; send(1); Play.save(true); UI.dirty(); },
  });
  // ---- the bar while you are a guest ----
  const css = document.createElement('style'); css.textContent = `#vguest{position:fixed;z-index:3;left:50%;bottom:16px;transform:translateX(-50%);display:flex;gap:8px}#vguest[hidden]{display:none!important}#vguest .b{border:2px solid #4d5488}#vguest .go{border-color:var(--gold);background:#274534}.vdot{display:inline-block;width:9px;height:9px;border-radius:50%;background:#7fdc9a}
@media(hover:none),(max-width:760px),(max-height:520px){#vguest{left:16px;transform:none;bottom:136px;flex-direction:column;align-items:flex-start}}@media(max-width:760px){#vguest{bottom:240px}}`; document.head.append(css);
  const bar = document.createElement('div'); bar.id = 'vguest'; bar.hidden = true; bar.innerHTML = '<button class="b go">Help out</button><button class="b">Go home</button>'; document.body.append(bar); bar.children[0].onclick = () => { Play.touch(); help(); }; bar.children[1].onclick = () => { Play.touch(); home(); };
  function draw() { const g = Folk.guest; bar.hidden = !g || !inside() || UI.isOpen(); if (g) bar.children[0].hidden = !ready(g.c); }
  setInterval(() => { if (Folk.guest && !inside()) { Folk.guest = null; Valley.draw(S().vil); } if (going && !Play.P.path.length && !Play.P.via) { const [x, z] = V.Z.door; if (Math.hypot(Play.P.x - x, Play.P.z - z) < 2) { const c = going; going = null; visit(c); } else going = null; } draw(); }, 400);
  setInterval(() => { listen(); send(); }, 2000);
  return { sign: () => tag(me()), friend: id => v().l.find(f => tag(f[0]) === id), room, hide, gate, visit, home, send, tag, mine: () => S().vil.v.k ? tag(S().vil.v.k) : undefined, get copies() { return copies; }, reset() { Folk.guest = null; going = null; sent = ''; } };
})();
