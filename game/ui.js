/* Depot Nights - interface. Original code. */
(function () {
  'use strict';
  var DN = window.DN, KEY = 'dn_save_v1', MSPM = 50;
  var $ = function (q) { return document.querySelector(q); }, $$ = function (q) { return Array.prototype.slice.call(document.querySelectorAll(q)); };
  var S = null, speed = 0, acc = 0, last = 0, lastUI = 0, tab = 'depots', pressed = false, cache = {}, lastSaveT = -1, toastT = 0;
  var params = new URLSearchParams(location.search);
  var NAMES = {}; DN.SITES.forEach(function (s) { NAMES[s.id] = s.name; });

  function fmt(n) { return Math.round(n).toLocaleString('en-US'); }
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function load() { try { var j = JSON.parse(localStorage.getItem(KEY)); if (j && j.v === 1 && Array.isArray(j.cars) && j.depots) return j; } catch (e) { } return null; }
  function save() { if (!S) return; try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { } }
  function wipe() { try { localStorage.removeItem(KEY); } catch (e) { } }
  function count(p) { try { if (window.goatcounter && window.goatcounter.count) window.goatcounter.count({ path: p, title: p, event: true }); } catch (e) { } }
  function toast(m) { var t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(function () { t.classList.remove('show'); }, 2200); }
  function hhmm(t) { var m = t % DN.DAY; return ('0' + Math.floor(m / 60)).slice(-2) + ':' + ('0' + (m % 60)).slice(-2); }
  function setSpeed(v) {
    speed = v; $$('.spd button').forEach(function (b) { b.classList.toggle('on', +b.dataset.sp === v); });
    if (v === 0) save();
  }
  function show(id, on) { $(id).hidden = !on; }

  /* ---------- flow ---------- */
  function begin(fresh) {
    var seed = params.get('seed');
    if (fresh) { wipe(); S = DN.newState(seed == null ? undefined : +seed); count('game-start'); }
    else S = load() || DN.newState(seed == null ? undefined : +seed);
    syncRules(); cache = {}; show('#ov-start', false); show('#ov-menu', false);
    if (S.over) { showEnd(); return; }
    setSpeed(1); renderUI(true);
  }
  function showStart() {
    var sv = load(), b = $('#btn-start');
    b.textContent = sv ? 'Continue (day ' + (Math.floor(sv.t / DN.DAY) + 1) + ')' : 'Start';
    $('#btn-new').hidden = !sv; show('#ov-start', true);
  }
  function openMenu() {
    if (!S || !$('#ov-start').hidden) return;
    setSpeed(0); var sc = DN.score(S);
    $('#m-sum').innerHTML = '<div>Day<b>' + (Math.floor(S.t / DN.DAY) + 1) + ' of ' + DN.SEASON + '</b></div><div>Credits<b>' + fmt(S.cr) + '</b></div><div>Rides so far<b>' + fmt(S.tot.rides) + '</b></div><div>Score<b>' + fmt(sc) + '</b></div>';
    $('#btn-restart').textContent = 'New game'; show('#ov-menu', true);
  }
  function showEnd() {
    setSpeed(0); save();
    var o = S.over, sc = DN.score(S), broke = o.type === 'broke';
    S.best = Math.max(S.best || 0, sc);
    $('#e-kick').textContent = broke ? 'Out of credits' : 'Season complete';
    $('#e-title').textContent = broke ? 'The lights went out' : DN.rank(sc);
    $('#e-text').textContent = broke ? 'Costs outran the rides. Try cheaper night charging, fewer idle cars, or a higher fare, then run it again.' : 'You ran your fleet for ' + DN.SEASON + ' days. Share your rank with the community and compare depots.';
    $('#e-sum').innerHTML = '<div>Score<b>' + fmt(sc) + '</b></div><div>Rides served<b>' + fmt(S.tot.rides) + '</b></div><div>Cars<b>' + S.cars.length + '</b></div><div>Geofence<b>' + DN.GEOS[S.geo].name + '</b></div>';
    $('#btn-endless').hidden = broke; show('#ov-end', true); save();
  }

  /* ---------- rules ---------- */
  function syncRules() {
    $('#r-p').value = S.p; $('#r-ret').value = S.pol.ret; $('#r-tgt').value = S.pol.tgt; $('#r-cln').value = S.pol.cln;
    $('#r-night').checked = S.pol.night; $('#r-peak').checked = S.pol.peak; ruleLabels();
  }
  function ruleLabels() {
    $('#v-p').textContent = S.p.toFixed(2) + 'x'; $('#v-ret').textContent = S.pol.ret + '%'; $('#v-tgt').textContent = S.pol.tgt + '%'; $('#v-cln').textContent = S.pol.cln + '%';
  }
  function bindRules() {
    $('#r-p').addEventListener('input', function (e) { S.p = +e.target.value; ruleLabels(); });
    $('#r-ret').addEventListener('input', function (e) { S.pol.ret = +e.target.value; ruleLabels(); });
    $('#r-tgt').addEventListener('input', function (e) { S.pol.tgt = +e.target.value; ruleLabels(); });
    $('#r-cln').addEventListener('input', function (e) { S.pol.cln = +e.target.value; ruleLabels(); });
    $('#r-night').addEventListener('change', function (e) { S.pol.night = e.target.checked; });
    $('#r-peak').addEventListener('change', function (e) { S.pol.peak = e.target.checked; });
  }

  /* ---------- panels ---------- */
  function btn(a, id, label, sub) {
    var why = DN.can(S, a, id);
    return '<button type="button" data-a="' + a + '" data-d="' + id + '"' + (why ? ' class="off" data-why="' + esc(why) + '"' : '') + '>' + label + '<small>' + sub + '</small></button>';
  }
  function depotsHTML() {
    var out = '', P = DN.PRICE, sites = DN.SITES.filter(function (x) { return x.geo <= S.geo; });
    sites.sort(function (a, b) { return (S.depots[b.id].built ? 1 : 0) - (S.depots[a.id].built ? 1 : 0); });
    sites.forEach(function (st) {
      var dp = S.depots[st.id], head = '<h3>' + st.name + '</h3><div class="meta">' + st.dist + ' min from the centre · rent ' + st.rent + '/day</div>';
      if (!dp.built) {
        out += '<article class="card">' + head + '<div class="note">' + st.note + ' Up to ' + st.slots + ' parking slots, grid up to ' + st.grid + '.</div><div class="b" style="margin-top:8px">' + btn('build', st.id, 'Build depot', fmt(st.build) + ' credits') + '</div></article>'; return;
      }
      var cars = S.cars.filter(function (c) { return c.d === st.id; }), ch = 0, cl = 0;
      var dots = cars.map(function (c) { if (c.st === 'chg') ch++; if (c.st === 'cln') cl++; var low = c.st === 'idle' && (c.bat < S.pol.ret || c.cl < S.pol.cln); return '<i class="' + c.st + (low ? ' low' : '') + '" title="Car #' + c.id + '"></i>'; }).join('');
      for (var k = cars.length; k < dp.slots; k++) dots += '<i class="empty"></i>';
      out += '<article class="card">' + head + '<div class="stats"><span>Cars <b>' + cars.length + '/' + dp.slots + '</b></span><span>Chargers <b>' + ch + '/' + (dp.std + dp.fast) + '</b>' + (dp.fast ? ' (' + dp.fast + ' fast)' : '') + '</span><span>Cleaning bays <b>' + cl + '/' + dp.bays + '</b></span><span>Grid <b>' + DN.gridUsed(dp) + '/' + dp.grid + '</b>' + (dp.gridUp ? ' (+2 in ' + Math.max(1, Math.ceil((dp.gridUp.at - S.t) / 60)) + 'h)' : '') + '</span></div><div class="dots">' + dots + '</div><div class="b">' +
        btn('car', st.id, 'Add car', DN.CAR_COST) + btn('sell', st.id, 'Sell car', '+' + DN.CAR_SELL) + btn('slots', st.id, 'Parking', '+4 slots · ' + P.slots) +
        btn('std', st.id, 'Charger', P.add_std) + btn('fast', st.id, 'Make fast', P.to_fast) + btn('bay', st.id, 'Cleaning bay', P.bay) + btn('grid', st.id, 'Grid +2', P.grid + ' · 2 days') + '</div></article>';
    });
    var nx = DN.GEOS[S.geo + 1];
    if (nx) out += '<article class="card lock"><h3>More sites in the ' + nx.name + '</h3><div class="note">Expand your geofence in the Growth tab to open new depot sites.</div></article>';
    return out;
  }
  function fleetHTML() {
    var d = DN.derive(S), o = '<div class="sumrow"><span>Cars <b>' + S.cars.length + '/' + d.slots + '</b></span><span>Driving <b>' + d.ride + '</b></span><span>Charging <b>' + d.chg + '</b></span><span>Cleaning <b>' + d.cln + '</b></span><span>Ready <b>' + d.ready + '</b></span><span>Avg charge <b>' + Math.round(d.avgBat) + '%</b></span></div><div class="chips">';
    var lab = { ride: 'driving', chg: 'charging', cln: 'cleaning', idle: 'parked', tow: 'towed' };
    S.cars.slice(0, 80).forEach(function (c) {
      o += '<div class="chip ' + c.st + '"><b>#' + c.id + '</b><em>' + lab[c.st] + '</em><div class="bar"><u style="width:' + Math.round(c.bat) + '%"></u></div><div class="bar c"><u style="width:' + Math.round(c.cl) + '%"></u></div></div>';
    });
    return o + '</div><p class="help" style="font-size:12px;color:#9a9a9a;margin-top:10px">Green bar: charge. Blue bar: cleanliness. Add or sell cars on the Depots tab.</p>';
  }
  function growthHTML() {
    var o = '', nx = DN.GEOS[S.geo + 1], built = 0, fast = false, k;
    for (k in S.depots) { if (S.depots[k].built) built++; if (S.depots[k].fast) fast = true; }
    o += '<article class="card"><h3>Geofence: ' + DN.GEOS[S.geo].name + '</h3><div class="meta">Daily permit ' + DN.GEOS[S.geo].permit + ' credits · riders x' + DN.GEOS[S.geo].mult + '</div>';
    if (nx) {
      o += '<div class="note"><b>Next: ' + nx.name + '.</b> ' + nx.blurb + ' Needs rating ' + nx.rating.toFixed(1) + ' and ' + fmt(nx.cost) + ' credits.</div><div class="b" style="margin-top:8px">' + (function () { var w = DN.can(S, 'geo'); return '<button type="button" class="act main' + (w ? ' off' : '') + '" data-a="geo" data-d=""' + (w ? ' data-why="' + esc(w) + '"' : '') + '>Expand geofence<small>' + fmt(nx.cost) + ' credits · rating ' + nx.rating.toFixed(1) + '</small></button>'; })() + '</div>';
    } else o += '<div class="note">You run the whole metro area. Now fine-tune the nights.</div>';
    o += '</article><article class="card"><h3>Goals</h3>';
    [['Run 8 cars', S.cars.length >= 8], ['Open a second depot', built >= 2], ['Install a fast charger', fast], ['Hold a 4.5 rating', S.rating >= 4.5], ['Reach the Downtown Ring', S.geo >= 1], ['Run 20 cars', S.cars.length >= 20], ['Reach the Metro Area', S.geo >= 2]].forEach(function (g) {
      o += '<div class="goal-row"><span>' + g[0] + '</span>' + (g[1] ? '<i>Done</i>' : '<s>Open</s>') + '</div>';
    });
    o += '</article>';
    var y = S.lastDay;
    o += '<article class="card"><h3>Score ' + fmt(DN.score(S)) + ' · ' + DN.rank(DN.score(S)) + '</h3>' + (y ? '<div class="note">Yesterday: ' + y.rides + ' rides, ' + y.missed + ' missed, ' + fmt(y.inc) + ' credits in, ' + fmt(y.out) + ' out.</div>' : '<div class="note">Finish your first day to see a report.</div>') + '<div class="note">Rule of thumb: charge when power is cheap, keep one cleaning bay per four cars, and add cars when riders keep missing a ride.</div></article>';
    return o;
  }
  function setHTML(id, html, force) { if (force || cache[id] !== html) { cache[id] = html; $(id).innerHTML = html; } }
  function renderUI(force) {
    if (!S) return;
    var h = (S.t % DN.DAY) / 60, d = DN.derive(S);
    $('#h-day').textContent = 'Day ' + Math.min(DN.SEASON, Math.floor(S.t / DN.DAY) + 1) + (S.endless ? '' : '/' + DN.SEASON);
    $('#h-time').textContent = hhmm(S.t);
    var ph = DN.isNight(h) ? 'Night · <i>cheap power</i>' : DN.isPeak(h) ? 'Evening · <i>peak power</i>' : (h >= 7 && h < 10) || (h >= 16 && h < 19) ? 'Rush hour' : 'Daytime';
    var evs = S.ev.filter(function (e) { return e.until > S.t && e.kind === 'demand'; }).map(function (e) { return e.name; });
    setHTML('#h-phase', ph + ' · power ' + DN.elec(h).toFixed(2) + '/%' + (evs.length ? ' · <i>' + evs[0] + '</i>' : ''), force);
    $('#h-cr').textContent = fmt(S.cr); $('#h-cr').classList.toggle('neg', S.cr < 0);
    $('#h-rt').textContent = S.rating.toFixed(1) + ' ★'; $('#h-rd').textContent = S.today.rides; $('#h-ms').textContent = S.today.missed;
    $('#t-p').textContent = 'Riders now: about ' + d.demand.toFixed(1) + ' per hour · ' + d.ready + ' of ' + S.cars.length + ' cars ready · ' + S.pend.length + ' waiting';
    var lg = S.log.slice(-2).map(function (l) { return hhmm(l.t) + '  ' + l.m; }).join('\n');
    if (cache.log !== lg) { cache.log = lg; $('#log').innerHTML = S.log.slice(-2).map(function (l) { return '<div>' + hhmm(l.t) + ' · ' + esc(l.m) + '</div>'; }).join(''); }
    if (pressed && !force) return;
    if (tab === 'depots') setHTML('#pane-depots', depotsHTML(), force);
    else if (tab === 'fleet') setHTML('#pane-fleet', fleetHTML(), force);
    else if (tab === 'growth') setHTML('#pane-growth', growthHTML(), force);
  }

  /* ---------- drawing ---------- */
  var map = $('#map'), strip = $('#strip'), mx = map.getContext('2d'), sx = strip.getContext('2d');
  function fit(cv) { var r = cv.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1), w = Math.max(10, Math.round(r.width * dpr)), h = Math.max(10, Math.round(r.height * dpr)); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } return { w: r.width, h: r.height, k: w / r.width }; }
  var COL = { ride: '#d4af6a', chg: '#5fd39a', cln: '#6cc4ff', idle: '#d6d6d6', tow: '#ff6b6b' };
  function drawMap(ts) {
    var f = fit(map), W = f.w, H = f.h, c = mx; c.setTransform(f.k, 0, 0, f.k, 0, 0); c.clearRect(0, 0, W, H);
    c.fillStyle = '#050505'; c.fillRect(0, 0, W, H);
    c.strokeStyle = 'rgba(212,175,106,.07)'; c.lineWidth = 1; c.beginPath();
    for (var gx = 0; gx < W; gx += 26) { c.moveTo(gx + .5, 0); c.lineTo(gx + .5, H); } for (var gy = 0; gy < H; gy += 26) { c.moveTo(0, gy + .5); c.lineTo(W, gy + .5); } c.stroke();
    var cxp = W * .5, cyp = H * .5, R = [.22, .34, .47];
    var gr = c.createRadialGradient(cxp, cyp, 0, cxp, cyp, W * .26); gr.addColorStop(0, 'rgba(212,175,106,.30)'); gr.addColorStop(1, 'rgba(212,175,106,0)'); c.fillStyle = gr; c.fillRect(0, 0, W, H);
    for (var i = 2; i >= 0; i--) {
      c.beginPath(); c.ellipse(cxp, cyp, W * R[i] * .9, H * R[i] * .95, 0, 0, 6.283); c.setLineDash(i <= S.geo ? [] : [4, 5]); c.strokeStyle = i <= S.geo ? 'rgba(212,175,106,.55)' : 'rgba(255,255,255,.14)'; c.lineWidth = 1.2; c.stroke();
      if (i <= S.geo) { c.fillStyle = 'rgba(212,175,106,.05)'; c.fill(); }
    }
    c.setLineDash([]);
    var h = (S.t % DN.DAY) / 60, nightA = DN.isNight(h) ? .22 : (h >= 20 && h < 22) || (h >= 6 && h < 7) ? .1 : 0;
    if (nightA) { c.fillStyle = 'rgba(30,50,120,' + nightA + ')'; c.fillRect(0, 0, W, H); }
    if (S.ev.some(function (e) { return e.name === 'Rain' && e.until > S.t; })) { c.strokeStyle = 'rgba(160,200,255,.25)'; c.beginPath(); for (var r = 0; r < 40; r++) { var rx = (r * 97 + ts * .12) % W, ry = (r * 53 + ts * .35) % H; c.moveTo(rx, ry); c.lineTo(rx - 3, ry + 9); } c.stroke(); }
    c.fillStyle = 'rgba(255,255,255,.5)'; c.font = '10px Inter,system-ui,sans-serif'; c.textAlign = 'center'; c.fillText('RIDERS', cxp, cyp + H * .09);
    for (var q = 0; q < Math.min(14, S.pend.length); q++) { var a = q * 2.4, rr = 8 + (q % 4) * 5; c.fillStyle = '#fff'; c.fillRect(cxp + Math.cos(a) * rr * 1.6 - 1.5, cyp + Math.sin(a) * rr - 1.5, 3, 3); }
    c.font = '9px Inter,system-ui,sans-serif'; c.fillStyle = 'rgba(212,175,106,.55)';
    for (var z = 0; z < 3; z++) c.fillText(DN.GEOS[z].name + (z > S.geo ? ' (locked)' : ''), cxp, cyp - H * R[z] * .95 + 11);
    var pos = {};
    DN.SITES.forEach(function (st) {
      var dp = S.depots[st.id], x = st.x * W, y = st.y * H; pos[st.id] = [x, y]; var lock = st.geo > S.geo;
      c.lineWidth = 1.4;
      if (dp.built) { c.fillStyle = '#111'; c.strokeStyle = '#d4af6a'; c.setLineDash([]); } else { c.fillStyle = 'rgba(0,0,0,.4)'; c.strokeStyle = lock ? 'rgba(255,255,255,.14)' : 'rgba(212,175,106,.55)'; c.setLineDash([3, 3]); }
      c.beginPath(); c.rect(x - 8, y - 8, 16, 16); c.fill(); c.stroke(); c.setLineDash([]);
      c.fillStyle = dp.built ? 'rgba(255,255,255,.85)' : lock ? 'rgba(255,255,255,.2)' : 'rgba(212,175,106,.8)'; c.font = '10px Inter,system-ui,sans-serif';
      if (!lock) c.fillText(dp.built ? st.name : 'free site', x, y + 21);
    });
    var idx = {};
    S.cars.forEach(function (car) {
      var p = pos[car.d], x, y;
      if (car.st === 'ride') {
        var pr = Math.min(1, ((S.t - car.t0) + (speed ? acc / MSPM : 0)) / Math.max(1, car.t - car.t0)), tx = car.tx * W, ty = car.ty * H, u = pr < .5 ? pr * 2 : (1 - pr) * 2;
        x = p[0] + (tx - p[0]) * u; y = p[1] + (ty - p[1]) * u; c.fillStyle = COL.ride; c.shadowColor = COL.ride; c.shadowBlur = 8; c.beginPath(); c.arc(x, y, 3, 0, 6.283); c.fill(); c.shadowBlur = 0;
      } else {
        var n = idx[car.d] = (idx[car.d] || 0) + 1, a2 = n * 0.9, r2 = 14 + Math.floor(n / 7) * 5; x = p[0] + Math.cos(a2) * r2; y = p[1] + Math.sin(a2) * r2 - 1;
        c.fillStyle = COL[car.st] || '#fff'; c.beginPath(); c.arc(x, y, 2.4, 0, 6.283); c.fill();
        if (car.st === 'chg' || car.st === 'cln') { c.strokeStyle = COL[car.st]; c.globalAlpha = .4 + .3 * Math.sin(ts / 200 + n); c.beginPath(); c.arc(x, y, 4.5, 0, 6.283); c.stroke(); c.globalAlpha = 1; }
      }
    });
  }
  function drawStrip() {
    var f = fit(strip), W = f.w, H = f.h, c = sx; c.setTransform(f.k, 0, 0, f.k, 0, 0); c.clearRect(0, 0, W, H);
    var ch = H - 18, i, mxd = 1, ds = [];
    for (i = 0; i <= 48; i++) { var d = DN.demandRate(S, i / 2 % 24); ds.push(d); if (d > mxd) mxd = d; }
    c.beginPath(); c.moveTo(0, ch);
    for (i = 0; i <= 48; i++) c.lineTo(i / 48 * W, ch - ds[i] / mxd * (ch - 4));
    c.lineTo(W, ch); c.closePath(); c.fillStyle = 'rgba(212,175,106,.28)'; c.fill(); c.strokeStyle = '#d4af6a'; c.lineWidth = 1.3; c.stroke();
    for (i = 0; i < 24; i++) { c.fillStyle = DN.isNight(i) ? '#5fd39a' : DN.isPeak(i) ? '#ff6b6b' : '#555'; c.fillRect(i / 24 * W, H - 5, W / 24 - 1, 5); }
    c.fillStyle = '#9a9a9a'; c.font = '9px Inter,system-ui,sans-serif'; c.textAlign = 'left';
    [0, 6, 12, 18].forEach(function (hh) { c.fillText(('0' + hh).slice(-2) + ':00', hh / 24 * W + 2, H - 8); });
    c.textAlign = 'right'; c.fillText('riders/h · power: green cheap, red peak', W - 2, 9);
    var cx = (S.t % DN.DAY) / DN.DAY * W; c.fillStyle = '#fff'; c.fillRect(cx - .5, 0, 1.5, H);
  }

  /* ---------- loop ---------- */
  function frame(ts) {
    var dt = Math.min(120, ts - (last || ts)); last = ts;
    if (S && speed && !S.over && $('#ov-end').hidden) {
      acc += dt * speed; var n = 0;
      while (acc >= MSPM && n < 60) { acc -= MSPM; DN.step(S); n++; if (S.over) break; }
      if (n >= 60) acc = 0;
      if (S.t - lastSaveT >= 180) { lastSaveT = S.t; save(); }
      if (S.over) { showEnd(); renderUI(true); }
    }
    if (S) { drawMap(ts); drawStrip(); if (ts - lastUI > 250) { lastUI = ts; renderUI(false); } }
    requestAnimationFrame(frame);
  }

  /* ---------- events ---------- */
  function wire() {
    $('#btn-start').addEventListener('click', function () { begin(false); });
    $('#btn-new').addEventListener('click', function () { begin(true); });
    $('#btn-menu').addEventListener('click', openMenu);
    $('#btn-resume').addEventListener('click', function () { show('#ov-menu', false); setSpeed(1); });
    var rs = $('#btn-restart'), armed = 0;
    rs.addEventListener('click', function () { if (!armed) { armed = 1; rs.textContent = 'Tap again to confirm'; setTimeout(function () { armed = 0; rs.textContent = 'New game'; }, 3000); return; } armed = 0; begin(true); });
    $('#btn-endless').addEventListener('click', function () { S.endless = true; S.over = null; show('#ov-end', false); setSpeed(1); save(); });
    $('#btn-again').addEventListener('click', function () { show('#ov-end', false); begin(true); });
    $$('.spd button').forEach(function (b) { b.addEventListener('click', function () { if (S && $('#ov-start').hidden) setSpeed(+b.dataset.sp); }); });
    $$('.tabs button').forEach(function (b) {
      b.addEventListener('click', function () {
        tab = b.dataset.tab; $$('.tabs button').forEach(function (x) { x.classList.toggle('on', x === b); });
        ['depots', 'fleet', 'policy', 'growth'].forEach(function (t) { $('#pane-' + t).hidden = t !== tab; }); renderUI(true);
      });
    });
    $('#panel').addEventListener('click', function (e) {
      var b = e.target.closest('[data-a]'); if (!b || !S) return;
      if (b.classList.contains('off')) { toast(b.dataset.why || 'Not available'); return; }
      var r = DN.act(S, b.dataset.a, b.dataset.d || undefined); if (!r.ok) toast(r.msg); else if (navigator.vibrate) { try { navigator.vibrate(8); } catch (x) { } }
      renderUI(true);
    });
    var pn = $('#panel'); pn.addEventListener('pointerdown', function () { pressed = true; }); ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (n) { pn.addEventListener(n, function () { pressed = false; }); });
    document.addEventListener('visibilitychange', function () { if (document.hidden && S && speed) { setSpeed(0); } });
    window.addEventListener('pagehide', save);
    document.addEventListener('keydown', function (e) { if (e.key === ' ' && S && $('#ov-start').hidden && $('#ov-menu').hidden && $('#ov-end').hidden && e.target === document.body) { e.preventDefault(); setSpeed(speed ? 0 : 1); } });
  }
  bindRules(); wire(); showStart(); requestAnimationFrame(frame);
  if (params.has('debug')) window.__dn = { get S() { return S; }, DN: DN, setSpeed: setSpeed, begin: begin, renderUI: renderUI };
})();
