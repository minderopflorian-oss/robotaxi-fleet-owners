/* Depot Nights - simulation core. Original code. All numbers are fictional game values. */
(function (root) {
  'use strict';
  var DAY = 1440, SEASON = 14, CAR_COST = 380, CAR_SELL = 200;
  var GEOS = [
    { name: 'Pilot Zone', mult: 1, cost: 0, rating: 0, permit: 15, blurb: 'A small test area. Few riders, quiet nights.' },
    { name: 'Downtown Ring', mult: 1.9, cost: 2200, rating: 4.1, permit: 60, blurb: 'The geofence grows into the busy centre. Roughly double the riders.' },
    { name: 'Metro Area', mult: 3.4, cost: 6500, rating: 4.3, permit: 160, blurb: 'City-wide service with airport runs and late shows.' }
  ];
  var SITES = [
    { id: 'home', geo: 0, name: 'Home garage', dist: 7, rent: 0, slots: 4, slots0: 4, grid: 2, grid0: 2, build: 0, x: 0.18, y: 0.74, note: 'Your driveway. Tiny, but free.' },
    { id: 'fuel', geo: 0, name: 'Old fuel station', dist: 6, rent: 18, slots: 8, slots0: 4, grid: 5, grid0: 3, build: 520, x: 0.78, y: 0.80, note: 'Power on site, small lot.' },
    { id: 'deck', geo: 0, name: 'Mall parking deck', dist: 4, rent: 34, slots: 12, slots0: 6, grid: 6, grid0: 4, build: 880, x: 0.30, y: 0.28, note: 'Close to riders, pricier rent.' },
    { id: 'yard', geo: 0, name: 'Industrial yard', dist: 12, rent: 14, slots: 16, slots0: 8, grid: 8, grid0: 4, build: 700, x: 0.88, y: 0.22, note: 'Cheap and roomy, but far from riders.' },
    { id: 'garage', geo: 1, name: 'Downtown garage', dist: 2, rent: 80, slots: 12, slots0: 6, grid: 6, grid0: 4, build: 1500, x: 0.52, y: 0.42, note: 'Right next to demand. Rent bites.' },
    { id: 'rail', geo: 1, name: 'Rail yard', dist: 8, rent: 32, slots: 24, slots0: 10, grid: 12, grid0: 6, build: 1600, x: 0.10, y: 0.38, note: 'Big site with strong power.' },
    { id: 'harbor', geo: 2, name: 'Harbor depot', dist: 9, rent: 44, slots: 32, slots0: 14, grid: 18, grid0: 8, build: 2600, x: 0.64, y: 0.92, note: 'Huge lot, long drive to the centre.' },
    { id: 'airport', geo: 2, name: 'Airport lot', dist: 5, rent: 120, slots: 26, slots0: 12, grid: 14, grid0: 8, build: 3000, x: 0.94, y: 0.52, note: 'Busy and central. Expensive land.' }
  ];
  var CURVE = [1.5, 1, 0.8, 0.8, 1.5, 3, 6, 11, 14, 10, 7, 7, 9, 8, 7, 8, 11, 15, 14, 10, 8, 7, 6, 4];
  var PRICE = { chg: 0.0, add_std: 160, to_fast: 280, bay: 140, slots: 140, grid: 300 };
  function siteById(id) { for (var i = 0; i < SITES.length; i++) if (SITES[i].id === id) return SITES[i]; return null; }
  function rnd(s) { s.rs = (s.rs + 0x6D2B79F5) | 0; var t = Math.imul(s.rs ^ (s.rs >>> 15), 1 | s.rs); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  function isNight(h) { return h >= 22 || h < 6; }
  function isPeak(h) { return h >= 17 && h < 21; }
  function elec(h) { return isNight(h) ? 0.22 : isPeak(h) ? 0.95 : 0.5; }
  function curve(h) { var i = Math.floor(h) % 24, f = h - Math.floor(h); return CURVE[i] * (1 - f) + CURVE[(i + 1) % 24] * f; }
  function emptyDay() { return { rides: 0, missed: 0, inc: 0, elec: 0, clean: 0, fixed: 0 }; }
  function newDepot(site) { return { built: site.id === 'home', slots: site.slots0, grid: site.grid0, std: site.id === 'home' ? 1 : 0, fast: 0, bays: site.id === 'home' ? 1 : 0, gridUp: null }; }
  function newState(seed) {
    var s = { v: 1, rs: (seed == null ? (Math.random() * 4294967296) | 0 : seed | 0), t: 6 * 60, cr: 1400, rating: 4.0, geo: 0, p: 1,
      pol: { ret: 25, tgt: 80, cln: 65, night: true, peak: true }, depots: {}, cars: [], nid: 1, pend: [], ev: [], today: emptyDay(), hist: [], tot: { rides: 0, missed: 0 }, log: [], over: null, endless: false, best: 0 };
    SITES.forEach(function (st) { s.depots[st.id] = newDepot(st); });
    for (var i = 0; i < 4; i++) addCar(s, 'home', true);
    log(s, 'Welcome. Morning rush is coming, keep your four cars charged and clean.');
    return s;
  }
  function log(s, m) { s.log.push({ t: s.t, m: m }); if (s.log.length > 8) s.log.shift(); }
  function addCar(s, d, free) { s.cars.push({ id: s.nid++, d: d, bat: 100, cl: 100, st: 'idle', t: 0, t0: 0, fast: false, use: 0, fare: 0, tx: 0.5, ty: 0.5 }); }
  function carsAt(s, d) { var n = 0; for (var i = 0; i < s.cars.length; i++) if (s.cars[i].d === d) n++; return n; }
  function gridUsed(dp) { return dp.std + dp.fast * 2; }
  function rep(s) { return 0.6 + 0.2 * (s.rating - 2); }
  function evMult(s, k) { var m = 1; for (var i = 0; i < s.ev.length; i++) if (s.ev[i].kind === k && s.ev[i].until > s.t) m *= s.ev[i].m; return m; }
  function demandRate(s, h) { return (s.t < 2 * DAY ? 0.7 : 1) * curve(h) * GEOS[s.geo].mult * Math.pow(s.p, -1.6) * rep(s) * evMult(s, 'demand'); }
  function poisson(s, lam) { var L = Math.exp(-lam), k = 0, p = 1; do { k++; p *= rnd(s); } while (p > L && k < 30); return k - 1; }
  function eligible(c, pol, use) { return c.bat >= pol.ret && c.cl >= pol.cln && c.bat >= use + 3 && (c.st === 'idle' || (c.st === 'chg' && c.bat >= pol.ret + 10)); }
  function stepRides(s) {
    for (var i = 0; i < s.cars.length; i++) {
      var c = s.cars[i];
      if (c.st === 'ride' && s.t >= c.t) {
        c.bat -= c.use;
        if (c.bat <= 0) { c.bat = 0; c.st = 'tow'; c.t = s.t + 45; s.cr -= 30; s.today.fixed += 30; s.rating = Math.max(2, s.rating - 0.04); log(s, 'Car #' + c.id + ' ran flat on a trip. Tow cost 30 credits. Raise the return level.'); }
        else {
          s.cr += c.fare; s.today.inc += c.fare; s.today.rides++; s.tot.rides++;
          c.cl = Math.max(0, c.cl - (3 + rnd(s) * 6) * evMult(s, 'dirt'));
          s.rating = Math.min(5, Math.max(2, s.rating + (c.cl >= 70 ? 0.003 : c.cl >= 55 ? 0 : -0.006)));
          c.st = 'idle';
        }
      } else if (c.st === 'tow' && s.t >= c.t) { c.st = 'idle'; }
    }
  }
  function stepDepots(s, h) {
    var pol = s.pol, T = (pol.night && isNight(h)) ? 100 : pol.tgt, peak = pol.peak && isPeak(h), price = elec(h);
    for (var key in s.depots) {
      var dp = s.depots[key]; if (!dp.built) continue;
      if (dp.gridUp && s.t >= dp.gridUp.at) { dp.grid += dp.gridUp.add; dp.gridUp = null; log(s, 'The grid operator finished the upgrade at ' + siteById(key).name + '.'); }
      var cs = [], chg = 0, cln = 0, fastUsed = 0, i, c;
      for (i = 0; i < s.cars.length; i++) { c = s.cars[i]; if (c.d !== key) continue; if (c.st === 'idle' || c.st === 'chg' || c.st === 'cln') cs.push(c); }
      for (i = 0; i < cs.length; i++) {
        c = cs[i];
        if (c.st === 'chg') { var stop = c.bat >= T || (peak && c.bat >= pol.ret + 10); if (stop) c.st = 'idle'; else { chg++; if (c.fast) fastUsed++; } }
        else if (c.st === 'cln') cln++;
      }
      var needC = cs.filter(function (x) { return x.st === 'idle' && x.bat < T && (!peak || x.bat < pol.ret + 10); }).sort(function (a, b) { return a.bat - b.bat; });
      for (i = 0; i < needC.length; i++) {
        c = needC[i];
        if (fastUsed < dp.fast) { c.st = 'chg'; c.fast = true; fastUsed++; chg++; }
        else if (chg - fastUsed < dp.std) { c.st = 'chg'; c.fast = false; chg++; }
      }
      var needL = cs.filter(function (x) { return x.st === 'idle' && x.cl < 88; }).sort(function (a, b) { return a.cl - b.cl; });
      for (i = 0; i < needL.length && cln < dp.bays; i++) { needL[i].st = 'cln'; cln++; }
      for (i = 0; i < cs.length; i++) {
        c = cs[i];
        if (c.st === 'chg') {
          var rate = (c.fast ? 1.7 : 0.75) * (c.bat > 80 ? 0.55 : 1), g = Math.min(rate, 100 - c.bat), cost = g * price * (c.fast ? 1.3 : 1);
          c.bat += g; s.cr -= cost; s.today.elec += cost;
        } else if (c.st === 'cln') {
          var g2 = Math.min(2.3, 100 - c.cl), cc = g2 * 0.12; c.cl += g2; s.cr -= cc; s.today.clean += cc;
          if (c.cl >= 99.99) { c.cl = 100; c.st = 'idle'; }
        }
      }
    }
  }
  function stepDispatch(s) {
    var i, j, c, q = [];
    for (i = 0; i < s.pend.length; i++) {
      var rq = s.pend[i], best = null, bs = 1e9;
      for (j = 0; j < s.cars.length; j++) {
        c = s.cars[j]; if (c.st !== 'idle' && c.st !== 'chg') continue;
        var dist = siteById(c.d).dist, use = rq.m * 0.28 + dist * 0.35;
        if (!eligible(c, s.pol, use)) continue;
        var sc = dist * 2 - c.bat * 0.05 + (c.st === 'chg' ? 4 : 0);
        if (sc < bs) { bs = sc; best = c; }
      }
      if (best) {
        var d2 = siteById(best.d).dist;
        best.st = 'ride'; best.t0 = s.t; best.t = s.t + Math.round(rq.m + d2 * 1.2); best.use = (rq.m * 0.28 + d2 * 0.35) * (0.8 + rnd(s) * 0.6);
        best.fare = (3.0 + rq.m * 0.36) * s.p; best.tx = 0.38 + rnd(s) * 0.26; best.ty = 0.36 + rnd(s) * 0.26;
      } else if (s.t - rq.t >= 7) { s.today.missed++; s.tot.missed++; s.rating = Math.max(2, s.rating - 0.009); }
      else q.push(rq);
    }
    s.pend = q;
  }
  function dayEnd(s) {
    var fixed = 0, d = s.today;
    SITES.forEach(function (st) { var dp = s.depots[st.id]; if (!dp.built) return; fixed += st.rent + dp.std * 4 + dp.fast * 8 + dp.bays * 16; });
    fixed += s.cars.length * 8 + GEOS[s.geo].permit;
    s.cr -= fixed; d.fixed += fixed;
    s.hist.push({ day: Math.floor(s.t / DAY), rides: d.rides, missed: d.missed, inc: Math.round(d.inc), out: Math.round(d.elec + d.clean + d.fixed), rating: s.rating });
    if (s.hist.length > 30) s.hist.shift();
    s.lastDay = s.hist[s.hist.length - 1];
    s.today = emptyDay();
    var dayNo = Math.floor(s.t / DAY) + 1;
    if (s.cr < -300) { s.over = { type: 'broke' }; }
    else if (dayNo > SEASON && !s.endless) { s.over = { type: 'season' }; }
    log(s, 'Day ' + (dayNo - 1) + ' closed: ' + d.rides + ' rides, ' + d.missed + ' missed.');
  }
  function rollEvents(s) {
    var r = rnd(s);
    if (r < 0.22) { s.ev.push({ kind: 'demand', m: 1.5, until: s.t + 6 * 60 + 600, name: 'Rain' }); s.ev.push({ kind: 'dirt', m: 1.7, until: s.t + 16 * 60, name: 'Rain' }); log(s, 'Rain today: more riders, muddier cars. Keep the cleaning bays busy.'); }
    else if (r < 0.36) { s.ev.push({ kind: 'demand', m: 1.7, until: s.t + 18 * 60, name: 'Festival' }); log(s, 'Street festival tonight: demand surges this evening.'); }
    s.ev = s.ev.filter(function (e) { return e.until > s.t; });
  }
  var HINTS = { 7: 'Morning rush starts. Cars with enough charge go first.', 17: 'Power is expensive from now. Peak-hour charging is costly.', 22: 'Cheap overnight power. Fill the batteries and clean the cars.' };
  function step(s) {
    s.t++; var m = s.t % DAY, h = m / 60;
    if (m === 0) dayEnd(s);
    if (m === 360) rollEvents(s);
    if (m % 60 === 0 && HINTS[m / 60] && s.t > 30) log(s, HINTS[m / 60]);
    var k = poisson(s, demandRate(s, h) / 60);
    for (var i = 0; i < k; i++) s.pend.push({ t: s.t, m: 8 + rnd(s) * 12 });
    stepRides(s); stepDepots(s, h); stepDispatch(s);
  }
  function derive(s) {
    var o = { ride: 0, chg: 0, cln: 0, idle: 0, ready: 0, tow: 0, bat: 0 }, i, c;
    for (i = 0; i < s.cars.length; i++) { c = s.cars[i]; o[c.st]++; o.bat += c.bat; if (c.st === 'idle' && c.bat >= s.pol.ret && c.cl >= s.pol.cln) o.ready++; }
    o.avgBat = s.cars.length ? o.bat / s.cars.length : 0; o.slots = 0; o.cap = 0;
    for (var k in s.depots) if (s.depots[k].built) o.slots += s.depots[k].slots;
    o.demand = demandRate(s, (s.t % DAY) / 60);
    return o;
  }
  function score(s) { var v = s.cr + s.cars.length * 300, n = 0; for (var k in s.depots) if (s.depots[k].built) n++; return Math.round(v + n * 500 + s.geo * 3000 + s.rating * 200); }
  function rank(sc) { return sc < 10000 ? 'Driveway Starter' : sc < 14000 ? 'Lot Manager' : sc < 18500 ? 'Depot Boss' : sc < 24000 ? 'Night-Shift Captain' : 'Grid Whisperer'; }
  function can(s, a, id) {
    var dp = s.depots[id], st = id ? siteById(id) : null;
    if (a === 'geo') { var g = GEOS[s.geo + 1]; if (!g) return 'Max geofence'; if (s.cr < g.cost) return 'Need ' + g.cost + ' credits'; if (s.rating < g.rating) return 'Need rating ' + g.rating.toFixed(1); return ''; }
    if (!dp || st.geo > s.geo) return 'Locked';
    if (a === 'build') { if (dp.built) return 'Built'; return s.cr < st.build ? 'Need ' + st.build + ' credits' : ''; }
    if (!dp.built) return 'Build it first';
    if (a === 'car') { var free = dp.slots - carsAt(s, id); return free <= 0 ? 'Depot is full. Add parking slots.' : s.cr < CAR_COST ? 'Need ' + CAR_COST + ' credits' : ''; }
    if (a === 'sell') { var has = s.cars.some(function (c) { return c.d === id && c.st === 'idle'; }); return s.cars.length <= 1 ? 'Keep one car' : has ? '' : 'No idle car here'; }
    if (a === 'std') return gridUsed(dp) + 1 > dp.grid ? 'Grid is full. Ask the operator for more.' : s.cr < PRICE.add_std ? 'Need ' + PRICE.add_std + ' credits' : '';
    if (a === 'fast') return dp.std < 1 ? 'Needs a standard charger' : gridUsed(dp) + 1 > dp.grid ? 'Grid is full. Ask the operator for more.' : s.cr < PRICE.to_fast ? 'Need ' + PRICE.to_fast + ' credits' : '';
    if (a === 'bay') return dp.bays >= 6 ? 'Max bays' : s.cr < PRICE.bay ? 'Need ' + PRICE.bay + ' credits' : '';
    if (a === 'slots') return dp.slots + 4 > st.slots ? 'Site is at its limit' : s.cr < PRICE.slots ? 'Need ' + PRICE.slots + ' credits' : '';
    if (a === 'grid') return dp.gridUp ? 'Upgrade in progress' : dp.grid + 2 > st.grid ? 'Site is at its limit' : s.cr < PRICE.grid ? 'Need ' + PRICE.grid + ' credits' : '';
    return 'Unknown';
  }
  function act(s, a, id) {
    var why = can(s, a, id); if (why) return { ok: false, msg: why };
    var dp = s.depots[id], st = id ? siteById(id) : null;
    if (a === 'geo') { var g = GEOS[s.geo + 1]; s.cr -= g.cost; s.geo++; log(s, 'Geofence expanded: ' + g.name + '. New depot sites are open.'); }
    else if (a === 'build') { s.cr -= st.build; dp.built = true; dp.bays = 1; dp.std = 1; log(s, 'Depot opened: ' + st.name + '.'); }
    else if (a === 'car') { s.cr -= CAR_COST; addCar(s, id); }
    else if (a === 'sell') { var l = s.cars.filter(function (c) { return c.d === id && c.st === 'idle'; }).sort(function (a2, b2) { return a2.bat - b2.bat; })[0]; s.cars.splice(s.cars.indexOf(l), 1); s.cr += CAR_SELL; }
    else if (a === 'std') { s.cr -= PRICE.add_std; dp.std++; }
    else if (a === 'fast') { s.cr -= PRICE.to_fast; dp.std--; dp.fast++; }
    else if (a === 'bay') { s.cr -= PRICE.bay; dp.bays++; }
    else if (a === 'slots') { s.cr -= PRICE.slots; dp.slots += 4; }
    else if (a === 'grid') { s.cr -= PRICE.grid; dp.gridUp = { at: s.t + 2 * DAY, add: 2 }; log(s, 'Grid upgrade ordered at ' + st.name + '. The operator needs two days.'); }
    return { ok: true, msg: '' };
  }
  root.DN = { DAY: DAY, SEASON: SEASON, GEOS: GEOS, SITES: SITES, CURVE: CURVE, PRICE: PRICE, CAR_COST: CAR_COST, CAR_SELL: CAR_SELL, newState: newState, step: step, act: act, can: can, derive: derive, siteById: siteById, elec: elec, isNight: isNight, isPeak: isPeak, carsAt: carsAt, gridUsed: gridUsed, score: score, rank: rank, curve: curve, demandRate: demandRate };
  if (typeof module !== 'undefined') module.exports = root.DN;
})(typeof window !== 'undefined' ? window : globalThis);
