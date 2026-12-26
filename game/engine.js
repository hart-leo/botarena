// BotArena engine: pure, deterministic, shared by every screen.
// Rules: 30 sealed-bid delivery orders, q=1..5 capacity, ceiling 8..28,
// each bot starts a leg with 24 capacity, cost = 3 per unit, a valid bid is
// an integer with cost < bid <= ceiling and remaining capacity >= q.
// Lowest valid bid wins; equal bids go to seat A (fixed, shown in the UI).
// Winner spends q capacity and earns bid - cost. The same order sequence is
// played twice with seats swapped; aggregate score decides the duel.
(function (root) {
  'use strict';
  var RULES = { orders: 30, capacity: 24, costPerUnit: 3, seatPriority: 'A' };

  function fnv(str) {
    var h = 0x811c9dc5;
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); }
    return h >>> 0;
  }
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function genOrders(seed) {
    var rng = mulberry32(fnv('orders|' + seed)), out = [];
    for (var i = 0; i < RULES.orders; i++) {
      out.push({ i: i, q: 1 + Math.floor(rng() * 5), cap: 8 + Math.floor(rng() * 21) });
    }
    return out;
  }

  // ---- built-in bots: bid(state) -> integer bid or null (pass) ----
  // state = {seed, botId, index, order:{q,cap}, remaining, oppValid:[{q,bid}]}
  // A bot sees only the current order and past public bids, never the future.
  function guard(s) { return s.order.q > s.remaining || s.order.cap <= 3 * s.order.q; }
  var BOTS = {
    sprint: { id: 'sprint', name: 'SPRINT', tag: 'low bid, wins volume', version: 'v2',
      bid: function (s) { return guard(s) ? null : 3 * s.order.q + 1; } },
    marge: { id: 'marge', name: 'MARGE', tag: 'bids for margin, passes thin orders', version: 'v2',
      bid: function (s) {
        if (guard(s)) return null;
        var gap = s.order.cap - 3 * s.order.q;
        return gap < 2 ? null : Math.max(3 * s.order.q + 1, s.order.cap - 2);
      } },
    'marge-v1': { id: 'marge-v1', name: 'MARGE v1', tag: 'old margin formula (compare baseline)', version: 'v1',
      bid: function (s) {
        if (guard(s)) return null;
        var b = Math.floor(0.7 * s.order.cap + 0.3 * 3 * s.order.q);
        return b > 3 * s.order.q ? Math.min(s.order.cap, b) : null;
      } },
    taktik: { id: 'taktik', name: 'TAKTIK', tag: 'adapts: undercuts rival history by 1', version: 'v2',
      bid: function (s) {
        if (guard(s)) return null;
        var q = s.order.q, cap = s.order.cap, gap = cap - 3 * q;
        var hist = s.oppValid.slice(-5);
        if (!hist.length) return 3 * q + Math.max(1, Math.floor(0.35 * gap));
        var rates = hist.map(function (h) { return h.bid / h.q; }).sort(function (a, b) { return a - b; });
        var med = rates[Math.floor(rates.length / 2)];
        return Math.max(3 * q + 1, Math.min(cap, Math.floor(med * q) - 1));
      } },
    zufall: { id: 'zufall', name: 'ZUFALL-FIX', tag: 'seeded pseudo-random, 12% pass', version: 'v2',
      bid: function (s) {
        if (guard(s)) return null;
        var rng = mulberry32(fnv('zufall|' + s.seed + '|' + s.index));
        if (rng() < 0.12) return null;
        return 3 * s.order.q + 1 + Math.floor(rng() * (s.order.cap - 3 * s.order.q));
      } }
  };
  var BOT_IDS = ['sprint', 'marge', 'taktik', 'zufall'];

  function validity(bid, order, remaining) {
    if (bid === null || bid === undefined) return 'PASS';
    if (!Number.isInteger(bid)) return 'INVALID_NOT_INT';
    if (remaining < order.q) return 'INVALID_CAPACITY';
    if (bid <= 3 * order.q) return 'INVALID_AT_OR_BELOW_COST';
    if (bid > order.cap) return 'INVALID_ABOVE_CAP';
    return 'VALID';
  }
  // The one resolver every screen uses. Seat A wins ties.
  function resolveOrder(order, bidA, bidB, remA, remB) {
    var vA = validity(bidA, order, remA), vB = validity(bidB, order, remB);
    var okA = vA === 'VALID', okB = vB === 'VALID', winner = null, reason;
    if (okA && okB) {
      if (bidA < bidB) { winner = 'A'; reason = 'WIN_LOWER'; }
      else if (bidB < bidA) { winner = 'B'; reason = 'WIN_LOWER'; }
      else { winner = 'A'; reason = 'WIN_TIE_SEAT_A'; }
    } else if (okA) { winner = 'A'; reason = 'WIN_SOLE_VALID'; }
    else if (okB) { winner = 'B'; reason = 'WIN_SOLE_VALID'; }
    else reason = 'NO_VALID_BID';
    var profit = winner ? (winner === 'A' ? bidA : bidB) - 3 * order.q : 0;
    return { validA: vA, validB: vB, winner: winner, reason: reason, profit: profit };
  }

  function playLeg(seed, orders, botSeatA, botSeatB, leg) {
    var rem = { A: RULES.capacity, B: RULES.capacity };
    var score = { A: 0, B: 0 }, seen = { A: [], B: [] }, events = [];
    orders.forEach(function (order, idx) {
      var bidA = botSeatA.bid({ seed: seed, botId: botSeatA.id, index: idx, order: order, remaining: rem.A, oppValid: seen.B });
      var bidB = botSeatB.bid({ seed: seed, botId: botSeatB.id, index: idx, order: order, remaining: rem.B, oppValid: seen.A });
      var r = resolveOrder(order, bidA, bidB, rem.A, rem.B);
      if (r.winner) { rem[r.winner] -= order.q; score[r.winner] += r.profit; }
      if (r.validA === 'VALID') seen.A.push({ q: order.q, bid: bidA });
      if (r.validB === 'VALID') seen.B.push({ q: order.q, bid: bidB });
      events.push({ leg: leg, i: idx, q: order.q, cap: order.cap, bidA: bidA, bidB: bidB,
        validA: r.validA, validB: r.validB, winner: r.winner, reason: r.reason, profit: r.profit,
        remA: rem.A, remB: rem.B, scoreA: score.A, scoreB: score.B });
    });
    return { seatA: botSeatA.id, seatB: botSeatB.id, events: events, scoreA: score.A, scoreB: score.B, remA: rem.A, remB: rem.B };
  }

  // A duel = same orders twice, seats swapped, capacity reset each leg.
  function playDuel(seed, idX, idY) {
    var orders = genOrders(seed);
    var leg1 = playLeg(seed, orders, BOTS[idX], BOTS[idY], 1);
    var leg2 = playLeg(seed, orders, BOTS[idY], BOTS[idX], 2);
    var totalX = leg1.scoreA + leg2.scoreB, totalY = leg1.scoreB + leg2.scoreA;
    var log = { schema: 'botarena-log-v1', seed: seed, rules: RULES,
      bots: [idX + '@' + BOTS[idX].version, idY + '@' + BOTS[idY].version],
      orders: orders, legs: [leg1, leg2], totals: { X: totalX, Y: totalY } };
    return { seed: seed, idX: idX, idY: idY, orders: orders, legs: [leg1, leg2],
      totalX: totalX, totalY: totalY,
      winner: totalX > totalY ? idX : totalY > totalX ? idY : 'draw',
      log: log, hash: sha256(JSON.stringify(log)) };
  }

  function leaderboard(seed) {
    var rows = {};
    BOT_IDS.forEach(function (id) { rows[id] = { id: id, played: 0, w: 0, d: 0, l: 0, pts: 0, score: 0, capUsed: 0 }; });
    var duels = [];
    for (var a = 0; a < BOT_IDS.length; a++) for (var b = a + 1; b < BOT_IDS.length; b++) {
      var d = playDuel(seed + a * 10 + b, BOT_IDS[a], BOT_IDS[b]);
      duels.push(d);
      var ra = rows[BOT_IDS[a]], rb = rows[BOT_IDS[b]];
      ra.played++; rb.played++; ra.score += d.totalX; rb.score += d.totalY;
      ra.capUsed += (24 - d.legs[0].remA) + (24 - d.legs[1].remB);
      rb.capUsed += (24 - d.legs[0].remB) + (24 - d.legs[1].remA);
      if (d.totalX > d.totalY) { ra.w++; rb.l++; ra.pts += 3; }
      else if (d.totalY > d.totalX) { rb.w++; ra.l++; rb.pts += 3; }
      else { ra.d++; rb.d++; ra.pts++; rb.pts++; }
    }
    var table = BOT_IDS.map(function (id) { var r = rows[id];
      r.avgScore = +(r.score / r.played).toFixed(1); return r; })
      .sort(function (x, y) { return y.pts - x.pts || y.score - x.score || y.w - x.w; });
    return { seed: seed, table: table, duels: duels };
  }

  // Version comparison: X and Y face the same 3 opponents on the same seeds.
  function compare(idX, idY, oppIds, seeds) {
    var changed = [], totX = 0, totY = 0, winsX = 0, winsY = 0, duels = 0;
    oppIds.forEach(function (opp) {
      seeds.forEach(function (seed) {
        var dx = playDuel(seed, idX, opp), dy = playDuel(seed, idY, opp);
        duels++; totX += dx.totalX; totY += dy.totalX;
        if (dx.totalX > dx.totalY) winsX++;
        if (dy.totalX > dy.totalY) winsY++;
        [0, 1].forEach(function (leg) {
          dx.legs[leg].events.forEach(function (ex, i) {
            var ey = dy.legs[leg].events[i];
            // own seat: leg1 own=A, leg2 own=B (seats swapped)
            var own = leg === 0 ? 'A' : 'B';
            var outX = ex.winner === own ? 'own' : ex.winner ? 'opp' : 'none';
            var outY = ey.winner === own ? 'own' : ey.winner ? 'opp' : 'none';
            var profX = outX === 'own' ? ex.profit : 0, profY = outY === 'own' ? ey.profit : 0;
            if (outX !== outY || profX !== profY) changed.push({
              opp: opp, seed: seed, leg: leg + 1, i: i, q: ex.q, cap: ex.cap,
              bidX: leg === 0 ? ex.bidA : ex.bidB, bidY: leg === 0 ? ey.bidA : ey.bidB,
              outX: outX, outY: outY, delta: profY - profX });
          });
        });
      });
    });
    changed.sort(function (a, b) { return Math.abs(b.delta) - Math.abs(a.delta); });
    return { idX: idX, idY: idY, oppIds: oppIds, seeds: seeds, duels: duels,
      totX: totX, totY: totY, winsX: winsX, winsY: winsY, changed: changed };
  }

  // Synchronous SHA-256 (ASCII/UTF-8) so the log hash needs no network/async.
  function sha256(ascii) {
    function rr(v, a) { return (v >>> a) | (v << (32 - a)); }
    var K = [0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
    var H = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
    var bytes = unescape(encodeURIComponent(ascii)), bitLen = bytes.length * 8;
    bytes += '\x80';
    while (bytes.length % 64 !== 56) bytes += '\x00';
    for (var i = 7; i >= 0; i--) bytes += String.fromCharCode(Math.floor(bitLen / Math.pow(2, i * 8)) % 256);
    var w = new Array(64);
    for (var block = 0; block < bytes.length; block += 64) {
      for (var t = 0; t < 16; t++) w[t] = (bytes.charCodeAt(block + t * 4) << 24) | (bytes.charCodeAt(block + t * 4 + 1) << 16) | (bytes.charCodeAt(block + t * 4 + 2) << 8) | bytes.charCodeAt(block + t * 4 + 3);
      for (t = 16; t < 64; t++) {
        var s0 = rr(w[t - 15], 7) ^ rr(w[t - 15], 18) ^ (w[t - 15] >>> 3);
        var s1 = rr(w[t - 2], 17) ^ rr(w[t - 2], 19) ^ (w[t - 2] >>> 10);
        w[t] = (w[t - 16] + s0 + w[t - 7] + s1) | 0;
      }
      var a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
      for (t = 0; t < 64; t++) {
        var S1 = rr(e, 6) ^ rr(e, 11) ^ rr(e, 25), ch = (e & f) ^ (~e & g);
        var temp1 = (h + S1 + ch + K[t] + w[t]) | 0;
        var S0 = rr(a, 2) ^ rr(a, 13) ^ rr(a, 22), maj = (a & b) ^ (a & c) ^ (b & c);
        var temp2 = (S0 + maj) | 0;
        h = g; g = f; f = e; e = (d + temp1) | 0; d = c; c = b; b = a; a = (temp1 + temp2) | 0;
      }
      H = [(H[0] + a) | 0, (H[1] + b) | 0, (H[2] + c) | 0, (H[3] + d) | 0, (H[4] + e) | 0, (H[5] + f) | 0, (H[6] + g) | 0, (H[7] + h) | 0];
    }
    return H.map(function (x) { return ('0000000' + (x >>> 0).toString(16)).slice(-8); }).join('');
  }

  var api = { RULES: RULES, BOTS: BOTS, BOT_IDS: BOT_IDS, genOrders: genOrders,
    resolveOrder: resolveOrder, playDuel: playDuel, leaderboard: leaderboard,
    compare: compare, sha256: sha256 };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.BotArena = api;
})(typeof window !== 'undefined' ? window : globalThis);
