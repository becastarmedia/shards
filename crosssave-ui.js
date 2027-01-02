// The Sync window: one character on a phone and a computer. Make a code here, type it on the other device, done.
// Whoever has the code has the character, so the window says to keep it secret.
(function () {
  var style = document.createElement('style');
  style.textContent =
    '#syncwrap{position:fixed;inset:0;background:rgba(10,8,18,.72);z-index:60;display:flex;align-items:center;justify-content:center;padding:16px}#syncwrap[hidden]{display:none}' +
    '#syncbox{background:#1d1830;color:#f2ead8;border:1px solid #6b5a9e;border-radius:14px;max-width:440px;width:100%;max-height:100%;overflow:auto;padding:10px 20px 20px;box-shadow:0 18px 50px rgba(0,0,0,.5)}' +
    '#syncbox header{display:flex;justify-content:space-between;align-items:center}#syncbox h2{margin:0;font-size:20px}#syncbox p{margin:10px 0;line-height:1.45;font-size:14px}#syncbox .warn{color:#ffd23a}' +
    '#syncbox header button{background:none;border:0;color:inherit;font-size:28px;line-height:1;width:44px;height:44px;margin-right:-12px;cursor:pointer}' +
    '#syncbox .devs{display:flex;align-items:center;justify-content:center;gap:14px;margin:2px 0 10px;color:#a999dd}#syncbox .devs svg{height:42px}#syncbox .devs i{flex:0 0 60px;height:3px;border-radius:2px;background:repeating-linear-gradient(90deg,#a999dd 0 8px,transparent 8px 14px)}#syncbox .devs.on i{background:#7fdc9a}' +
    '#syncbox .code{font-size:20px;letter-spacing:1px;background:#120e22;border:1px dashed #6b5a9e;border-radius:10px;padding:12px 6px;text-align:center;word-break:break-all;user-select:all;-webkit-user-select:all}' +
    '#syncbox input{width:100%;box-sizing:border-box;padding:12px;border-radius:10px;border:1px solid #6b5a9e;background:#120e22;color:#f2ead8;font-size:17px;text-transform:uppercase}' +
    '#syncbox .row{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px;background:none;padding:0}#syncbox .row .b{flex:1 1 130px;min-height:44px;padding:10px;border-radius:10px;border:1px solid #6b5a9e;background:#2c2350;color:#f2ead8;font-size:14px;box-shadow:none}#syncbox .row .gold{background:#5b439e}#syncbox .row .b:disabled{opacity:.5}#syncbox .small{opacity:.8;font-size:13px}#syncbox .msg:empty{display:none}#syncbox .msg{color:#ffe08a;font-weight:600}' +
    '#syncbox .two{display:grid;grid-template-columns:1fr 1fr;gap:10px}#syncbox .two div{border:1px solid #6b5a9e;border-radius:10px;padding:10px;text-align:center;background:#120e22}#syncbox .two .new{border:2px solid #7fdc9a}#syncbox .two b{display:block;font-size:16px}#syncbox .two small{opacity:.85;line-height:1.5}';
  document.head.append(style);
  var wrap = document.createElement('div'); wrap.id = 'syncwrap'; wrap.hidden = true;
  wrap.innerHTML = '<div id="syncbox" role="dialog" aria-label="Sync"></div>'; document.body.append(wrap);
  var box = wrap.firstChild, note = '', busy = false, found = null, asking = false, Y = window.ShardsSync, BACK = 'shards-sync-backup';
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var ago = function (t) { var s = Math.max(0, Date.now() - t) / 1000; return s < 90 ? 'just now' : s < 5400 ? Math.round(s / 60) + ' min ago' : s < 129600 ? Math.round(s / 3600) + ' h ago' : Math.round(s / 86400) + ' days ago'; };
  var B = function (id, t, c) { return '<button class="b ' + (c || '') + '" id="' + id + '"' + (busy ? ' disabled' : '') + '>' + t + '</button>'; };
  var PHONE = '<svg viewBox="0 0 30 46" fill="none" stroke="currentColor" stroke-width="3"><rect x="3" y="2" width="24" height="42" rx="4"/><path d="M12 38h6"/></svg>', PC = '<svg viewBox="0 0 60 46" fill="none" stroke="currentColor" stroke-width="3"><rect x="3" y="3" width="54" height="31" rx="3"/><path d="M30 34v8M18 43h24"/></svg>';
  var card = function (h, s, c, t) { return '<div class="' + c + '"><small>' + h + '</small><b>' + esc(s.name || 'No name') + '</b><small>Level ' + Core.combat(s) + ' · total level ' + Core.total(s) + '<br>' + Math.floor(s.coins).toLocaleString('en-GB') + ' coins<br>' + (c ? 'Saved ' + ago(t) : 'Now') + '</small></div>'; };
  var kept = function () { try { var o = JSON.parse(localStorage.getItem(BACK)); return o && o.made ? o : null; } catch (e) { return null; } };

  function render() {
    var st = Y.status(), C = Play.Cloud.state, h, old = box.querySelector('#sync-input'), typed = old ? old.value : '', had = old && document.activeElement === old, good = st.code && C === 'ok';
    if (window.ShardsOnline === false) h = '<p>Playing online is off on this device. Turn it on first, then your character can come along to your other device.</p>';
    else if (found) h = '<p>This is the character that belongs to the code.</p><div class="two">' + card('On this device now', Play.S, '') + card('From your other device', found.s, 'new', found.r.t) + '</div><p class="small">The one on this device makes room. A copy of it stays here.</p><div class="row">' + B('sync-take', 'Play this one', 'gold') + B('sync-no', 'Cancel') + '</div>';
    else if (st.code && !asking) h = '<p>Your sync code. Type it on your other device, under Sync.</p><div class="code">' + esc(st.code) + '</div><p>' + (good ? (st.kept === false ? 'Connected, but the save does not stay online right now. Keep the game open here while you go on with your other device.' : st.kept ? 'Saved online, ' + (st.lastSyncT ? ago(st.lastSyncT) : '') + '.' : 'Connected. Checking whether your save arrived…') : C === 'zoeken' ? 'Connecting…' : 'No connection right now. Your progress is safe here and goes along as soon as there is one.') + '</p><div class="row">' + B('sync-copy', 'Copy the code', 'gold') + B('sync-now', 'Save now') + '</div><div class="row">' + B('sync-other', 'Use another code') + B('sync-off', 'Stop on this device') + '</div><p class="warn">Keep your sync code secret: whoever has it has your character.</p>';
    else h = (st.code ? '' : Play.S.made ? '<p><b>Is your character on this device?</b> Make a code here and type it on the other one.</p><div class="row">' + B('sync-create', 'Make a sync code', 'gold') + '</div><p style="margin-top:16px"><b>Is your character on the other device?</b> Type its code here.</p>' : '<p>Type the sync code from your other device.</p>') + '<input id="sync-input" placeholder="XXXX-XXXX-XXXX-XXXX" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="Sync code"><div class="row">' + B('sync-load', 'Find my character', Play.S.made && !st.code ? '' : 'gold') + (asking ? B('sync-no', 'Cancel') : '') + '</div>';
    var k = !found && !asking && kept();
    box.innerHTML = '<header><h2>Same character everywhere</h2><button id="sync-close" aria-label="Close">&times;</button></header><div class="devs ' + (good ? 'on' : '') + '">' + PHONE + '<i></i>' + PC + '</div><p class="msg">' + esc(note) + '</p>' + h + (k ? '<p class="small" style="margin-top:14px">Still kept on this device: ' + esc(k.name || 'No name') + ', total level ' + Core.total(Core.clean(k)) + '.</p><div class="row">' + B('sync-restore', 'Bring this one back') + B('sync-keep', 'Throw away') + '</div>' : '');
    var i = box.querySelector('#sync-input'); if (i) { i.value = typed; if (had) i.focus(); i.onkeydown = function (e) { e.stopPropagation(); if (e.key === 'Enter') ON['sync-load'](); if (e.key === 'Escape') close(); }; }
  }
  function say(t, b) { note = t || ''; busy = !!b; render(); }
  function open() { found = null; asking = false; say(''); wrap.hidden = false; }
  function close() { wrap.hidden = true; }
  var OUT = 'The connection does not work right now. Nothing was changed. Try again in a moment.';
  function mark(code) { try { localStorage.setItem('shards-sync-verified', Y._test.hashStr(Y.normalize(code))); } catch (e) {} }
  function keepCopy() { try { if (Play.S.made) { Play.S.t = Date.now(); localStorage.setItem(BACK, JSON.stringify(Play.S)); } } catch (e) {} }
  var ON = {
    'sync-close': close,
    'sync-copy': function () { var c = Y.getCode(), ok = function () { say('Copied.'); }, no = function () { say('Press long on the code to copy it.'); }; try { navigator.clipboard.writeText(c).then(ok, no); } catch (e) { no(); } },
    'sync-create': function () {
      var code = Y.generate(); say('Making your code…', true);
      Y.peek(code).then(function (r) {
        if (r === undefined) return say(OUT); Y.setCode(code); mark(code);
        return Play.join().then(function () { if (Play.Cloud.state !== 'ok') { Y.setCode(''); return say(OUT); } say('Done. Type this code on your other device.'); });
      }).catch(function () { say(OUT); });
    },
    'sync-now': function () { say('Saving…', true); var t = Date.now(), go = Play.save(true); setTimeout(function () { say(go && Play.Cloud.state === 'ok' ? '' : 'No connection right now. Your progress is safe here.'); }, 500); },
    'sync-other': function () { asking = true; say(''); }, 'sync-no': function () { asking = false; found = null; say(''); },
    'sync-off': function () { Play.save(true); setTimeout(function () { Y.setCode(''); Play.join(); say('This device plays on by itself now.'); }, 300); },
    'sync-load': function () {
      var raw = box.querySelector('#sync-input').value, code = Y.pretty(raw), n = Y.normalize(raw).length;
      if (n > 24) return say('That is a save code. It goes in Options, under Load save code.'); if (n !== 16) return say('A sync code has 16 letters and digits. You have ' + n + '.');
      say('Looking for your character…', true);
      Y.peek(code).then(function (r) {
        if (r === undefined) return say(OUT); if (!r || typeof r.json !== 'string') return say('No character with this code. Check every letter, and open the game once on your other device.');
        var o = JSON.parse(r.json); found = { code: code, r: r, s: Core.clean(o) }; if (!Play.S.made) return ON['sync-take'](); say('');
      }).catch(function () { say(OUT); });
    },
    'sync-take': function () { var f = found; keepCopy(); found = null; asking = false; say('Your character is on its way…', true); Y.setCode(f.code); mark(f.code); Play.Cloud.old = 1; Play.Cloud.base = 0; Play.Cloud.un = 0; Play.join('load').then(function () { if (Play.Cloud.state !== 'ok') { Y.setCode(''); return say(OUT); } close(); busy = false; note = ''; UI.log('Welcome back, ' + (Play.S.name || 'traveller') + '. Your character plays on this device now.', 'good'); UI.dirty(); }); },
    'sync-restore': function () { var k = kept(); if (!k) return; keepCopy(); k.t = Date.now(); Play.load(k); Play.save(true); say('It is back.'); },
    'sync-keep': function () { try { localStorage.removeItem(BACK); } catch (e) {} say(''); }
  };
  wrap.addEventListener('click', function (e) { if (e.target === wrap) return close(); var b = e.target.closest('button'); if (b && ON[b.id]) ON[b.id](); });
  setInterval(function () { if (!wrap.hidden && !busy && !found && !document.hidden && !(document.activeElement && document.activeElement.id === 'sync-input')) render(); }, 5000);
  try { localStorage.removeItem('shards-sync-conflict'); } catch (e) {}
  var folk = document.getElementById('folk');
  if (folk) { var b = document.createElement('button'); b.id = 'syncbtn'; b.textContent = 'Sync'; b.title = 'Same character on phone and computer'; b.onclick = open; folk.append(b); }
  window.ShardsSyncUI = { open: open, close: close };
  if (typeof UI !== 'undefined') UI.ACT.sync = function () { UI.close(); open(); };
})();
