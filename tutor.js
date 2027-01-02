// The lessons: every skill has a teacher of its own, whom you meet where it makes sense. First the problem, then the lesson, and
// you learn by doing: an arrow points at the thing to tap and there is never more than one short line of text.
// S.tut = [lesson, step, count, alone] while somebody shows you something (step -1: on the way to the teacher), or null.
// S.les[skill] = 1 when learned, 2 when the teacher has given you their gift but the lesson is not finished.
const Tutor = (() => {
  const $ = s => document.querySelector(s), touch = Render.touch, tap = touch ? 'Tap' : 'Click';
  const near = (l, x, z) => l.reduce((b, e) => { const q = Math.hypot((e.px ?? e.x) - x, (e.pz ?? e.z) - z); return !b || q < b.q ? { e, q } : b; }, null)?.e;
  // the nearest one that is not hidden behind the teacher
  const node = (kind, t = 0) => S => { const P = Play.P, T = Play.npcs.find(e => e.n.id === lesson()?.who); if (P.node && P.node.kind === kind && P.node.t === t && P.node.down <= 0) return P.node; const l = World.ents.filter(e => e.type === 'node' && e.kind === kind && e.t === t && e.down <= 0); return near(l.filter(e => !T || Math.hypot(e.x - T.px, e.z - T.pz) > 2.6), P.x, P.z) || near(l, P.x, P.z); };
  const station = st => () => World.cityOf.N.st[st], who = id => () => Play.npcs.find(e => e.n.id === id), pip = who('pip');
  const seen = s => { const e = $(s); return e && e.offsetParent !== null && !e.disabled; }, first = (...l) => l.find(seen);
  const ready = id => S => making(id) || Core.canCraft(S, id), style = k => () => first(`#panel [data-act="style:${k}"]:not(.on)`, '#panel [data-act="mode:sword"]:not(.on)', '[data-tab=gear]:not(.on)'), craft = id => () => first(`[data-act="craft:${id}"]`, '[data-act="tier:0"]:not(.on)', `[data-act="kchip:${id.replace(/\d+/, '')}"]`, `[data-act="lchip:${id.replace(/\d+/, '')}"]`);
  const beast = id => () => { const P = Play.P; return P.mob && P.mob.m.id === id && P.mob.dead <= 0 ? P.mob : near(World.ents.filter(e => e.type === 'mob' && e.m.id === id && !(e.dead > 0)), P.x, P.z); }, at = (town, st) => () => (World.siteOf[town] || World.cityOf[town]).st[st];
  // a lesson. who + post: the teacher and where they wait. go: how to find them. hi: what they say first. give: a gift at the start.
  // A step. say: the one line. tip: what the teacher calls out. at: where the arrow points. press: which button glows. item + n: what has to be made.
  // done: another way to finish. need: what is missing, answered by one of the steps with x (they come up only then). keep: do not stop the job that is running.
  const LESSONS = [
    { id: 'start', who: 'pip', steps: [
      { id: 'walk', say: touch ? 'Tap the ground to walk to Pip' : 'Click the ground to walk to Pip', tip: 'Over here!', at: pip, done: S => { const e = pip(); return heard || !e.moving && Math.hypot(e.px - Play.P.x, e.pz - Play.P.z) < 2.4; } },
      { id: 'look', say: 'Drag to look around', tip: 'Look around!', done: () => turned > 1.2 },
      { id: 'talk', say: `${tap} Pip to talk`, tip: 'Hi!', at: pip, done: () => heard }] },
    { id: 'woodcutting', who: 'rowan', post: ['grove'], go: 'Find Rowan in the grove, north-west of town', hi: ['The fire at the inn went out, and it is a cold night. I have one axe and two bad knees.', 'You have an axe as well, I see. And better knees.'], bye: 'Two for the fire, one for you. Tilda will be glad.', steps: [
      { id: 'chop', say: `${tap} a tree: 3 logs`, tip: 'That one!', at: node('tree'), item: 'log0', n: 3 }] },
    { id: 'fishing', who: 'nell', post: ['pond'], go: 'Find Nell at the pond', hi: ['Wood for the fire? Good. But you cannot eat a fire.', 'There are two in there that have been laughing at me all day.'], bye: 'Not laughing now. Take them to Tilda.', steps: [
      { id: 'fish', say: 'Catch 2 fish', tip: 'They bite!', at: node('fish'), item: 'fish0', n: 2 }] },
    { id: 'cooking', who: 'tilda', post: ['range'], go: 'Take it all to Tilda at the inn', hi: ['Forty hungry people and a cold oven! Is that wood? Is that FISH? Come here, you.'], bye: 'Eat when you are hurt. In a fight you do that by yourself.', steps: [
      { id: 'fire', say: 'Put 2 logs on the fire', tip: 'In they go!', at: station('range'), take: ['log0', 2], done: S => Core.have(S, 'log0') > 1 && UI.isOpen() && close(station('range')()), need: S => Core.have(S, 'log0') > 1 ? '' : 'xlog' },
      { id: 'cook', say: 'Cook a fish on the fire', tip: 'Smells good!', at: station('range'), press: craft('food0'), item: 'food0', n: 1, need: S => ready('food0')(S) ? '' : 'xfish' },
      { id: 'xlog', x: 1, say: 'Chop 2 logs first', at: node('tree'), item: 'log0', n: 2 }, { id: 'xfish', x: 1, say: 'Catch another fish', at: node('fish'), item: 'fish0', n: 1 }] },
    { id: 'mining', who: 'dagny', post: ['quarry'], go: 'Find Dagny at the quarry, west of town', hi: ['My brother Brom is the smith. His forge is hot, and he has nothing to put in it. He stands there. It is sad.', 'Copper is brown, tin is pale. He needs both.'], bye: 'It goes on by itself, as long as you like. Bring it to Brom.', steps: [
      { id: 'mine', say: `${tap} a brown rock: 3 copper ore`, tip: 'Hit it!', at: node('ore'), item: 'ore0', n: 3 },
      { id: 'tin', say: 'Now 3 tin ore from a pale rock', tip: 'Those too!', at: node('ore', 9), item: 'ore9', n: 3 },
      { id: 'auto', say: 'Let it go by itself: press Start', tip: 'No hands!', press: () => first('[data-act="gather:ore:0"]', '#panel [data-act="chip:mining"]', '[data-tab=auto]:not(.on)'), done: S => S.task && S.task.k === 'gather' && !Play.P.hand, keep: 1 },
      { id: 'idle', say: 'You keep working, also when you close the game', tip: 'See?', time: 6, keep: 1 }] },
    { id: 'smithing', who: 'brom', post: ['forge'], go: 'Bring the ore to Brom at the forge', hi: ['Ore! Dagny sent you? She said nothing about my cooking? Good.', 'You have been walking about without a sword. That ends today.'], bye: 'Hold it by the other end. Captain Hale will show you the rest.', steps: [
      { id: 'smelt', say: 'Smelt 3 bronze bars at the forge', tip: 'Hot, hot, hot!', at: station('forge'), press: craft('bar0'), item: 'bar0', n: 3, need: S => ready('bar0')(S) ? '' : Core.have(S, 'ore0') ? 'xtin' : 'xore' },
      { id: 'sword', say: 'Now forge a sword', tip: 'A real sword!', at: station('forge'), press: craft('sword0'), item: 'sword0', n: 1, need: S => ready('sword0')(S) ? '' : Core.have(S, 'log0') ? Core.canCraft(S, 'bar0') ? 'xbar' : Core.have(S, 'ore0') ? 'xtin' : 'xore' : 'xlog' },
      { id: 'xore', x: 1, say: 'Mine copper ore', at: node('ore'), item: 'ore0', n: 1 }, { id: 'xtin', x: 1, say: 'Mine tin ore', at: node('ore', 9), item: 'ore9', n: 1 }, { id: 'xlog', x: 1, say: 'Chop a log for the handle', at: node('tree'), item: 'log0', n: 1 }, { id: 'xbar', x: 1, say: 'Smelt another bar', at: station('forge'), press: craft('bar0'), item: 'bar0', n: 1 }] },
    { id: 'attack', who: 'hale', post: ['yard'], go: 'Find Captain Hale at the practice yard', wait: S => S.gear.weapon == null && !Core.have(S, 'sword0') && ['With your bare hands? No. Go and see Brom at the forge.', 'He has no ore, I hear. So start with his sister at the quarry.'], hi: ['Eight gates, six guards, and now mice in the practice yard. I need another pair of hands.', 'Straw first. It does not hit back.'], bye: 'You will do. Maren is looking for somebody like you.', steps: [
      { id: 'dummy', say: `${tap} the straw dummy`, tip: 'Swing!', at: beast('dummy'), kill: 'dummy', n: 1 },
      { id: 'fight', say: `Now 2 mice`, tip: 'They are quick!', at: beast('mouse'), kill: 'mouse', n: 2 }] },
    { id: 'story', who: 'maren', direct: 1, steps: [{ id: 'quest', say: `A ! means a quest. ${tap} Maren`, tip: 'Over here, dear', at: who('maren'), press: () => first('#talk .btns .gold', '#talk .btns .b'), done: S => S.q.a1 || S.qd.a1 }] },

    { id: 'defence', who: 'barric', post: ['yard2'], where: 'at the practice yard', wear: 'shield0', hi: ['Hale teaches you to hit. I teach you not to be hit. Guess who of us still has all his teeth.', 'Here, my old shield. Hide behind it.'], bye: 'See? You are still standing.', steps: [
      { id: 'guard', say: 'Choose Defence under Gear', tip: 'Shield up!', press: style('defence'), done: S => S.style === 'defence' },
      { id: 'block', say: 'Fight 2 mice behind your shield', tip: 'Let them come!', at: beast('mouse'), kill: 'mouse', n: 2 }] },
    { id: 'foraging', who: 'juniper', post: ['brook'], where: 'by the brook, east of Riftgate', hi: ['Quill up in the tower is out of herbs again. He is trying to make tea from moss. Somebody has to save him.', 'Four sprigs will do. Bring them up the road to Lanternspire.'], bye: 'Straight up this road. Do not drink his tea.', steps: [
      { id: 'pick', say: 'Pick 4 herbs', tip: 'By the root!', at: node('herb'), item: 'herb0', n: 4 }] },
    { id: 'alchemy', who: 'quill', post: ['post'], where: 'at Lanternspire', give: [['ore0', 1]], hi: ['Juniper sent you? With real herbs? Oh, put them here. No, not on that, that is acid.', 'Three in the pot, and one we grind with a bit of ore.'], bye: 'Runes! Ondine at the door knows what they are for.', steps: [
      { id: 'brew', say: 'Brew a potion', tip: 'Three drops!', at: at('lantern', 'lab'), press: craft('pot0'), item: 'pot0', n: 1, need: S => ready('pot0')(S) ? '' : 'xherb3' },
      { id: 'bind', say: 'Now bind runes', tip: 'Gently!', at: at('lantern', 'lab'), press: craft('rune0'), item: 'rune0', n: 1, need: S => ready('rune0')(S) ? '' : Core.have(S, 'ore0') ? 'xherb' : 'xore' },
      { id: 'xherb3', x: 1, say: 'Pick 3 herbs', at: node('herb'), item: 'herb0', n: 3 }, { id: 'xherb', x: 1, say: 'Pick a herb', at: node('herb'), item: 'herb0', n: 1 }, { id: 'xore', x: 1, say: 'Mine copper ore', at: node('ore'), item: 'ore0', n: 1 }] },
    { id: 'magic', who: 'ondine', post: ['post'], where: 'at Lanternspire', wear: 'staff0', give: [['rune0', 80]], hi: ['There is a goblin behind my tower. He has been throwing turnips at the lamp since breakfast.', 'Take this staff. Point it at him, and think of something loud.'], bye: 'Very loud. Well done.', steps: [
      { id: 'staff', say: `${tap} your weapon at the top until you hold the staff`, tip: 'The pointy end!', press: () => first('#mode'), done: S => Core.mode(S) === 'staff' },
      { id: 'cast', say: 'Hit a goblin with magic', tip: 'Think loud!', at: beast('goblin'), kill: 'goblin', n: 1, only: 'staff' },
      { id: 'book', keep: 1, say: `Now cast one yourself: ${tap} Rift Burst`, tip: 'BOOM!', at: beast('goblin'), start: S => { if (!S.slots.includes('burst')) S.slots[0] = 'burst'; if (Core.have(S, 'rune0') < 10) Core.toBank(S, 'rune0', 20); return S.cnt.book || 0; }, press: () => first('#spells [data-act="cast:burst"]'), done: (S, n) => (S.cnt.book || 0) > n }] },
    { id: 'strength', who: 'walt', post: ['field'], where: 'at Marrow Farm', hi: ['Big Clementine broke the fence again. The butcher is too scared to come and get her, and Bess has nothing in the pot.', 'Do not hit fast. Hit once, from the hips.'], bye: 'From the hips. Take the meat to Bess in the kitchen.', steps: [
      { id: 'power', say: 'Choose Strength under Gear', tip: 'From the hips!', press: style('strength'), done: S => S.style === 'strength' },
      { id: 'cow', say: 'Beat a cow', tip: 'Once, but well!', at: beast('cow'), kill: 'cow', n: 1 }] },
    { id: 'hitpoints', who: 'bess', post: ['range'], where: 'in the kitchen of Marrow Farm', give: [['meat0', 3]], hi: ['Look at you. All bone. Who sends a child into the world without lunch?', 'Roast this, and then eat it. In front of me.'], bye: 'Fighting makes you tougher. Food keeps you alive. Remember the food.', steps: [
      { id: 'roast', say: 'Roast the beef on the fire', tip: 'Not too long!', at: at('Nf', 'range'), press: craft('food9'), item: 'food9', n: 1, need: S => ready('food9')(S) ? '' : 'xcow' },
      { id: 'eat', say: 'Eat it: open your bag', tip: 'Chew!', start: S => { Core.withdraw(S, 'food9'); return Core.have(S, 'food9'); }, press: () => first('#win [data-act="eat:food9"]', '#panel [data-act^="item:food9"]', '[data-tab=bag]:not(.on)'), done: (S, n) => Core.have(S, 'food9') < n },
      { id: 'bread', say: 'Now bake bread, by hand', tip: 'Wait for the green!', at: at('Nf', 'range'), start: S => { if (!Core.canCraft(S, 'dish0')) Core.toBank(S, 'crop0', 3); return S.cnt.handmade || 0; }, press: () => first('#stove .hit', '[data-act="hand:dish0"]', '[data-act="kchip:dish"]:not(.on)', ...(innerWidth < 600 ? ['#tabs [data-tab].on'] : [])), done: (S, n) => (S.cnt.handmade || 0) > n },
      { id: 'xcow', x: 1, say: 'Get beef from a cow', at: beast('cow'), kill: 'cow', n: 1 }] },
    { id: 'archery', who: 'fenna', post: ['post'], where: "at Hunter's Rest, on the way to Rootholm", wear: 'bow0', give: [['arrow0', 80], ['food9', 4]], hi: ['Shh. See those crows? They have my arrows, and they know it.', 'Take my spare bow. What flies cannot be caught with a sword. I have tried. Everybody laughed.'], bye: 'Two out of two. I hate you a little.', steps: [
      { id: 'bow', say: `${tap} your weapon at the top until you hold the bow`, tip: 'Breathe out!', press: () => first('#mode'), done: S => Core.mode(S) === 'bow' },
      { id: 'shoot', say: 'Shoot 2 crows', tip: 'Let go!', at: beast('crow'), kill: 'crow', n: 2, only: 'bow' }] },
    { id: 'shardcraft', who: 'orla', post: ['monument'], where: 'at the monument in Rootholm', shards: ['G', 8], hi: ['You have carried shards all this way, and nobody has told you what they are for?', 'They want to go home. Offer them at the stone, and the land gives something back.'], bye: 'Did you feel that? The forest knows your name now.', steps: [
      { id: 'offer', say: `${tap} the monument and offer your shards`, tip: 'Go on!', at: () => near(World.ents.filter(e => e.type === 'monument' && e.d === 'G'), Play.P.x, Play.P.z), start: S => S.cnt.bless || 0, press: () => first('#win [data-act="bless:G"]'), done: (S, n) => (S.cnt.bless || 0) > n }] },
  ];
  const making = id => Play.S.task && Play.S.task.k === 'craft' && Play.S.task.id === id;
  const box = $('#tut'), arrow = $('#point'), bub = $('#pipsay'), glow = document.head.appendChild(document.createElement('style'));
  let shown = '', spot = null, turned = 0, yaw = null, timer = 0, beat = 0, bubT = 0, wave = 0, due = false, heard = false, base = 0, last = null, look = 0; const told = {}, posts = {};
  const close = e => e && Math.hypot(e.x - Play.P.x, e.z - Play.P.z) < 3.6, byNpc = {}; LESSONS.forEach((l, i) => { l.i = i; byNpc[l.who] = l; });
  const lesson = () => { const t = Play.S && Play.S.tut; return t ? LESSONS[t[0]] : null; }, cur = () => { const l = lesson(); return l ? Play.S.tut[1] < 0 ? { id: 'go', say: l.go || `Find ${NPC[l.who].name}`, at: who(l.who) } : l.steps[Play.S.tut[1]] : null; };
  const learned = (S, l) => S.les[l.id] === 1, main = l => l.steps.filter(s => !s.x);
  // a teacher has something to teach as long as you are new at it; during the first lessons one at a time
  const offers = (S, id) => { const l = byNpc[id]; return !!l && l.i > 0 && !l.direct && !learned(S, l) && (S.tut ? S.tut[0] === l.i && S.tut[1] < 0 : Core.lv(S, l.id) < 10); };

  function enter(i, k, n = 0) {
    const S = Play.S, l = LESSONS[i]; if (!S.tut || S.tut[0] !== i || S.tut[1] !== k) S.tut = [i, k, n, S.tut && S.tut[3] || 0]; shown = i + ':' + k; turned = 0; yaw = Render.view.yaw; timer = 0; bubT = 6; const s = cur(), P = Play.P; base = s.start ? s.start(S) : 0; spot = null;
    if (s.id === 'walk') { const [a, b] = World.nearestFree(Math.round(P.x - 3 * Math.sin(yaw) - 1.2 * Math.cos(yaw)), Math.round(P.z - 3 * Math.cos(yaw) + 1.2 * Math.sin(yaw))); last = spot = { x: a, z: b, fx: P.x, fz: P.z }; }
    else if (l.id === 'start') { spot = last; if (s.id === 'talk' && pip() && Math.hypot(pip().px - P.x, pip().pz - P.z) < 1.6) { const [a, b] = World.nearestFree(Math.round(P.x - 2 * Math.cos(yaw)), Math.round(P.z + 2 * Math.sin(yaw))); spot = { x: a, z: b, fx: P.x, fz: P.z }; } }      // you stand on his toes: he steps aside
    const m = main(l), j = m.indexOf(s); box.innerHTML = `<p><b></b><em></em></p><i>${k < 0 ? '' : m.map((q, h) => `<u class="${h < (j < 0 ? 0 : j) ? 'yes' : h === j ? 'on' : ''}"></u>`).join('')}</i><button data-act="skiptut">${k < 0 ? 'Later' : 'Skip'}</button>`; box.querySelector('b').textContent = s.say; bub.textContent = s.tip || ''; Play.lead();
  }
  function begin(id) { const S = Play.S, l = byNpc[id]; if (S.task) Play.stop(); S.hp = Core.maxHp(S); const alone = S.tut ? S.tut[3] || 0 : 1; if (!S.les[l.id]) { S.les[l.id] = 2; for (const [i, n] of l.give || []) Core.toBank(S, i, n); if (l.wear) { const [k, t] = parseItem(l.wear), g = GEAR[k].slot; if ((S.gear[g] ?? -1) < t) { Core.toBank(S, l.wear, 1); Core.equip(S, l.wear); UI.log(`${NPC[id].name} gives you a ${itemName(l.wear)}.`, 'good'); } } if (l.shards) S.shards[l.shards[0]] = (S.shards[l.shards[0]] || 0) + l.shards[1]; } S.tut = [l.i, -2, 0, alone]; enter(l.i, 0); UI.dirty(); }
  function next() {
    due = false; const S = Play.S, l = lesson(), s = cur(); if (!s) return; if (!s.keep && S.task) Play.stop(); if (UI.isOpen()) UI.close(); if (s.take) { Core.take(S, ...s.take); const e = s.at(S); Render.burst(e.x, World.heightAt(e.x, e.z) + .8, e.z, ['#ffb04a', '#ff6a2a', '#ffe27a'], 26, 3); Sound.play('cast'); } else Sound.play('card');
    if (s.x) return enter(l.i, back); const i = S.tut[1] + 1; if (l.steps[i] && !l.steps[i].x) return enter(l.i, i);
    const fresh = S.les[l.id] !== 1; S.les[l.id] = 1; if (l.bye) { UI.toast(SKILLS[l.id][0] + ' learned', '#ffd23a', l.bye); if (fresh) { S.coins += 25; Sound.play('level'); } } if (S.tut[3] || l.id === 'story') { if (l.id === 'story') { UI.toast('The world is yours', '#ffd23a', 'Other people with a ! teach you more'); S.cnt.tut = 1; } end(); return Play.save(true); }
    let n = l.i + 1; while (LESSONS[n].id !== 'story' && learned(S, LESSONS[n])) n++; if (LESSONS[n].id === 'story' && (S.q.a1 || S.qd.a1)) end(); else enter(n, LESSONS[n].direct ? 0 : -1); Play.save(true);
  }
  let back = 0;
  function end() { Play.S.tut = null; shown = ''; spot = null; box.hidden = arrow.hidden = bub.hidden = true; glow.textContent = ''; Play.lead(); UI.dirty(); }
  const skip = () => { if (!cur()) return; end(); UI.log('All right. The teachers have a ! above their head, for whenever you want.'); Play.save(false); };
  function start() { const S = Play.S; if (World.zoneAt(Play.P.x, Play.P.z) || World.regionAt(Math.round(Play.P.x), Math.round(Play.P.z)) !== 'N' || Math.hypot(Play.P.x, Play.P.z) > 60) Play.travel('N'); if (S.task) Play.stop(); for (const k in S.les) S.les[k] = 2; S.tut = [0, 0, 0, 0]; heard = false; shown = ''; UI.dirty(); }

  // what happened in the game, from UI.event
  function event(ev) { const s = cur(), S = Play.S; if (!s || !shown || due) return; if (s.only && ev.kills && Core.mode(S) !== s.only) return; const n = s.item && ev.items && ev.items[s.item] || s.kill && ev.kills && ev.kills[s.kill] || 0; if (n && (S.tut[2] += n) >= s.n) { due = true; setTimeout(next, 500); } }
  const killed = id => event({ kills: { [id]: 1 } });
  // what a teacher says when you talk to them during a lesson, or on your way to it. Some players tap Pip before he asks for it: that counts too
  function lines(id) {
    const S = Play.S, l = lesson(); if (!l || l.who !== id) return null; if (l.id === 'start') return heard ? null : ['You fell out of a rift! I saw it! Your shoes are still smoking!', 'The fire at the inn has gone out. Rowan the woodcutter could use somebody with arms. He is outside the gate, over there!'];
    if (l.direct) return null; return S.tut[1] < 0 ? l.wait && l.wait(S) || l.hi : [cur().say + '.'];
  }
  function hear(id) { const S = Play.S, l = lesson(); if (!l) return; if (l.id === 'start') { heard = true; if (S.tut[1] < 2) { S.tut[1] = 2; } return; } if (l.who === id && S.tut[1] < 0 && !(l.wait && l.wait(S))) begin(id); }
  const ask = id => { const l = byNpc[id]; return l.wait && l.wait(Play.S) || l.hi; }, teach = id => { const l = byNpc[id]; if (!(l.wait && l.wait(Play.S))) begin(id); };
  // Teachers leave their own day until you have learned what they know: they wait where the lesson is. Pip and Maren do so during the first lessons
  function guide(e) {
    const S = Play.S, id = e.n.id, l = byNpc[id]; if (!l) return null; if (id === 'pip') return lesson() === l ? spot : null; if (id === 'maren') return S.tut ? wait : null;
    if (learned(S, l) ? lesson() !== l : !S.tut && Core.lv(S, l.id) >= 10) return null; return posts[id] || (posts[id] = { ...World.spotFor(e.c, l.post[0], id === 'walt' ? 0 : e.no, e.door, e.n.look.post), place: l.post[0].replace('2', '') });
  }
  const wait = (() => { const [x, z] = World.nearestFree(-4, 6); return { x, z, fx: 0, fz: 12 }; })();

  function place(el, x, y) { el.style.transform = `translate(${x}px,${y}px)`; }
  function frame(S, P, dt) {
    const s = UI.making ? null : cur(); if (!s) { if (shown || !box.hidden) { shown = ''; spot = null; box.hidden = arrow.hidden = bub.hidden = true; glow.textContent = ''; } if ((look += dt) > 2 && S.made) { look = 0; for (const e of Play.npcs) if (!told[e.n.id] && offers(S, e.n.id) && Math.hypot(e.px - P.x, e.pz - P.z) < 16) { told[e.n.id] = 1; UI.log(`${e.n.name} can teach you ${SKILLS[byNpc[e.n.id].id][0]}.`, 'good'); } } return; }
    if (shown !== S.tut[0] + ':' + S.tut[1]) enter(S.tut[0], S.tut[1], S.tut[2]); wave += dt; bubT -= dt; box.hidden = false;
    turned += Math.abs(Render.view.yaw - yaw); yaw = Render.view.yaw;
    if ((beat += dt) > .2) {
      beat = 0; if (s.time && (timer += .2) >= s.time || !due && s.done && s.done(S, base)) return next();
      const miss = s.need && s.need(S); if (miss && !due && S.tut[2] < (s.n || 1)) { back = S.tut[1]; return enter(S.tut[0], lesson().steps.findIndex(q => q.id === miss)); }
      const c = s.n > 1 ? `${Math.min(s.n, S.tut[2])}/${s.n}` : ''; if (box.querySelector('em').textContent !== c) box.querySelector('em').textContent = c;
      const b = s.press && s.press(), css = b ? `${b}{animation:glow .9s infinite alternate!important;position:relative;z-index:1}` : ''; if (glow.textContent !== css) glow.textContent = css;
    }
    const busy = UI.isOpen() || !$('#talk').hidden, t = !busy && s.at && s.at(S), W = innerWidth, H = innerHeight;
    // the arrow hops above the target; is that out of sight, then it sits at the edge and points the way
    arrow.hidden = !t; if (t) {
      const x = t.px ?? t.x, z = t.pz ?? t.z, inside = t.type === 'npc' && t.dead, q = Render.project(x, World.heightAt(x, z) + (t.type === 'npc' ? 2.5 : (t.h || 1) + .5), z), top = 90, low = H - 90;
      if (q && q[0] > 24 && q[0] < W - 24 && q[1] > top && q[1] < low && !inside) { arrow.classList.remove('edge'); place(arrow, q[0], q[1] - 6 - Math.abs(Math.sin(wave * 4)) * 14); arrow.firstElementChild.style.transform = ''; }
      else { const a = Render.view.yaw, dx = x - P.x, dz = z - P.z, f = Math.sin(a) * dx + Math.cos(a) * dz, r = -Math.cos(a) * dx + Math.sin(a) * dz, l = Math.hypot(f, r) || 1, R = Math.min(W, H) * .3, k = 1 + Math.sin(wave * 6) * .05; arrow.classList.add('edge'); place(arrow, W / 2 + r / l * R * k, H / 2 - f / l * R * k); arrow.firstElementChild.style.transform = `rotate(${Math.atan2(r, f) + Math.PI}rad)`; }
    }
      const e = who(lesson().who)(), b = !busy && bubT > 0 && bub.textContent && e && !e.dead && Render.project(e.px, World.heightAt(e.px, e.pz) + (e.n.look.small ? 2.1 : 2.7), e.pz); bub.hidden = !b || b[0] < 0 || b[0] > W; if (!bub.hidden) place(bub, b[0], b[1]);
  }
  // for the list in the Quests tab: the next people who can teach you something
  const list = S => LESSONS.filter(l => l.hi && !learned(S, l) && Core.lv(S, l.id) < 10).slice(0, 3).map(l => ({ npc: l.who, skill: l.id, where: l.where || l.go.replace(/^(Find|Take it all to|Bring the ore to) \S+( Hale)? /, '') }));
  return { LESSONS, get on() { return !!cur(); }, get step() { return cur()?.id; }, get now() { return cur(); }, get lesson() { return lesson()?.id; }, frame, event, killed, lines, hear, guide, next, skip, start, offers, ask, teach, list };
})();
