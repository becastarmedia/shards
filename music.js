// Background music. A track plays once (twice when it is shorter than a minute), then it is quiet for a while, as in the old MMORPGs, and then the place you are in picks again.
const Music = (() => {
  const FILES = { 'the-cellos-warning': 'music/the-cellos-warning.webm', 'cozy-village-holiday': 'music/cozy-village-holiday.webm', 'market-square-loop': 'music/market-square-loop.webm', 'deep-echoes': 'music/deep-echoes.webm', 'the-final-d-minor': 'music/the-final-d-minor.webm', 'village-festival-loop': 'music/village-festival-loop.webm', 'steel-vs': 'music/steel-vs.webm', 'merry-tipsy-jig': 'music/merry-tipsy-jig.webm', 'temple-of-light': 'music/temple-of-light.webm', 'crypt-waltz-1': 'music/crypt-waltz-1.webm', 'ashen-dune-loop': 'music/ashen-dune-loop.webm', 'high-altitude-loop': 'music/high-altitude-loop.webm', 'harbour-loop': 'music/harbour-loop.webm', 'dwarven-mine-march': 'music/dwarven-mine-march.webm', 'frostbound-peaks': 'music/frostbound-peaks.webm', 'woodland-wanderer': 'music/woodland-wanderer.webm', 'the-relentless-pulse': 'music/the-relentless-pulse.webm', 'celesta-loop': 'music/celesta-loop.webm', 'town-square-call': 'music/town-square-call.webm', 'path-to-the-village': 'music/path-to-the-village.webm', 'the-nobles-march': 'music/the-nobles-march.webm', };
  const GAIN = {"the-cellos-warning": 0.686, "cozy-village-holiday": 0.787, "market-square-loop": 0.79, "deep-echoes": 0.745, "the-final-d-minor": 0.623, "village-festival-loop": 0.625, "steel-vs": 0.804, "merry-tipsy-jig": 0.672, "temple-of-light": 0.63, "crypt-waltz-1": 0.605, "ashen-dune-loop": 0.643, "high-altitude-loop": 0.627, "harbour-loop": 0.652, "dwarven-mine-march": 0.661, "frostbound-peaks": 0.566, "woodland-wanderer": 0.66, "the-relentless-pulse": 0.632, "celesta-loop": 0.746, "town-square-call": 0.561, "path-to-the-village": 0.63, "the-nobles-march": 0.69};   // made by tools/muziek2.py: every track equally loud
  // Which track belongs to which moment: change a name here to move a track. Jari sends the tracks in the order of the prompts page. Moments without a track use the next line that fits.
  const PLACE = { title: 'the-nobles-march', N: 'path-to-the-village', town: 'town-square-call', night: 'celesta-loop', boss: 'the-relentless-pulse', G: 'woodland-wanderer', F: 'frostbound-peaks', I: 'dwarven-mine-march', T: 'harbour-loop', S: 'high-altitude-loop', E: 'ashen-dune-loop', H: 'crypt-waltz-1', U: 'temple-of-light', inn: 'merry-tipsy-jig', champion: 'steel-vs', feast: 'village-festival-loop', final: 'the-final-d-minor', vault: 'the-cellos-warning', home: 'cozy-village-holiday', market: 'market-square-loop', deep: 'deep-echoes', duel: 'steel-vs' };
  const NEAR = { I: 'G', T: 'G', E: 'G', U: 'N', S: 'F', H: 'night' };           // until a land has its own track
  const REST = 40, FADE = 1.6;                                                  // seconds
  let el = null, now = '', gain = 0, rest = 0, intro = true, inn = 0, again = false, last = 0, loading = '', first = null;
  const urls = {};
  // the moments that fit right now, best first
  function moments() {
    const S = Play.S, P = Play.P, t = S.task && S.task.k === 'fight' && MOB[S.task.id], h = hourOf(Date.now()), l = [];
    if (t && t.id === 'dragon') l.push('final'); if (t && t.manual) l.push('boss'); if (t && t.champ && Play.byHand()) l.push('champion', 'boss');
    const Z = World.zones[World.zoneAt(P.x, P.z)], spot = Z ? Z.sky ? '' : Z.delve ? 'vault' : Z.vale ? 'home' : 'deep' : Fest.inside(P.x, P.z, 8) && Fest.open() ? 'feast' : Bazaar.inside(P.x, P.z, 2) ? 'market' : '';
    if (first === null) first = spot; else if (spot && spot !== first) intro = false;      // who walks into a place with its own tune has heard enough of the title
    if (Duel.on) l.push('duel'); if (intro) l.push('title'); if (spot) l.push(spot);
    if (inn > 3) l.push('inn');
    if (World.towns.some(c => Math.hypot(P.x - c.x, P.z - c.z) < c.r + 3)) { if (FEAST(Date.now()) && h >= 10 && h < 21) l.push('feast'); if ((h >= 6 && h < 21 || h % 1 < .5)) l.push('town'); }
    if ((h >= 21 || h < 5) && h % 1 >= .5 && P.region !== 'H') l.push('night');                // the Nightwood is dark enough to keep its own tune
    l.push(P.region); if (NEAR[P.region]) l.push(NEAR[P.region]); l.push('N', 'title'); return l;
  }
  // the inn plays for who stays at its door for a moment, not for who walks past
  const doors = World.ents.filter(e => e.type === 'door' && e.no === 0), toInn = () => Math.min(...doors.map(e => Math.hypot(e.x - Play.P.x, e.z - Play.P.z)));
  const pick = () => PLACE[moments().find(m => PLACE[m])], battle = () => PLACE[moments()[0]] && /final|boss|champion|duel/.test(moments()[0]);   // a fight does not wait for the quiet to end
  const volume = () => (Play.S.opt.music / 100) ** 2;                          // the ear hears loudness in steps, not in a straight line
  async function put(id) {
    loading = id;
    try { if (!urls[id]) urls[id] = URL.createObjectURL(new Blob([await (await fetch(FILES[id])).arrayBuffer()], { type: 'audio/webm' })); } catch (e) { rest = REST; loading = ''; return; }
    if (!el) { el = new Audio(); el.onended = () => { if (el.duration < 60 && !again) { again = true; el.play().catch(() => { }); return; } now = ''; intro = false; rest = REST; }; }
    el.src = urls[id]; for (const k of Object.keys(urls)) if (k !== id && Object.keys(urls).length > 3) { URL.revokeObjectURL(urls[k]); delete urls[k]; }   // only the last three tunes stay in memory
    now = id; again = false; gain = 0; loading = ''; tick();
  }
  function tick() {
    const t = performance.now(), dt = Math.min(1, (t - last) / 1000); last = t; if (!Play.S || loading) return;
    if (document.hidden || !Play.S.opt.music || Play.paused) { if (el && !el.paused) el.pause(); return; }
    const d = toInn(); inn = d < 5 ? Math.min(9, inn + dt) : d > 9 ? 0 : inn;
    const want = pick();
    if (!now) { rest -= dt; if (want && (rest <= 0 || battle())) put(want); return; }
    // another place: let the old tune fade away first
    const on = want === now; gain = Math.max(0, Math.min(1, gain + (on ? dt : -dt) / FADE)); el.volume = gain * volume() * (GAIN[now] || 1);
    if (!on && !gain) { el.pause(); now = ''; rest = 0; return; }
    if (el.paused) el.play().catch(() => { });                                  // browsers wait for the first tap
  }
  function start() { last = performance.now(); setInterval(tick, 200); addEventListener('pointerdown', tick, true); addEventListener('keydown', tick, true); document.addEventListener('visibilitychange', tick); tick(); }
  return { start, tick, moments, pick, PLACE, FILES, get state() { return { now, rest, volume: el ? el.volume : 0, at: el ? el.currentTime : 0, playing: !!el && !el.paused }; } };
})();
