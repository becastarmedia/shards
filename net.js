// Playing together. Everybody runs the game themselves; what travels is a small description of each player
// (name, place, looks, gear, what they are doing, last thing said). It goes over our own server (server/worker.js)
// or, inside claude.ai, over the page's room. Nothing that arrives is trusted: read() keeps only known fields.
const Net = (() => {
  const server = window.SHARDS_SERVER === true, L = Render.players, ACTS = ['idle', 'walk', 'chop', 'mine', 'fish', 'pluck', 'craft', 'fight', 'dance'], TOOLS = ['sword', 'pick', 'axe', 'rod', 'bow', 'staff', 'hammer', 'ladle', 'pestle', 'saw', ...Object.keys(ARMS).filter(a => GEAR[a].base)];
  let state = 'none', send = null, last = '', t = 0, seq = 0, words = '', prime = 0; const bubbles = new Map();
  const num = (v, lo, hi) => Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : lo;
  const tagOf = t => typeof t === 'string' && /^[0-9a-f]{10}$/.test(t) ? t : undefined, Vis = () => typeof Visit === 'undefined' ? null : Visit;   // whose village somebody is in, and who they are for their friends
  function read(p) {
    if (!p || typeof p !== 'object') return null; if (p.a === 'dance') p = { ...p, t: null, g: Array.isArray(p.g) ? p.g.map((v, i) => i === 3 ? null : v) : p.g, u: Array.isArray(p.u) ? p.u.map((v, i) => i === 2 ? null : v) : p.u };      // dancing is done with empty hands
    const n = cleanName(p.n); if (n.length < 2) return null; const g = Array.isArray(p.g) ? p.g : [];
    return { n, x: num(p.x, -952, 952), z: num(p.z, -952, 952), w: num(p.w, -10, 10), a: ACTS.includes(p.a) ? p.a : 'idle', t: TOOLS.includes(p.t) ? p.t : null, g: [0, 1, 2, 3, 4, 5, 6, 7, 8].map(i => (i < 6 ? METALS : TIERS)[g[i]] ? +g[i] : null), u: [0, 1, 2, 3, 4, 5].map(i => Array.isArray(p.u) && Number.isInteger(p.u[i]) && TIERS[p.u[i]] ? p.u[i] : null), h: typeof p.t === 'string' && Object.hasOwn(ARMS, p.t) && GEAR[p.t].base && Number.isInteger(p.h) && ladder(p.t)[p.h] ? p.h : null, y: p.y === 'staff' || p.y === 'bow' ? p.y : 'sword', l: Math.round(num(p.l, 1, 200)), tl: Math.round(num(p.tl, 1, 5000)), o: cleanLook(p.o), c: cleanHue(p.c), s: num(p.s, 0, 1e12), k: Object.hasOwn(Wild.PET, p.k) ? p.k : null, kl: Number.isInteger(p.kl) && p.kl > 0 && p.kl <= Wild.TOP ? p.kl : 1, v: tagOf(p.v), f: tagOf(p.f), x2: Relic.read(p.x2), i: p.i === 1, m: Array.isArray(p.m) ? [num(p.m[0], 0, 1e9), cleanChat(p.m[1])] : [0, ''] };
  }
  function here(id, raw) {
    const p = read(raw); let e = L.find(e => e.id === id); if (!p) return gone(id); const wear = JSON.stringify([p.n, p.l, p.o, p.g, p.c, p.u, p.y, Treasure.seen(p.x2, p.f)]);
    if (!e) { if (L.length >= 60) return; e = { type: 'player', id, px: p.x, pz: p.z, yaw: p.w, h: 1.9, rad: .75, reach: 2, swing: 0, beat: 0, heard: p.m[0], moving: false, way: [], late: 0, wait: .25, ahead: null }; L.push(e); if (performance.now() - prime > 4000) UI.log(`${p.n} has entered the world.`, 'folk'); }
    trail(e, p, performance.now()); e.p = p; e.wear = wear; if (p.m[0] > e.heard) { e.heard = p.m[0]; if (p.m[1]) { UI.chat(p.n, p.m[1], id); bubble(e, p.m[1]); Sound.play('talk'); } }
  }
  // Messages come in unevenly over the internet. Each one says when it was sent, so the walk is played back in the rhythm in which
  // it was walked, a moment later: e.way holds the places to pass, e.wait how far behind we play (as much as the messages are late)
  function trail(e, p, now) {
    const at = p.s || now, w = e.way, l = w[w.length - 1]; if (l && at === l.t) return; const lag = now - at;
    if (e.ahead === null || Math.abs(lag - e.ahead) > 5000 || l && at < l.t - 5000) { e.ahead = lag; w.length = 0; } else if (l && at < l.t) return;
    e.ahead = Math.min(e.ahead + 2, lag); const late = (lag - e.ahead) / 1000; e.late = late > e.late ? late : e.late + (late - e.late) * .02;
    if (w.length && at - w[w.length - 1].t > 450) w.push({ ...w[w.length - 1], t: at - 220 }); w.push({ t: at, x: p.x, z: p.z, w: p.w, a: p.a }); if (w.length > 40) w.shift();
  }
  function gone(id) { const i = L.findIndex(e => e.id === id); if (i < 0) return; const e = L[i]; if (typeof Afk === 'undefined' || !Afk.nobody(e.p)) UI.log(`${e.p.n} has left.`, 'folk'); if (typeof Afk !== 'undefined') Afk.left(e.p); Render.dropPlayer(e); L.splice(i, 1); pop(e); }
  function clear() { for (const e of L) { Render.dropPlayer(e); pop(e); } L.length = 0; }
  // ---- speech above a head ----
  function pop(e) { const b = bubbles.get(e); if (b) { b.el.remove(); bubbles.delete(e); } }
  function bubble(e, text) { pop(e); const el = document.createElement('i'); el.className = 'bub'; el.textContent = text; document.getElementById('fx').append(el); bubbles.set(e, { el, left: 4 + text.length * .06 }); }
  function say(text) { text = cleanChat(text); if (!text || !send) return; seq = Math.max(seq + 1, Math.floor(Date.now() / 100) % 1e9); words = text; t = 9; UI.chat(Play.S.name, text); bubble(Play.P, text); }

  // ---- every frame: tell the others where you are (five times a second, only when something changed) and move them along ----
  const tell = (S, P, tool) => { const G = S.gear, r = v => Math.round(v * 10) / 10; return { n: S.name, x: r(P.x), z: r(P.z), w: r(P.yaw), a: S.task && S.task.k === 'fight' && P.act !== 'walk' && P.mob ? 'fight' : P.act, t: tool, g: [G.weapon, G.helm, G.body, G.shield, G.pick, G.axe, G.rod, G.bow, G.staff].map(v => v ?? null), u: [G.hat, G.robe, G.tome, G.cap, G.coat, G.quiver].map(v => v ?? null), h: GEAR[tool] && GEAR[tool].base ? G[tool] ?? undefined : undefined, y: S.style ? Core.mode(S) : 'sword', l: Core.combat(S), tl: Core.total(S), o: S.look, c: S.prism, x2: Relic.shows(S, Core.arm(S)) || undefined, k: S.pet || undefined, kl: S.pet ? Wild.lvOf(S, S.pet) : undefined, v: Vis() ? Visit.room() : undefined, f: Vis() ? Visit.mine() : undefined, i: 1, m: [seq, words] }; };
  function frame(S, P, dt, tool) {
    if (typeof Afk !== 'undefined') { Afk.note(S, P, tool); Afk.frame(dt); }
    if ((t += dt) > .2 && send && S.name) { t = 0; const q = tell(S, P, tool), j = JSON.stringify(q); if (j !== last) { last = j; q.s = Math.round(performance.now()); send(q); } }
    for (const e of L) {
      const p = e.p, w = e.way, to = Math.min(1.2, .24 + e.late); e.wait += Math.max(-dt * .12, Math.min(dt * .25, to - e.wait)); const T = performance.now() - e.ahead - e.wait * 1000;
      while (w.length > 1 && w[1].t <= T) w.shift(); const a = w[0], b = w[1]; if (a) { let x = a.x, z = a.z; const far = b && Math.hypot(b.x - a.x, b.z - a.z); if (b && far < 14) { const k = Math.max(0, Math.min(1, (T - a.t) / (b.t - a.t))); x += (b.x - a.x) * k; z += (b.z - a.z) * k; }
        e.moving = b ? far > .06 && far < 14 : a.a === 'walk' && T - a.t < 600; e.yaw = e.moving && b ? Math.atan2(b.x - a.x, b.z - a.z) : a.w; const dx = x - e.px, dz = z - e.pz, k = Math.hypot(dx, dz) > 14 ? 1 : Math.min(1, dt * 16); e.px += dx * k; e.pz += dz * k; }
      if (Vis() && Visit.hide(e) || Delve.hide(e)) e.px = e.pz = 1e6; if (e.swing > 0) e.swing -= dt * 2.6; if (p.a === 'fight' && !e.moving && (e.beat -= dt) <= 0) { e.beat = 2.2; e.swing = 1; }
    }
    for (const [e, b] of bubbles) { b.left -= dt; const x = e.px ?? e.x, z = e.pz ?? e.z, q = b.left > 0 && Render.project(x, World.heightAt(x, z) + 3.05, z); if (b.left <= 0) { pop(e); continue; } b.el.style.display = q ? '' : 'none'; if (q) b.el.style.transform = `translate(${q[0]}px,${q[1]}px) translate(-50%,-100%)`; }
  }

  // ---- our own server ----
  const KEY = 'shards-key', get = k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, put = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) { } };
  const GOOD = /^[a-z2-7]{26}$/; let key = null, ws = null, tries = 0, offered = null, away = 0, retry = 0;
  if (server) { key = get(KEY); if (!GOOD.test(key || '')) { key = [...crypto.getRandomValues(new Uint8Array(26))].map(b => 'abcdefghijklmnopqrstuvwxyz234567'[b & 31]).join(''); put(KEY, key); } const m = location.hash.match(/^#me=(.+)$/); if (m) { history.replaceState(null, '', location.pathname); if (GOOD.test(m[1]) && m[1] !== key) offered = m[1]; } }
  const api = (method, body) => fetch('api/save', { method, headers: { authorization: 'Bearer ' + key, 'content-type': 'application/json' }, body, keepalive: !!body && body.length < 60000 }).then(r => { if (r.status === 404) return null; if (!r.ok) throw new Error('save ' + r.status); return r.json(); });
  const load = () => api('GET'), store = d => api('PUT', JSON.stringify({ t: d.t, json: d.json }));
  function connect() {
    if (!server || ws || document.hidden) return; clearTimeout(retry); if (state === 'none') state = 'wait'; const w = ws = new WebSocket(location.origin.replace(/^http/, 'ws') + '/api/world'); let taken = false;
    w.onopen = () => { w.send(JSON.stringify({ t: 'hi', key })); };
    w.onmessage = m => { let d; try { d = JSON.parse(m.data); } catch (e) { return; } if (d.t === 'world') { tries = 0; prime = performance.now(); clear(); state = 'on'; last = ''; if (d.took) setTimeout(Play.recheck, 1500); send = p => { if (w.readyState === 1) w.send(JSON.stringify({ t: 'p', p })); }; for (const [id, p] of d.l) here(id, p); if (d.l.length) UI.log(d.l.length === 1 ? 'One other player is here.' : `${d.l.length} other players are here.`, 'folk'); } else if (d.t === 'p') here(d.id, d.p); else if (d.t === 'x') gone(d.id); else if (d.t === 'else') { taken = true; Play.yield_(); } };
    w.onclose = () => { if (ws !== w) return; ws = null; send = null; clear(); state = 'off'; UI.dirty(); if (!taken && !Play.paused) retry = setTimeout(connect, Math.min(30000, 1000 * 2 ** tries++) + Math.random() * 500); };
  }
  function adopt() { put(KEY, offered); put('shards-idle-save', null); ws = null; send = null; Play.leave(); location.reload(); }

  // ---- inside claude.ai ----
  async function room() {
    try {
      const r = window.claude && window.claude.use && await window.claude.use('room'); if (!r) return; state = 'wait'; prime = performance.now();
      const dead = () => { state = 'none'; send = null; clear(); }; r.onConnection(on => { state = on ? 'on' : 'off'; }, dead);
      r.onPeers(c => { for (const p of c.left) gone(p.peer); for (const p of [...c.joined, ...c.updated]) if (!p.isMe && p.kind === 'viewer' && p.presence.p) here(p.peer, p.presence.p); }, dead); send = p => { r.presence({ p }).catch(() => { }); };
    } catch (e) { /* plays alone */ }
  }
  function start() {
    if (server) { connect(); document.addEventListener('visibilitychange', () => { clearTimeout(away); if (document.hidden) away = setTimeout(() => { if (ws) ws.close(); }, 60000); else if (!Play.paused) connect(); }); addEventListener('online', connect); if (offered) return UI.openWin('take'); } else room();
    if (server && !Play.S.name) UI.who();
  }
  return { server, read, tell, get state() { return state; }, frame, say, start, connect, load, store, adopt, refuse() { offered = null; if (!Play.S.name) UI.who(); }, link: () => `${location.origin}/#me=${key}` };
})();
