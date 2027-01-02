// Cross-save for Shards: the game already knows how to share one character
// between devices through window.claude.use('db') + ('user') (see cloud()
// in play.js: newest save wins, "playing elsewhere" takeover prompt, save
// every 40s and on hide/pagehide). This file implements that db/user pair
// on top of the same public MQTT broker as presence/trade/GE, keyed by a
// secret sync code the player enters on both devices. No account, no
// server: the save is encrypted with a key derived from the code and kept
// as a retained MQTT message under a topic that is a hash of the code, so
// only someone with the code can find or read it. Whoever has the code has
// the save, so the UI tells the player to keep it secret.
//
// Conflict safety: before a newer remote save replaces a local save that
// changed since the last sync (or was never synced), the local save is
// backed up (shards-sync-backup) and a notice is left for the UI
// (shards-sync-conflict) so the player can restore it. If the broker
// cannot be reached at boot, get() reports "fromCache" so the game keeps
// playing locally instead of overwriting the remote save blind.
(function () {
  var CODE_KEY = 'shards-sync-code';
  var META_KEY = 'shards-sync-meta';
  var BACKUP_KEY = 'shards-sync-backup';
  var CONFLICT_KEY = 'shards-sync-conflict';
  var SAVE_KEY = 'shards-idle-save';

  // ---- small pure-JS SHA-256 (WebCrypto is not available on file:// in
  // every WebView, and the app must behave exactly like the website) ----
  var K = [0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
  function sha256(bytes) {
    var H = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
    var l = bytes.length, bitLen = l * 8;
    var padded = new Uint8Array(((l + 9 + 63) >> 6) << 6);
    padded.set(bytes); padded[l] = 0x80;
    var dv = new DataView(padded.buffer);
    dv.setUint32(padded.length - 4, bitLen >>> 0);
    dv.setUint32(padded.length - 8, Math.floor(bitLen / 4294967296));
    var w = new Uint32Array(64);
    function rotr(x, n) { return (x >>> n) | (x << (32 - n)); }
    for (var off = 0; off < padded.length; off += 64) {
      var i, t;
      for (i = 0; i < 16; i++) w[i] = dv.getUint32(off + i * 4);
      for (i = 16; i < 64; i++) {
        var s0 = rotr(w[i-15],7) ^ rotr(w[i-15],18) ^ (w[i-15] >>> 3);
        var s1 = rotr(w[i-2],17) ^ rotr(w[i-2],19) ^ (w[i-2] >>> 10);
        w[i] = (w[i-16] + s0 + w[i-7] + s1) | 0;
      }
      var a=H[0],b=H[1],c=H[2],d=H[3],e=H[4],f=H[5],g=H[6],h=H[7];
      for (i = 0; i < 64; i++) {
        var S1 = rotr(e,6) ^ rotr(e,11) ^ rotr(e,25);
        var ch = (e & f) ^ (~e & g);
        var t1 = (h + S1 + ch + K[i] + w[i]) | 0;
        var S0 = rotr(a,2) ^ rotr(a,13) ^ rotr(a,22);
        var maj = (a & b) ^ (a & c) ^ (b & c);
        var t2 = (S0 + maj) | 0;
        h=g; g=f; f=e; e=(d+t1)|0; d=c; c=b; b=a; a=(t1+t2)|0;
      }
      H[0]=(H[0]+a)|0; H[1]=(H[1]+b)|0; H[2]=(H[2]+c)|0; H[3]=(H[3]+d)|0;
      H[4]=(H[4]+e)|0; H[5]=(H[5]+f)|0; H[6]=(H[6]+g)|0; H[7]=(H[7]+h)|0;
    }
    var out = new Uint8Array(32), od = new DataView(out.buffer);
    for (var j = 0; j < 8; j++) od.setUint32(j * 4, H[j] >>> 0);
    return out;
  }
  function utf8(s) { return new TextEncoder().encode(s); }
  function hex(bytes) { return Array.from(bytes, function (b) { return b.toString(16).padStart(2, '0'); }).join(''); }
  function hashStr(s) { return hex(sha256(utf8(s))); }

  // ---- ChaCha20 stream cipher + SHA-256 MAC (encrypt-then-MAC) ----
  function chacha(key, nonce, data) {
    var st = new Uint32Array(16);
    st[0]=0x61707865; st[1]=0x3320646e; st[2]=0x79622d32; st[3]=0x6b206574;
    var kd = new DataView(key.buffer, key.byteOffset, 32);
    for (var i = 0; i < 8; i++) st[4+i] = kd.getUint32(i*4, true);
    st[12] = 0;
    var nd = new DataView(nonce.buffer, nonce.byteOffset, 12);
    st[13]=nd.getUint32(0,true); st[14]=nd.getUint32(4,true); st[15]=nd.getUint32(8,true);
    function qr(x,a,b,c,d){
      x[a]=(x[a]+x[b])|0; x[d]^=x[a]; x[d]=(x[d]<<16)|(x[d]>>>16);
      x[c]=(x[c]+x[d])|0; x[b]^=x[c]; x[b]=(x[b]<<12)|(x[b]>>>20);
      x[a]=(x[a]+x[b])|0; x[d]^=x[a]; x[d]=(x[d]<<8)|(x[d]>>>24);
      x[c]=(x[c]+x[d])|0; x[b]^=x[c]; x[b]=(x[b]<<7)|(x[b]>>>25);
    }
    var out = new Uint8Array(data.length);
    for (var off = 0; off < data.length; off += 64) {
      var x = new Uint32Array(st);
      for (var r = 0; r < 10; r++) {
        qr(x,0,4,8,12); qr(x,1,5,9,13); qr(x,2,6,10,14); qr(x,3,7,11,15);
        qr(x,0,5,10,15); qr(x,1,6,11,12); qr(x,2,7,8,13); qr(x,3,4,9,14);
      }
      var block = new Uint8Array(64), bd = new DataView(block.buffer);
      for (var j = 0; j < 16; j++) bd.setUint32(j*4, (x[j] + st[j]) >>> 0, true);
      var n = Math.min(64, data.length - off);
      for (var k2 = 0; k2 < n; k2++) out[off+k2] = data[off+k2] ^ block[k2];
      st[12] = (st[12] + 1) | 0;
    }
    return out;
  }
  function b64(bytes) {
    var s = '';
    for (var i = 0; i < bytes.length; i += 8192) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 8192));
    return btoa(s);
  }
  function unb64(s) {
    var bin = atob(s), out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  function keysFor(code) {
    return {
      topic: 'shards-v1/save/' + hashStr('shards-sync-topic-v1:' + code),
      enc: sha256(utf8('shards-sync-enc-v1:' + code)),
      mac: sha256(utf8('shards-sync-mac-v1:' + code))
    };
  }
  function seal(code, plainObj) {
    var keys = keysFor(code);
    var nonce = new Uint8Array(12);
    (window.crypto || {}).getRandomValues ? crypto.getRandomValues(nonce)
      : nonce.forEach(function (_, i) { nonce[i] = Math.floor(Math.random() * 256); });
    var ct = chacha(keys.enc, nonce, utf8(JSON.stringify(plainObj)));
    var macIn = new Uint8Array(32 + 12 + ct.length);
    macIn.set(keys.mac, 0); macIn.set(nonce, 32); macIn.set(ct, 44);
    return JSON.stringify({ v: 1, n: b64(nonce), c: b64(ct), m: hex(sha256(macIn)) });
  }
  function unseal(code, payload) {
    try {
      var keys = keysFor(code), o = JSON.parse(payload);
      if (!o || o.v !== 1) return null;
      var nonce = unb64(o.n), ct = unb64(o.c);
      var macIn = new Uint8Array(32 + 12 + ct.length);
      macIn.set(keys.mac, 0); macIn.set(nonce, 32); macIn.set(ct, 44);
      if (hex(sha256(macIn)) !== o.m) return null;
      return JSON.parse(new TextDecoder().decode(chacha(keys.enc, nonce, ct)));
    } catch (e) { return null; }
  }

  // ---- sync code handling ----
  function normalize(code) {
    return String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  }
  function pretty(code) {
    var n = normalize(code), parts = [];
    for (var i = 0; i < n.length; i += 4) parts.push(n.slice(i, i + 4));
    return parts.join('-');
  }
  function generate() {
    var alphabet = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', out = '';
    var rnd = new Uint8Array(16);
    if (window.crypto && crypto.getRandomValues) crypto.getRandomValues(rnd);
    else rnd.forEach(function (_, i) { rnd[i] = Math.floor(Math.random() * 256); });
    for (var i = 0; i < 16; i++) out += alphabet[rnd[i] % alphabet.length];
    return pretty(out);
  }
  function getCode() {
    try { return localStorage.getItem(CODE_KEY) || ''; } catch (e) { return ''; }
  }
  function setCode(code) {
    try {
      if (code) localStorage.setItem(CODE_KEY, pretty(code));
      else localStorage.removeItem(CODE_KEY);
      localStorage.removeItem(META_KEY);
    } catch (e) {}
  }
  function meta() {
    try { return JSON.parse(localStorage.getItem(META_KEY)) || {}; } catch (e) { return {}; }
  }
  function setMeta(m) {
    try { localStorage.setItem(META_KEY, JSON.stringify(m)); } catch (e) {}
  }

  // ---- retained save over the shared MQTT connection (ShardsBus raw) ----
  var listeners = [], lastRemote = undefined; // undefined = not heard yet
  var subscribedTopic = null, lastPublished = null;
  function ensureSub(code) {
    var topic = keysFor(normalize(code)).topic;
    if (subscribedTopic === topic) return topic;
    subscribedTopic = topic;
    window.ShardsBus.subscribeTopic(topic, function (payload) {
      if (!payload) { lastRemote = null; return; }
      var data = unseal(normalize(code), payload);
      if (!data) return;
      lastRemote = data;
      if (lastPublished && data.t === lastPublished.t && hashStr(data.json) === lastPublished.hash) return; // our own echo
      listeners.slice().forEach(function (cb) {
        try { cb({ exists: true, data: function () { return data; }, metadata: {} }); } catch (e) {}
      });
    });
    return topic;
  }
  // The broker sends a kept save right after it confirms that we listen. With `empty` a confirmed silence of 2.5 s counts as
  // "nothing there yet" (null): needed to make a new code. Without it silence stays "unknown", so a save is never overwritten blind.
  function waitRemote(code, ms, empty) {
    var topic = ensureSub(code), quiet = 0;
    if (lastRemote !== undefined) return Promise.resolve(lastRemote);
    return new Promise(function (resolve) {
      var done = false;
      var iv = setInterval(function () {
        if (empty && window.ShardsBus.listening(topic) && ++quiet > 16 && lastRemote === undefined) { clearInterval(iv); if (!done) { done = true; resolve(null); } return; }
        if (lastRemote !== undefined) { clearInterval(iv); if (!done) { done = true; resolve(lastRemote); } }
      }, 150);
      setTimeout(function () {
        clearInterval(iv);
        if (!done) { done = true; resolve(undefined); }
      }, ms);
    });
  }
  function publish(code, data) {
    var topic = ensureSub(code);
    window.ShardsBus.publishTopic(topic, seal(normalize(code), data), { retain: true, qos: 1 });
    lastRemote = data;
    lastPublished = { t: data.t, hash: hashStr(data.json) };
    setMeta({ t: data.t, hash: hashStr(data.json), dev: data.dev });
    return Promise.resolve();
  }
  function guardConflict(remote) {
    // A newer remote save is about to replace the local one (game decides).
    // If the local save has progress that was never synced, keep a backup
    // and leave a notice instead of losing it silently.
    try {
      var localJson = localStorage.getItem(SAVE_KEY);
      if (!localJson || !remote || !remote.json || localJson === remote.json) return;
      var local = JSON.parse(localJson);
      if (!local || !local.made) return; // no character here yet
      if (!(remote.t > (local.t || 0))) return;
      var m = meta();
      if (m.hash && m.hash === hashStr(localJson)) return; // local == last synced
      localStorage.setItem(BACKUP_KEY, localJson);
      localStorage.setItem(CONFLICT_KEY, JSON.stringify({
        at: Date.now(), localT: local.t || 0, remoteT: remote.t,
        localName: local.name || '', remoteName: (JSON.parse(remote.json) || {}).name || ''
      }));
    } catch (e) {}
  }

  function docRef() {
    return {
      get: function () {
        var code = getCode();
        if (!code) return Promise.resolve({ exists: false, data: function () { return null; }, metadata: { fromCache: true } });
        return window.ShardsBus.ready().then(function (online) {
          if (!online) return { exists: false, data: function () { return null; }, metadata: { fromCache: true } };
          return waitRemote(code, 8000).then(function (remote) {
            if (remote === undefined) {
              // Connected but no retained save heard within 3s. The UI
              // verifies a code with peek() before storing it and marks it
              // verified; only then may the game create the first remote
              // save. Otherwise report fromCache so we never overwrite a
              // save we have not seen; the player can retry with Sync now.
              var verified = false;
              try { verified = localStorage.getItem('shards-sync-verified') === hashStr(normalize(code)); } catch (e) {}
              if (verified && !meta().t) return { exists: false, data: function () { return null; }, metadata: {} };
              return { exists: false, data: function () { return null; }, metadata: { fromCache: true } };
            }
            if (remote === null) return { exists: false, data: function () { return null; }, metadata: {} };
            guardConflict(remote);
            return { exists: true, data: function () { return remote; }, metadata: {} };
          });
        });
      },
      set: function (data) {
        var code = getCode();
        if (!code) return Promise.reject(new Error('no sync code'));
        return publish(code, data);
      },
      onSnapshot: function (cb, errCb) {
        listeners.push(cb);
        var code = getCode();
        if (code) ensureSub(code);
        return function () { listeners = listeners.filter(function (f) { return f !== cb; }); };
      }
    };
  }

  window.ShardsSync = {
    generate: generate, pretty: pretty, normalize: normalize,
    getCode: getCode, setCode: setCode,
    status: function () {
      var code = getCode(), m = meta();
      return { code: code, lastSyncT: m.t || 0, online: window.ShardsBus.connected() };
    },
    // Push the current local save right now (used by "Sync now").
    pushNow: function () {
      var code = getCode();
      if (!code) return Promise.reject(new Error('no sync code'));
      if (typeof Play !== 'undefined' && Play.save) Play.save(true);
      var json = null;
      try { json = localStorage.getItem(SAVE_KEY); } catch (e) {}
      if (!json) return Promise.reject(new Error('no save yet'));
      var t = 0;
      try { t = JSON.parse(json).t || Date.now(); } catch (e) { t = Date.now(); }
      return window.ShardsBus.ready().then(function (online) {
        if (!online) throw new Error('offline');
        return publish(code, { dev: 'sync-ui', t: t, json: json });
      });
    },
    // Peek at the remote save for a code without adopting it yet.
    peek: function (code) {
      lastRemote = undefined; subscribedTopic = null;
      return window.ShardsBus.ready().then(function (online) {
        if (!online) return undefined;
        return waitRemote(code, 8000, true);
      });
    },
    _test: { sha256: sha256, chacha: chacha, seal: seal, unseal: unseal, hashStr: hashStr, keysFor: keysFor, guardConflict: guardConflict }
  };

  // Hook into the shim's claude.use: db/user now resolve to the sync-code
  // save when a code is set, and to null (local only) when it is not.
  var prevUse = window.claude && window.claude.use;
  window.claude = window.claude || {};
  window.claude.use = function (what) {
    if (window.ShardsOnline === false) return Promise.resolve(null);
    if (what === 'user') {
      var code = getCode();
      if (!code) return Promise.resolve(null);
      return Promise.resolve({ id: function () { return Promise.resolve(hashStr('shards-sync-user-v1:' + normalize(code)).slice(0, 24)); } });
    }
    if (what === 'db') {
      if (!getCode()) return Promise.resolve(null);
      return Promise.resolve({ doc: function () { return docRef(); } });
    }
    return prevUse ? prevUse(what) : Promise.resolve(null);
  };
})();
