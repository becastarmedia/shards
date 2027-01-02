
// Cross-save UI: a "Sync" button beside GE/online and a small panel to
// create or enter a sync code, sync now, or load the character that belongs
// to a code. Same character on app and website: enter the same code on
// both. The code is the key to the save, so the panel warns to keep it
// secret. Fallback if sync is unreachable: the game's own Copy/Load save
// code buttons in Options still work.
(function () {
  var style = document.createElement('style');
  style.textContent =
    '#syncwrap{position:fixed;inset:0;background:rgba(10,8,18,.72);z-index:60;display:flex;align-items:center;justify-content:center;padding:16px}' +
    '#syncwrap[hidden]{display:none}' +
    '#syncbox{background:#1d1830;color:#f2ead8;border:1px solid #6b5a9e;border-radius:14px;max-width:440px;width:100%;padding:20px;font-family:inherit;box-shadow:0 18px 50px rgba(0,0,0,.5)}' +
    '#syncbox h2{margin:0 0 8px;font-size:20px}' +
    '#syncbox p{margin:8px 0;line-height:1.45;font-size:14px}' +
    '#syncbox .code{font-size:20px;letter-spacing:1px;background:#120e22;border:1px dashed #6b5a9e;border-radius:10px;padding:10px;text-align:center;word-break:break-all}' +
    '#syncbox input{width:100%;box-sizing:border-box;padding:10px;border-radius:10px;border:1px solid #6b5a9e;background:#120e22;color:#f2ead8;font-size:16px;text-transform:uppercase}' +
    '#syncbox .row{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}' +
    '#syncbox button{flex:1;padding:10px;border-radius:10px;border:1px solid #6b5a9e;background:#2c2350;color:#f2ead8;cursor:pointer;font-size:14px}' +
    '#syncbox button.primary{background:#5b439e}' +
    '#syncbox .warn{color:#ffd23a}' +
    '#syncbox .msg{min-height:20px}';
  document.head.append(style);

  var wrap = document.createElement('div');
  wrap.id = 'syncwrap'; wrap.hidden = true;
  wrap.innerHTML =
    '<div id="syncbox" role="dialog" aria-label="Cross-save">' +
    '<h2>Same character everywhere</h2>' +
    '<p>Play one character on the app and the website. Create a sync code here, then enter the same code on your other device.</p>' +
    '<p class="warn">Keep your sync code secret: anyone with the code can load and overwrite your character.</p>' +
    '<div id="sync-current"></div>' +
    '<div class="row"><button id="sync-create" class="primary">Create sync code</button>' +
    '<button id="sync-now">Sync now</button></div>' +
    '<p>Already have a code from your other device?</p>' +
    '<input id="sync-input" placeholder="XXXX-XXXX-XXXX-XXXX" autocomplete="off">' +
    '<div class="row"><button id="sync-load" class="primary">Load from sync code</button>' +
    '<button id="sync-close">Close</button></div>' +
    '<p class="msg" id="sync-msg"></p>' +
    '<p>No connection? Use Options &rarr; Copy save code / Load save code to move your character by hand.</p>' +
    '</div>';
  document.body.append(wrap);

  var msg = wrap.querySelector('#sync-msg');
  var current = wrap.querySelector('#sync-current');
  function say(t) { msg.textContent = t || ''; }
  function render() {
    var st = window.ShardsSync.status();
    if (st.code) {
      var when = st.lastSyncT ? new Date(st.lastSyncT).toLocaleString() : 'not yet';
      current.innerHTML = '<p>Your sync code:</p><div class="code">' + st.code + '</div>' +
        '<p>Last synced: ' + when + (st.online ? '' : ' (offline right now)') + '</p>';
    } else {
      current.innerHTML = '<p>No sync code on this device yet. Your character is only saved here.</p>';
    }
  }
  function open() { render(); say(''); wrap.hidden = false; }
  function close() { wrap.hidden = true; }
  wrap.addEventListener('click', function (e) { if (e.target === wrap) close(); });
  wrap.querySelector('#sync-close').onclick = close;

  function markVerified(code) {
    try { localStorage.setItem('shards-sync-verified', window.ShardsSync._test.hashStr(window.ShardsSync.normalize(code))); } catch (e) {}
  }
  wrap.querySelector('#sync-create').onclick = function () {
    var code = window.ShardsSync.generate();
    say('Creating your code and uploading your character…');
    window.ShardsSync.peek(code).then(function (remote) {
      if (remote === undefined) { say('Cannot reach the sync server right now. Try again when you are online.'); return; }
      window.ShardsSync.setCode(code);
      markVerified(code);
      return window.ShardsSync.pushNow().then(function () {
        render();
        say('Done. Enter this code on your other device to play the same character there.');
      });
    }).catch(function () { say('Sync failed. Your character is still safe on this device.'); });
  };
  wrap.querySelector('#sync-now').onclick = function () {
    if (!window.ShardsSync.getCode()) { say('Create a sync code first, or load one from your other device.'); return; }
    say('Syncing…');
    window.ShardsSync.pushNow().then(function () {
      render(); say('Synced. Your other device will pick this character up.');
    }).catch(function () { say('Cannot sync right now (offline?). Your character is safe on this device.'); });
  };
  wrap.querySelector('#sync-load').onclick = function () {
    var code = window.ShardsSync.pretty(wrap.querySelector('#sync-input').value);
    if (window.ShardsSync.normalize(code).length < 12) { say('That code looks too short. Check it and try again.'); return; }
    say('Looking for your character…');
    window.ShardsSync.peek(code).then(function (remote) {
      if (remote === undefined) { say('Cannot reach the sync server right now. Try again when you are online.'); return; }
      if (!remote) { say('No character found for that code yet. Open the other device and press Sync now there first.'); return; }
      var name = '';
      try { name = JSON.parse(remote.json).name || ''; } catch (e) {}
      // take the character over right here: the game saves once more when the page reloads, and that save would
      // otherwise be newer than the synced one and replace it with what this device had. What was here is kept as a backup
      try {
        if (Play.S.made) { localStorage.setItem('shards-sync-backup', JSON.stringify(Play.S)); localStorage.setItem('shards-sync-conflict', JSON.stringify({ at: Date.now(), localT: Play.S.t || 0, remoteT: remote.t, localName: Play.S.name || '', remoteName: name })); }
        Play.load(JSON.parse(remote.json)); Play.save(true);
      } catch (e) { say('Sync failed. Nothing was changed on this device.'); return; }
      window.ShardsSync.setCode(code);
      markVerified(code);
      say('Found ' + (name || 'your character') + '. Loading…');
      setTimeout(function () { location.reload(); }, 400);
    }).catch(function () { say('Sync failed. Nothing was changed on this device.'); });
  };

  var folk = document.getElementById('folk');
  if (folk) {
    var b = document.createElement('button');
    b.id = 'syncbtn'; b.textContent = 'Sync'; b.title = 'Same character on app and website';
    b.setAttribute('aria-label', 'Cross-save sync');
    b.onclick = open;
    folk.append(b);
  }

  // Conflict notice: a newer save from another device replaced a local save
  // that had unsynced progress. The local one is backed up; offer restore.
  try {
    var conflict = JSON.parse(localStorage.getItem('shards-sync-conflict'));
    if (conflict && localStorage.getItem('shards-sync-backup')) {
      setTimeout(function () {
        if (typeof UI !== 'undefined' && UI.log) UI.log('A newer save from your other device was loaded. Your previous save on this device is backed up in Sync.', 'bad');
        var note = document.createElement('div');
        note.style.cssText = 'position:fixed;left:12px;right:12px;bottom:12px;z-index:61;background:#2c2350;color:#f2ead8;border:1px solid #ffd23a;border-radius:12px;padding:12px;font-size:14px';
        note.innerHTML = 'Your character was loaded from your other device. This device had unsynced progress (' +
          (conflict.localName || 'unnamed') + '), which is backed up. ' +
          '<button id="sync-restore" style="margin-left:8px;padding:6px 10px;border-radius:8px">Restore this device\'s save</button>' +
          '<button id="sync-keep" style="margin-left:8px;padding:6px 10px;border-radius:8px">Keep synced save</button>';
        document.body.append(note);
        note.querySelector('#sync-keep').onclick = function () {
          localStorage.removeItem('shards-sync-conflict');
          localStorage.removeItem('shards-sync-backup');
          note.remove();
        };
        note.querySelector('#sync-restore').onclick = function () {
          try {
            var backup = JSON.parse(localStorage.getItem('shards-sync-backup'));
            backup.t = Date.now();
            if (typeof Play !== 'undefined' && Play.load) { Play.load(backup); Play.save(true); }
            localStorage.removeItem('shards-sync-conflict');
            localStorage.removeItem('shards-sync-backup');
            note.remove();
            if (typeof UI !== 'undefined' && UI.log) UI.log('Restored this device\'s save and synced it.', 'good');
          } catch (e) {}
        };
      }, 2500);
    }
  } catch (e) {}

  window.ShardsSyncUI = { open: open, close: close };
})();
