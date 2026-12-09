/* KKCrew Out Of Office: fastest-finger game. One page, two modes: player (default) and host (?host). */
(function () {
  'use strict';
  var CFG = window.KK_CONFIG || {};
  var GID = CFG.gameId || 'ooo2026';
  /* ?room=name opens a separate rehearsal room, so testing never touches the party room */
  var ROOM = (/[?&]room=([a-z0-9]{3,20})\b/.exec(location.search) || [])[1]; if (ROOM) GID = 'test-' + ROOM;
  var TS = { __ts: 1 };
  var ANSWER_MS = 10000, COUNT_MS = 4500, LOCK_MS = 2000;
  var IS_HOST_URL = /[?&]host\b/.test(location.search);

  var ROUNDS = [
    { sponsor: 'VisitBrisbane', campaign: 'Journey Through Brisbane with KKday x LOJEL', prize: '1x BYARTISANS Lone Pine Gin (700ml)', worth: 'A$105',
      img: ['img/prize-gin.jpg'], q: [['Name 3 animals', 'y'], ['you can see at', 'y'], ['Lone Pine Koala Sanctuary!', 'y']], reel: 'DY1xuqbzsOz', by: '@pale.nerves', embed: true, video: 'video/r1-brisbane' },
    { sponsor: 'Korea Tourism Organization', campaign: 'Busan & Beyond', prize: '2x Oceanarium + Snorkelling Experience', worth: 'S$218',
      img: ['img/prize-kto-jelly.jpg', 'img/prize-kto-snorkel.jpg'], q: [['How many cities did we', 'y'], ['visit in Korea?', 'y'], ['Name at least 3!', 'y']], reel: 'DfE_fJ9q2Q1', by: '@jaegentan', embed: false },
    { sponsor: 'Tourism Authority of Thailand', campaign: 'How to Make Millions of Memories with Grandma', prize: '2N Stay at 5-Star The Salil Hotel Riverside Bangkok', worth: 'US$400',
      img: ['img/prize-salil.jpg'], q: [['Grandma', 'w'], ['counted in Thai!', 'w'], ['How do you say', 'y'], ['1, 2, 3, 4 in Thai?', 'y']], reel: 'DcvdV_RzPiG', by: '@iaanthioo', embed: true, video: 'video/r3-thailand' },
    { sponsor: 'EVA Air', campaign: 'Taiwan Summer Secrets: Meet Me in Taiwan', prize: '2x Economy return air tickets to Taiwan', worth: 'S$1,000',
      img: ['img/prize-eva.jpg'], q: [['Ok…', 'y'], ['So how do you get to', 'y'], ['Green Island?', 'y']], reel: 'Dcsih1MvKHP', by: '@thecassiefeed', embed: true, video: 'video/r4-taiwan' }
  ];
  var PARTNERS = [['sp-thailand.png', 'Amazing Thailand'], ['sp-kto.png', 'Korea Tourism Organization'], ['sp-eva.png', 'EVA Air'], ['sp-brisbane.png', 'Brisbane Australia'],
    ['sp-taiwan.png', 'Taiwan Waves of Wonder'], ['sp-aperol.png', 'Aperol Spritz'], ['sp-innisfree.png', 'innisfree', 'wide']];

  var app = document.getElementById('app');
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

  /* ================= data stores ================= */
  function LocalStore() {
    var KEY = 'kkdemo:' + GID, bc = ('BroadcastChannel' in window) ? new BroadcastChannel(KEY) : null, subs = [];
    var uid; try { uid = sessionStorage.getItem('kkuid'); if (!uid) { uid = 'p' + Math.random().toString(36).slice(2, 10); sessionStorage.setItem('kkuid', uid); } } catch (e) { uid = 'p' + Math.random().toString(36).slice(2, 10); }
    function read() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
    function get(t, path) { return path.split('/').filter(Boolean).reduce(function (o, k) { return o == null ? undefined : o[k]; }, t); }
    function stamp(v) { if (v === TS) return Date.now(); if (v && typeof v === 'object') { var o = {}; for (var k in v) o[k] = stamp(v[k]); return o; } return v; }
    function put(t, path, val) {
      var ks = path.split('/').filter(Boolean), o = t;
      for (var i = 0; i < ks.length - 1; i++) { if (typeof o[ks[i]] !== 'object' || o[ks[i]] === null) o[ks[i]] = {}; o = o[ks[i]]; }
      if (val === null || val === undefined) delete o[ks[ks.length - 1]]; else o[ks[ks.length - 1]] = stamp(val);
    }
    function write(path, val) { var t = read(); put(t, path, val); localStorage.setItem(KEY, JSON.stringify(t)); }
    function fire() { var t = read(); subs.slice().forEach(function (s) { var v = get(t, s.path); v = v == null ? null : v; var j = JSON.stringify(v); if (j !== s.last) { s.last = j; s.cb(v); } }); }
    function commit() { fire(); if (bc) bc.postMessage(1); }
    if (bc) bc.onmessage = fire;
    window.addEventListener('storage', function (e) { if (e.key === KEY) fire(); });
    return {
      demo: true, uid: uid, now: function () { return Date.now(); }, onConn: function (cb) { cb(true); },
      set: function (p, v) { write(p, v); commit(); return Promise.resolve(); },
      update: function (p, o) { var t = read(); for (var k in o) put(t, p + '/' + k, o[k]); localStorage.setItem(KEY, JSON.stringify(t)); commit(); return Promise.resolve(); },
      create: function (p, v) { if (get(read(), p) != null) return Promise.reject(new Error('exists')); write(p, v); commit(); return Promise.resolve(); },
      on: function (p, cb) { var s = { path: p, cb: cb, last: undefined }; subs.push(s); setTimeout(function () { var v = get(read(), p); v = v == null ? null : v; s.last = JSON.stringify(v); cb(v); }, 0); return function () { var i = subs.indexOf(s); if (i >= 0) subs.splice(i, 1); }; },
      presence: function (p) { write(p + '/online', true); commit(); window.addEventListener('pagehide', function () { if (get(read(), p + '/name')) { write(p + '/online', false); if (bc) bc.postMessage(1); } }); }
    };
  }

  function loadScript(src) { return new Promise(function (res, rej) { var s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = function () { rej(new Error('load ' + src)); }; document.head.appendChild(s); }); }
  function FirebaseStore() {
    var V = 'https://www.gstatic.com/firebasejs/10.12.5/';
    return loadScript(V + 'firebase-app-compat.js').then(function () { return Promise.all([loadScript(V + 'firebase-auth-compat.js'), loadScript(V + 'firebase-database-compat.js')]); }).then(function () {
      var fb = window.firebase; fb.initializeApp(CFG.firebase);
      var db = fb.database(), base = 'games/' + GID + '/', offset = 0, connected = false, connCbs = [];
      db.ref('.info/serverTimeOffset').on('value', function (s) { offset = s.val() || 0; });
      db.ref('.info/connected').on('value', function (s) { connected = !!s.val(); connCbs.forEach(function (c) { c(connected); }); });
      function conv(v) { if (v === TS) return fb.database.ServerValue.TIMESTAMP; if (v && typeof v === 'object') { var o = {}; for (var k in v) o[k] = conv(v[k]); return o; } return v; }
      return fb.auth().signInAnonymously().then(function (cred) {
        return {
          demo: false, uid: cred.user.uid, now: function () { return Date.now() + offset; }, onConn: function (cb) { connCbs.push(cb); cb(connected); },
          set: function (p, v) { return db.ref(base + p).set(conv(v)); },
          update: function (p, o) { return db.ref(base + p).update(conv(o)); },
          create: function (p, v) { return db.ref(base + p).set(conv(v)); },
          on: function (p, cb) { var r = db.ref(base + p), h = r.on('value', function (s) { cb(s.val()); }); return function () { r.off('value', h); }; },
          presence: function (p) { db.ref('.info/connected').on('value', function (s) { if (s.val()) { var r = db.ref(base + p + '/online'); r.onDisconnect().set(false); r.set(true); } }); }
        };
      });
    });
  }

  /* ================= state ================= */
  var store, uid;
  var S = { state: null, players: null, winners: null, buzz: {}, host: false, name: lsGet('kkname') || '', lockUntil: 0, pending: -1, ready: '', loaded: { s: 0, p: 0, w: 0 } };
  var buzzOff = null, buzzEpoch = -1, curKey = '', lastCd = null, upKey = '', wonKey = '';

  function st() { var s = S.state || {}; if (!s.phase) s.phase = 'lobby'; s.round = Math.min(ROUNDS.length - 1, Math.max(0, +s.round || 0)); s.epoch = +s.epoch || 0; return s; }
  function players() { var out = [], P = S.players || {}; for (var id in P) if (P[id] && P[id].name) out.push({ id: id, name: P[id].name, online: P[id].online !== false, ready: P[id].ready, at: P[id].at || 0 }); out.sort(function (a, b) { return a.at - b.at; }); return out; }
  function winnerOf(r) { var w = (S.winners || {})['r' + r]; return w && w.pid ? w : null; }
  function winnerIds() { var o = {}, W = S.winners || {}; for (var k in W) if (W[k] && W[k].pid) o[W[k].pid] = 1; return o; }
  function ranking() { var out = [], B = S.buzz || {}; for (var id in B) if (B[id] && B[id].t) out.push({ id: id, name: B[id].n, t: B[id].t }); out.sort(function (a, b) { return a.t - b.t || (a.id < b.id ? -1 : 1); }); return out; }
  function queue() { var w = st().wrong || {}; return ranking().filter(function (r) { return !w[r.id]; }); }
  function joined() { return !!(S.players && S.players[uid] && S.players[uid].name); }
  function secs(ms) { return (Math.max(0, ms) / 1000).toFixed(2) + 's'; }

  /* ================= sound, haptics, wake lock, confetti ================= */
  var actx = null;
  function audioInit() { try { if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === 'suspended') actx.resume(); } catch (e) {} }
  function beep(f, d, type, vol, when) { if (!actx) return; try { var o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime + (when || 0); o.type = type || 'sine'; o.frequency.value = f; g.gain.setValueAtTime(vol || 0.18, t); g.gain.exponentialRampToValueAtTime(0.001, t + d); o.connect(g); g.connect(actx.destination); o.start(t); o.stop(t + d + 0.02); } catch (e) {} }
  function fanfare() { [523, 659, 784, 1047].forEach(function (f, i) { beep(f, 0.28, 'triangle', 0.2, i * 0.13); }); }
  function vib(p) { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) {} }
  var wl = null;
  function wake() { try { if (navigator.wakeLock && document.visibilityState === 'visible') navigator.wakeLock.request('screen').then(function (l) { wl = l; }).catch(function () {}); } catch (e) {} }
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible' && (joined() || S.host)) wake(); });
  function confetti() {
    var c = document.getElementById('confetti'), x = c.getContext('2d'), W = c.width = innerWidth, H = c.height = innerHeight, cols = ['#FBDD59', '#ffffff', '#111111', '#EE2D2A', '#2ACECF', '#FFF3D6'], ps = [], t0 = performance.now();
    for (var i = 0; i < 140; i++) ps.push({ x: Math.random() * W, y: -20 - Math.random() * H * 0.6, vx: (Math.random() - 0.5) * 3, vy: 2 + Math.random() * 4, s: 6 + Math.random() * 8, r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.3, c: cols[i % cols.length] });
    (function frame(t) { x.clearRect(0, 0, W, H); ps.forEach(function (p) { p.x += p.vx; p.y += p.vy; p.r += p.vr; x.save(); x.translate(p.x, p.y); x.rotate(p.r); x.fillStyle = p.c; x.fillRect(-p.s / 2, -p.s / 3, p.s, p.s * 0.66); x.restore(); }); if (t - t0 < 4200) requestAnimationFrame(frame); else x.clearRect(0, 0, W, H); })(t0);
  }

  /* ================= shared html ================= */
  function logo(sm) { return '<img class="logo' + (sm ? ' sm' : '') + '" src="img/kkcrew-ooo.webp" alt="KKCrew Out Of Office" width="1000" height="442">'; }
  function qPanel(r, compact) { var R = ROUNDS[r]; return '<section class="qpanel' + (compact ? ' compact' : '') + '"><div class="q">QUESTION:</div><div class="qt">' + R.q.map(function (l) { return '<span class="hl ' + (l[1] === 'w' ? 'w' : '') + '">' + esc(l[0]) + '</span>'; }).join('<br>') + '</div></section>'; }
  function prizeCard(r, label) {
    var R = ROUNDS[r];
    return '<article class="card prize"><span class="pill tab">' + esc(label) + '</span><div class="ph' + (R.img.length > 1 ? ' two' : '') + '">' + R.img.map(function (s) { return '<img src="' + s + '" alt="" loading="lazy">'; }).join('') + '</div>' +
      '<div class="body"><h3>' + esc(R.prize) + '</h3><span class="worth">Worth ' + esc(R.worth) + '</span></div><div class="by"><b>' + esc(R.campaign) + '</b><span>' + esc(R.sponsor) + '</span></div></article>';
  }
  function partnersCard() { return '<section class="card"><div class="sect">With thanks to our partners</div><div class="partners">' + PARTNERS.map(function (p) { return '<img src="img/' + p[0] + '" alt="' + esc(p[1]) + '"' + (p[2] ? ' class="wide"' : '') + ' loading="lazy">'; }).join('') + '</div></section>'; }
  function rankRows(limit) {
    var rk = ranking(), w = st().wrong || {}, goAt = st().goAt || 0, rows = [], meIdx = -1;
    rk.forEach(function (r, i) { if (r.id === uid) meIdx = i; });
    rk.forEach(function (r, i) { if (i < limit || i === meIdx) rows.push('<div class="row' + (i === 0 ? ' first' : '') + (r.id === uid ? ' me' : '') + (w[r.id] ? ' out' : '') + '"><span class="n">' + (i + 1) + '</span><span class="nm">' + esc(r.name) + '</span><span class="t">' + secs(r.t - goAt) + '</span></div>'); });
    return rows.length ? rows.join('') : '<div class="empty">Waiting for the first buzz…</div>';
  }
  function setHTML(el, html) { if (el && el.__h !== html) { el.innerHTML = html; el.__h = html; } }
  function screen(key, build) { if (curKey !== key) { curKey = key; document.body.classList.remove('up'); app.className = ''; app.innerHTML = build(); window.scrollTo(0, 0); return true; } return false; }

  /* ================= player screens ================= */
  function coverScreen() {
    var isIn = joined();
    screen('cover:' + isIn, function () {
      var top = isIn
        ? '<section class="card join in"><h2>You\'re in, <span id="me-name"></span>!</h2><p style="margin:6px 0 0">Keep this page open. The game starts when the host says go.</p><div class="wait"><span class="dot pulse"></span><span id="count"></span></div></section>'
        : '<section class="card join"><h2>Join the game</h2><p>Enter your name so we can call you up when you buzz first.</p><form id="joinf" autocomplete="off"><input class="field" id="namef" maxlength="18" placeholder="Your name" enterkeyhint="go" autocapitalize="words"><button class="btn" type="submit">I\'m in</button><div class="err" id="joinerr"></div></form></section>';
      return logo() + '<div class="kicker">KKday KKCrew Out Of Office</div><h1 class="title">Grand Prizes</h1><p class="lede">Four rounds. Four prizes.<br>Fastest finger answers first.</p>' + top +
        '<div class="prizes">' + ROUNDS.map(function (R, i) { return prizeCard(i, 'Round ' + (i + 1)); }).join('') + '</div>' +
        '<section class="card" style="margin-top:8px"><div class="sect">How to play</div><ul class="steps"><li>Watch the reel. The answer is in the video.</li><li>When the countdown hits zero, smash the red button.</li><li>Fastest finger answers out loud. Get it wrong and it passes to the next fastest.</li><li>One prize per person, so everyone has a shot.</li></ul></section>' +
        partnersCard() + '<p class="foot">KKCrew End of Year Party 2026 · Padel by the Pool</p>';
    });
    if (isIn) { var n = document.getElementById('me-name'); if (n) n.textContent = S.players[uid].name; var c = document.getElementById('count'); if (c) { var on = players().filter(function (p) { return p.online; }).length; c.textContent = on + (on === 1 ? ' player' : ' players') + ' in the room'; } }
    else { var f = document.getElementById('namef'); if (f && !f.value && S.name && !f.__set) { f.value = S.name; f.__set = 1; } }
  }

  function watchScreen() {
    var s = st(), r = s.round, R = ROUNDS[r], won = winnerIds()[uid];
    screen('watch:' + r + ':' + s.epoch, function () {
      var link = 'https://www.instagram.com/reel/' + R.reel + '/';
      var media = R.video
        ? '<div class="frame vid"><video id="reelv" src="' + R.video + '.mp4?v=5" poster="' + R.video + '.jpg?v=5" controls playsinline webkit-playsinline preload="metadata" controlslist="nodownload noplaybackrate" disablepictureinpicture></video></div><p class="note">Tap the video to play. Turn your sound on.</p><div id="reelfb" hidden><p class="note">The video is not loading here. Watch it on Instagram, then come back to this page.</p><a class="btn sm" href="' + link + '" target="_blank" rel="noopener">Watch on Instagram</a></div>'
        : R.embed
        ? '<div class="frame"><iframe src="https://www.instagram.com/p/' + R.reel + '/embed/" title="Instagram reel" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen scrolling="no"></iframe></div><a class="btn white sm" href="' + link + '" target="_blank" rel="noopener">Not playing? Open in Instagram</a>'
        : '<a class="frame poster" href="' + link + '" target="_blank" rel="noopener"><img src="' + R.img[R.img.length - 1] + '" alt=""><i></i></a><p class="note">This reel plays in Instagram. Watch it there, then come back to this page.</p><a class="btn sm" href="' + link + '" target="_blank" rel="noopener">Watch on Instagram</a>';
      return '<div class="topbar">' + logo(true) + '<span class="pill">Round ' + (r + 1) + ' of ' + ROUNDS.length + '</span></div>' +
        '<section class="card mini"><img src="' + R.img[0] + '" alt=""><div><b>' + esc(R.prize) + '</b><span>Worth ' + esc(R.worth) + ' · ' + esc(R.sponsor) + '</span></div></section>' +
        '<section class="card reel"><span class="pill step">Step 1 · Watch</span><h3>Watch this reel first</h3><div class="who">The question comes right after, so watch closely.<br>' + esc(R.campaign) + ' · ' + esc(R.by) + '</div>' + media + '</section>' +
        '<div class="dock" id="dock"></div>';
    });
    var key = 'r' + r + 'e' + s.epoch, isReady = S.ready === key || (S.players[uid] && S.players[uid].ready === key);
    document.getElementById('dock').classList.toggle('static', !!(won || isReady));
    setHTML(document.getElementById('dock'), won ? '<div class="ok">You already have a prize<small>Sit back and cheer the others on.</small></div>'
      : isReady ? '<div class="ok">Nice. Question coming up<small>It appears here as soon as the host shows it.</small></div>'
      : '<button class="btn" data-act="ready">I\'ve watched it</button>');
  }

  /* question page: shown only after the host reveals it */
  function questionScreen() {
    var s = st(), r = s.round, R = ROUNDS[r], won = winnerIds()[uid];
    screen('question:' + r + ':' + s.epoch, function () {
      return '<div class="topbar">' + logo(true) + '<span class="pill">Round ' + (r + 1) + ' of ' + ROUNDS.length + '</span></div>' +
        '<section class="card mini"><img src="' + R.img[0] + '" alt=""><div><b>' + esc(R.prize) + '</b><span>Worth ' + esc(R.worth) + ' · ' + esc(R.sponsor) + '</span></div></section>' +
        '<div class="stepline"><span class="pill step">Step 2 · The question</span></div>' + qPanel(r) +
        '<section class="card qnext"><b>' + (won ? 'You already have a prize' : 'Know the answer?') + '</b><span>' + (won ? 'Sit back and cheer the others on.' : 'Keep it to yourself. The red buzzer opens next, and the fastest finger answers first.') + '</span></section>';
    });
  }

  function buzzScreen() {
    var s = st(), r = s.round;
    screen('buzz:' + s.epoch, function () {
      lastCd = null;
      return '<div class="topbar">' + logo(true) + '<span class="pill">' + (s.practice ? 'Practice round' : 'Round ' + (r + 1) + ' of ' + ROUNDS.length) + '</span></div>' +
        (s.practice ? '' : qPanel(r, true)) + '<div id="bz" style="display:contents"></div>';
    });
    updateBuzz();
  }
  function updateBuzz() {
    var s = st(); if (s.phase !== 'buzz') return; var box = document.getElementById('bz'); if (!box) return;
    var now = store.now(), toGo = (s.goAt || 0) - now, rk = ranking(), q = queue(), mine = null;
    rk.forEach(function (x, i) { if (x.id === uid) mine = { i: i, t: x.t }; });
    var buzzed = !!mine || S.pending === s.epoch, amWinner = !s.practice && winnerIds()[uid], amWrong = (s.wrong || {})[uid];
    var ans = (s.practice || toGo > 0) ? null : q[0], mode = (ans && ans.id === uid) ? 'up' : (amWinner || amWrong || buzzed) ? 'wait' : 'stage';
    if (box.dataset.mode !== mode) {
      box.dataset.mode = mode; document.body.classList.toggle('up', mode === 'up');
      if (mode === 'stage') box.innerHTML = '<div class="stage"><div class="hint big" id="hint"></div><button class="buzzer off" id="buzzer" aria-label="Buzz"></button><div class="hint" id="hint2"></div></div>';
      else if (mode === 'up') box.innerHTML = '<div class="upbox"><div class="k">Fastest finger</div><div class="h">You\'re up!</div><div class="s">Say your answer out loud</div><div class="bar"><i id="tb"></i></div></div>';
      else box.innerHTML = '<div id="ansbox"></div><section class="card you" id="youbox"></section><section class="card rank" id="rk"></section>';
    }
    var cd = toGo > 3000 ? 'wait' : toGo > 0 ? String(Math.ceil(toGo / 1000)) : 'go';
    if (lastCd !== cd) { if (cd === 'go') { if (lastCd !== null) beep(1040, 0.4, 'square', 0.16); } else if (cd !== 'wait') beep(520, 0.12, 'square', 0.12); lastCd = cd; }
    if (mode === 'stage') {
      var b = document.getElementById('buzzer'), locked = toGo <= 0 && Date.now() < S.lockUntil, label = cd === 'go' ? 'BUZZ' : cd === 'wait' ? '' : cd;
      if (b.textContent !== label) { b.textContent = label; if (cd !== 'go' && cd !== 'wait') { b.classList.remove('tick'); void b.offsetWidth; b.classList.add('tick'); } }
      b.classList.toggle('off', cd !== 'go'); b.classList.toggle('locked', locked);
      var h1 = cd === 'go' ? 'Go! Go! Go!' : 'Get ready…', h2 = locked ? 'Too early! Locked for 2 seconds' : cd === 'go' ? 'Smash the button' : (S.lockUntil > Date.now() ? 'Too early! You will be locked for 2 seconds' : 'Do not tap before it turns red');
      var e1 = document.getElementById('hint'), e2 = document.getElementById('hint2'); if (e1.textContent !== h1) e1.textContent = h1; if (e2.textContent !== h2) e2.textContent = h2;
    }
    if (mode === 'up') { var k = s.epoch + ':' + Object.keys(s.wrong || {}).length; if (upKey !== k) { upKey = k; vib([200, 80, 200]); fanfare(); } timerBar(ans, s, now); }
    if (mode === 'wait') {
      var you = document.getElementById('youbox'), html;
      if (amWinner) html = '<div class="lbl">Spectator mode</div><div class="sub" style="margin-top:0">You already have a prize. Cheer them on.</div>';
      else if (amWrong) html = '<div class="lbl">So close</div><div class="sub" style="margin-top:0">Not quite. It passes to the next fastest finger.</div>';
      else if (mine) html = '<div class="lbl">Your time</div><div class="big">' + secs(mine.t - s.goAt) + '</div><div class="sub">You are number ' + (mine.i + 1) + ' on the buzzer</div>';
      else html = '<div class="lbl">Buzzed</div><div class="sub" style="margin-top:0">Locking in your time…</div>';
      setHTML(you, html);
      setHTML(document.getElementById('rk'), rankRows(5));
      var ab = document.getElementById('ansbox');
      if (toGo > 0) setHTML(ab, '<div class="ans"><div class="lbl">Buzzer opens in</div><div class="nm">' + Math.ceil(toGo / 1000) + '</div></div>');
      else if (s.practice) setHTML(ab, '<div class="ans"><div class="lbl">Practice round</div><div class="nm" style="font-size:20px">No prize on this one. Just warming up.</div></div>');
      else if (ans) { setHTML(ab, '<div class="ans"><div class="lbl">Answering now</div><div class="nm">' + esc(ans.name) + '</div><div class="bar"><i id="tb"></i></div></div>'); timerBar(ans, s, now); }
      else setHTML(ab, rk.length ? '<div class="ans"><div class="lbl">Still open</div><div class="nm" style="font-size:20px">Nobody left in the queue</div></div>' : '');
    }
  }
  function timerBar(ans, s, now) { var tb = document.getElementById('tb'); if (!tb || !ans) return; var start = Math.max(ans.t, s.ansAt || 0), f = Math.max(0, 1 - (now - start) / ANSWER_MS); tb.style.transform = 'scaleX(' + f.toFixed(3) + ')'; }

  function wonScreen() {
    var s = st(), r = s.round, w = winnerOf(r), me = w && w.pid === uid, R = ROUNDS[r];
    if (!w) return;
    if (screen('won:' + r + ':' + w.pid, function () {
      return '<div class="topbar">' + logo(true) + '<span class="pill">Round ' + (r + 1) + ' of ' + ROUNDS.length + '</span></div>' +
        '<section class="card win"><span class="pill tab">' + (me ? 'You won!' : 'Winner') + '</span><div class="lbl">' + (me ? 'Congratulations' : 'Give it up for') + '</div><div class="nm" id="wn"></div><div class="sub">' + (me ? 'Collect your prize from the KKday team.' : 'Fastest finger and the right answer.') + '</div></section>' +
        '<div style="margin-top:14px">' + prizeCard(r, 'The prize') + '</div><p class="foot">Thank you, ' + esc(R.sponsor) + '</p>';
    })) { document.getElementById('wn').textContent = w.name; if (wonKey !== r + w.pid) { wonKey = r + w.pid; confetti(); fanfare(); if (me) vib([120, 60, 120, 60, 300]); } }
  }
  function finalScreen() {
    screen('final', function () {
      setTimeout(confetti, 200);
      return logo() + '<div class="kicker">KKCrew Out Of Office</div><h1 class="title">Our winners</h1><div class="finals" id="fin"></div>' + partnersCard() + '<p class="foot">Thank you for playing. Have a great party!</p>';
    });
    setHTML(document.getElementById('fin'), ROUNDS.map(function (R, i) { var w = winnerOf(i); return '<section class="card frow"><img src="' + R.img[0] + '" alt=""><div><b>' + esc(w ? w.name : 'Not awarded') + '</b><span>' + esc(R.prize) + ' · ' + esc(R.worth) + '</span></div></section>'; }).join(''));
  }

  document.addEventListener('error', function (e) { if (e.target && e.target.id === 'reelv') { var f = document.getElementById('reelfb'); if (f) f.hidden = false; } }, true);
  document.addEventListener('ended', function (e) { if (e.target && e.target.id === 'reelv') { var b = document.querySelector('[data-act="ready"]'); if (b) b.click(); } }, true);
  function render() {
    if (IS_HOST_URL && !S.host) return;
    if (S.host) return renderHost();
    if (!S.loaded.s || !S.loaded.p || !S.loaded.w) return;
    if (!joined()) return coverScreen();
    var p = st().phase;
    if (p === 'watch') watchScreen(); else if (p === 'question') questionScreen(); else if (p === 'buzz') buzzScreen(); else if (p === 'won' && winnerOf(st().round)) wonScreen(); else if (p === 'final') finalScreen(); else coverScreen();
  }

  /* ================= player actions ================= */
  function join(raw) {
    var name = String(raw || '').replace(/\s+/g, ' ').trim().slice(0, 18), err = document.getElementById('joinerr');
    if (!name) { if (err) err.textContent = 'Enter your name first'; return; }
    var taken = players().some(function (p) { return p.id !== uid && p.name.toLowerCase() === name.toLowerCase(); });
    if (taken) { if (err) err.textContent = 'That name is taken. Add an initial.'; return; }
    S.name = name; lsSet('kkname', name); audioInit(); wake();
    store.update('players/' + uid, { name: name, at: TS, online: true }).catch(function () { if (err) err.textContent = 'Could not join. Check your connection and try again.'; });
  }
  function pressBuzz() {
    var s = st(); if (s.phase !== 'buzz' || !joined()) return; audioInit();
    var toGo = (s.goAt || 0) - store.now();
    if (toGo > 0) { S.lockUntil = Date.now() + toGo + LOCK_MS; vib(40); var b0 = document.getElementById('buzzer'); if (b0) { b0.classList.remove('shake'); void b0.offsetWidth; b0.classList.add('shake'); } updateBuzz(); return; }
    if (Date.now() < S.lockUntil || S.pending === s.epoch) return;
    S.pending = s.epoch; beep(180, 0.25, 'sawtooth', 0.22); vib(70);
    store.create('buzz/e' + s.epoch + '/' + uid, { t: TS, n: S.name || (S.players[uid] && S.players[uid].name) || 'Player' }).catch(function () {});
    updateBuzz();
  }

  app.addEventListener('submit', function (e) { e.preventDefault(); if (e.target.id === 'joinf') join(document.getElementById('namef').value); if (e.target.id === 'pinf') claimHost(document.getElementById('pin').value); });
  app.addEventListener('pointerdown', function (e) {
    audioInit();
    if (e.target.closest && e.target.closest('#buzzer')) { e.preventDefault(); pressBuzz(); }
  });
  app.addEventListener('click', function (e) {
    var t = e.target.closest ? e.target.closest('[data-act]') : null; if (!t) return; var a = t.dataset.act;
    if (a === 'ready') { var s = st(), k = 'r' + s.round + 'e' + s.epoch; S.ready = k; store.update('players/' + uid, { ready: k }); audioInit(); wake(); render(); return; }
    if (S.host) hostAct(a, t.dataset);
  });

  /* ================= host console ================= */
  var KEY = null;
  function claimHost(pin, auto) {
    pin = String(pin || '').replace(/\D/g, ''); var err = document.getElementById('pinerr'); if (!pin) return;
    if (err) err.textContent = 'Checking…';
    store.set('hosts/' + uid, pin).then(function () { lsSet('kkhostpin', pin); S.host = true; curKey = ''; wake(); loadScript('host-key.js').then(function () { KEY = window.KK_KEY || null; render(); }).catch(function () {}); render(); })
      .catch(function (er) { var denied = /permission/i.test(String((er && (er.code || er.message)) || 'permission')); if (denied) { try { localStorage.removeItem('kkhostpin'); } catch (x) {} } if (!document.getElementById('pinf')) { curKey = 'gate'; hostGate(); } var e2 = document.getElementById('pinerr'); if (e2) e2.textContent = auto ? '' : (denied ? 'That PIN was not accepted. It is the 6 digit host PIN.' : 'Could not reach the game. Check your signal and try again.'); });
  }
  function hostGate() { app.innerHTML = logo() + '<section class="card join" style="margin-top:10px"><h2>Host console</h2><p>Enter the host PIN to run the game from this phone.</p><form id="pinf" autocomplete="off"><input class="field" id="pin" inputmode="numeric" placeholder="Host PIN"><button class="btn" type="submit">Open console</button><div class="err" id="pinerr"></div></form></section>'; }
  function up(o) { return store.update('state', o); }
  function hostAct(a, d) {
    var s = st(), e = (s.epoch || 0) + 1, now = store.now(), q = queue();
    if (a === 'practice') up({ phase: 'buzz', practice: true, epoch: e, goAt: now + COUNT_MS, wrong: null, ansAt: 0 });
    else if (a === 'lobby') up({ phase: 'lobby', practice: false, epoch: e, wrong: null });
    else if (a === 'round') up({ phase: 'watch', round: +d.r, practice: false, epoch: e, goAt: 0, wrong: null, ansAt: 0 });
    else if (a === 'question') up({ phase: 'question', practice: false, goAt: 0, wrong: null, ansAt: 0 });
    else if (a === 'count') up({ phase: 'buzz', practice: false, epoch: e, goAt: now + COUNT_MS, ansAt: 0 });
    else if (a === 'wrong' && q[0]) { var o = { ansAt: now }; o['wrong/' + q[0].id] = true; up(o); }
    else if (a === 'correct' && q[0]) store.set('winners/r' + s.round, { pid: q[0].id, name: q[0].name }).then(function () { up({ phase: 'won' }); });
    else if (a === 'unwin') store.set('winners/r' + s.round, null).then(function () { up({ phase: 'question', epoch: e, wrong: null, goAt: 0 }); });
    else if (a === 'final') up({ phase: 'final' });
    else if (a === 'kick') { if (confirm('Remove ' + d.n + ' from the game?')) store.set('players/' + d.id, null); }
    else if (a === 'reset') { if (confirm('Reset the whole game? Winners and rounds are cleared. Players stay in.')) { store.set('winners', null); store.set('buzz', null); store.set('state', { phase: 'lobby', round: 0, epoch: e, practice: false }); } }
  }
  function renderHost() {
    if (!S.loaded.s || !S.loaded.p || !S.loaded.w) return;
    if (curKey !== 'host') {
      curKey = 'host'; document.body.classList.remove('up'); app.className = 'host';
      app.innerHTML = '<div class="topbar">' + logo(true) + '<span class="pill">Host</span></div><section class="card" id="h-main"></section><div id="h-rank"></div>' +
        '<section class="card"><details open><summary id="h-psum"></summary><div class="plist" id="h-pl" style="margin-top:12px"></div></details></section>' +
        '<section class="card"><details><summary>Reset</summary><div class="acts"><button class="btn white sm" data-act="reset">Reset the whole game</button></div></details></section>';
    }
    var s = st(), P = players(), on = P.filter(function (p) { return p.online; }), wid = winnerIds(), r = s.round || 0, R = ROUNDS[r], now = store.now(), list = '', acts = '', body = '';
    var B = function (act, label, cls, extra) { return '<button class="btn ' + (cls || '') + '" data-act="' + act + '"' + (extra || '') + '>' + label + '</button>'; };
    var keyBox = KEY && KEY[r] ? '<div class="key"><b>Answer:</b> ' + esc(KEY[r]) + '</div>' : '';
    if (s.phase === 'buzz') {
      var toGo = (s.goAt || 0) - now, rk = ranking(), q = toGo > 0 ? [] : queue(), w = s.wrong || {}, cdn = '<div class="cdh">' + Math.ceil(toGo / 1000) + '</div>';
      list = '<section class="card rank">' + (rk.length ? rk.map(function (x, i) { return '<div class="row' + (q[0] && q[0].id === x.id ? ' first' : '') + (w[x.id] ? ' out' : '') + '"><span class="n">' + (i + 1) + '</span><span class="nm">' + esc(x.name) + '</span><span class="t">' + secs(x.t - s.goAt) + '</span></div>'; }).join('') : '<div class="empty">' + (toGo > 0 ? 'Counting down…' : 'Buzzer is open. Waiting for the first buzz…') + '</div>') + '</section>';
      if (s.practice) { body = '<div class="now">Practice buzz</div>' + (toGo > 0 ? cdn : '<div class="big">' + rk.length + ' of ' + on.length + ' buzzed</div>'); acts = B('practice', 'Run practice again', 'white') + B('round', 'Start Round 1', '', ' data-r="0"') + B('lobby', 'Back to prizes page', 'white sm'); }
      else {
        body = '<div class="now">Round ' + (r + 1) + ' · ' + esc(R.sponsor) + '</div>' + (toGo > 0 ? cdn + '<div class="muted" style="text-align:center">Buzzer opens at zero.</div>' : q[0] ? '<div class="muted" style="margin-top:0">Answering now</div><div class="big">' + esc(q[0].name) + '</div><div class="bar"><i id="hb"></i></div>' : '<div class="big">' + (rk.length ? 'Nobody left in the queue' : 'Buzzer open') + '</div><div class="muted">' + (rk.length ? 'Everyone who buzzed got it wrong. Reopen the buzzer for the rest.' : 'Waiting for the first buzz.') + '</div>') + keyBox;
        acts = (q[0] ? '<div class="two">' + B('correct', 'Correct', 'good') + B('wrong', 'Wrong', 'bad') + '</div>' : '') + B('count', 'Reopen buzzer (new countdown)', 'white sm') + B('question', 'Back to the question', 'white sm');
      }
    } else if (s.phase === 'watch') {
      var k = 'r' + r + 'e' + s.epoch, elig = on.filter(function (p) { return !wid[p.id]; }), rd = elig.filter(function (p) { return p.ready === k; }).length;
      body = '<div class="now">Round ' + (r + 1) + ' of ' + ROUNDS.length + ' · ' + esc(R.sponsor) + '</div><div class="big">' + rd + ' of ' + elig.length + ' watched</div><div class="muted">Step 1: guests are watching the reel. No question is showing yet. Show the question when most have watched.<br>Prize: ' + esc(R.prize) + '</div>';
      acts = B('question', 'Show the question') + (r > 0 ? B('round', 'Go back to Round ' + r, 'white sm', ' data-r="' + (r - 1) + '"') : B('lobby', 'Back to prizes page', 'white sm'));
    } else if (s.phase === 'question') {
      body = '<div class="now">Round ' + (r + 1) + ' of ' + ROUNDS.length + ' · ' + esc(R.sponsor) + '</div><div class="big">Question is showing</div><div class="muted">Step 2: every phone shows the question. Read it out, then start the countdown.</div><div class="key"><b>Question:</b> ' + esc(R.q.map(function (l) { return l[0]; }).join(' ')) + '</div>' + keyBox;
      acts = B('count', 'Start countdown') + B('round', 'Back to the reel', 'white sm', ' data-r="' + r + '"');
    } else if (s.phase === 'won') {
      var wn = winnerOf(r);
      body = '<div class="now">Round ' + (r + 1) + ' winner</div><div class="big">' + esc(wn ? wn.name : '') + '</div><div class="muted">' + esc(R.prize) + '</div>';
      acts = (r < ROUNDS.length - 1 ? B('round', 'Start Round ' + (r + 2), '', ' data-r="' + (r + 1) + '"') : B('final', 'Show final winners')) + B('unwin', 'Undo this winner', 'white sm');
    } else if (s.phase === 'final') {
      body = '<div class="now">Game over</div><div class="big">Winners page is showing</div><div class="muted">' + ROUNDS.map(function (X, i) { var w2 = winnerOf(i); return 'R' + (i + 1) + ': ' + esc(w2 ? w2.name : 'none'); }).join(' · ') + '</div>';
      acts = B('round', 'Back to Round ' + ROUNDS.length, 'white sm', ' data-r="' + (ROUNDS.length - 1) + '"');
    } else {
      body = '<div class="now">Prizes page</div><div class="big">' + on.length + (on.length === 1 ? ' player' : ' players') + ' in the room</div><div class="muted">Guests see the prizes and partners. Thank the sponsors, then run a practice buzz or go straight to Round 1.</div>';
      acts = B('practice', 'Practice buzz (no prize)', 'white') + B('round', 'Start Round 1', '', ' data-r="0"');
    }
    setHTML(document.getElementById('h-main'), '<div>' + body + '</div><div class="acts">' + acts + '</div>');
    setHTML(document.getElementById('h-rank'), list);
    setHTML(document.getElementById('h-psum'), 'Players (' + on.length + ' online of ' + P.length + ')');
    setHTML(document.getElementById('h-pl'), P.length ? P.map(function (p) { return '<span class="p' + (p.online ? '' : ' off') + (wid[p.id] ? ' won' : '') + '">' + esc(p.name) + '<button data-act="kick" data-id="' + esc(p.id) + '" data-n="' + esc(p.name) + '" aria-label="Remove">×</button></span>'; }).join('') : '<span class="muted">No one has joined yet.</span>');
    var hb = document.getElementById('hb'); if (hb && s.phase === 'buzz') { var q0 = queue()[0]; if (q0) hb.style.transform = 'scaleX(' + Math.max(0, 1 - (now - Math.max(q0.t, s.ansAt || 0)) / ANSWER_MS).toFixed(3) + ')'; }
  }

  /* ================= boot ================= */
  function subscribe() {
    store.on('state', function (v) {
      S.state = v; S.loaded.s = 1; var e = st().epoch || 0;
      if (e !== buzzEpoch) { buzzEpoch = e; if (buzzOff) buzzOff(); S.buzz = {}; buzzOff = store.on('buzz/e' + e, function (b) { S.buzz = b || {}; render(); }); }
      render();
    });
    store.on('players', function (v) { S.players = v || {}; S.loaded.p = 1; render(); });
    store.on('winners', function (v) { S.winners = v || {}; S.loaded.w = 1; render(); });
    store.onConn(function (ok) { document.getElementById('net').hidden = ok || store.demo; });
    var tick = function () { var p = st().phase; if (p !== 'buzz') return; if (S.host) renderHost(); else if (joined() && !IS_HOST_URL) updateBuzz(); };
    setInterval(tick, 200);
    (function loop() { tick(); requestAnimationFrame(loop); })();
  }
  function boot() {
    (CFG.firebase ? FirebaseStore() : Promise.resolve(LocalStore())).then(function (s) {
      store = s; uid = s.uid;
      if (s.demo) { var t = document.createElement('div'); t.className = 'tag'; t.textContent = 'DEMO MODE'; document.body.appendChild(t); }
      subscribe();
      if (IS_HOST_URL) { var pin = lsGet('kkhostpin'); if (pin) claimHost(pin, true); else { curKey = 'gate'; hostGate(); } S.hostGate = true; }
      store.on('players/' + uid + '/name', function (n) { if (n && !S.host) store.presence('players/' + uid); });
    }).catch(function (e) { app.innerHTML = '<div class="loading"><p>Could not connect. Check your signal and reload the page.</p></div>'; if (window.console) console.error(e); });
  }
  boot();
})();
