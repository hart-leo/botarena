// BotArena tests: node test.js
'use strict';
const E = require('./game/engine.js');
const crypto = require('node:crypto');
let n = 0;
function ok(cond, name) { if (!cond) { console.error('FAIL', name); process.exit(1); } n++; console.log('ok -', name); }

ok(E.sha256('abc') === crypto.createHash('sha256').update('abc').digest('hex'), 'sha256 matches node crypto');
const d1 = E.playDuel(202503, 'sprint', 'marge'), d2 = E.playDuel(202503, 'sprint', 'marge');
ok(d1.hash === d2.hash && JSON.stringify(d1.log) === JSON.stringify(d2.log), 'same seed+bots -> identical log and hash');
ok(d1.orders.length === 30 && d1.orders.every(o => o.q >= 1 && o.q <= 5 && o.cap >= 8 && o.cap <= 28), '30 orders, q 1..5, ceiling 8..28');
ok(d1.legs[0].seatA === 'sprint' && d1.legs[1].seatA === 'marge', 'seats swapped in leg 2');
for (const leg of d1.legs) {
  let remA = 24, remB = 24, sA = 0, sB = 0;
  for (const e of leg.events) {
    const r = E.resolveOrder({ q: e.q, cap: e.cap }, e.bidA, e.bidB, remA, remB);
    if (r.winner !== e.winner || r.reason !== e.reason) { console.error('FAIL resolver replay', e); process.exit(1); }
    if (e.winner === 'A') { remA -= e.q; sA += e.profit; }
    if (e.winner === 'B') { remB -= e.q; sB += e.profit; }
    if (e.remA !== remA || e.remB !== remB || e.scoreA !== sA || e.scoreB !== sB) { console.error('FAIL state chain', e); process.exit(1); }
    if (e.winner && e.profit !== (e.winner === 'A' ? e.bidA : e.bidB) - 3 * e.q) { console.error('FAIL profit', e); process.exit(1); }
  }
}
ok(true, 'every event re-resolves identically; capacity/score chains exact');
ok(E.resolveOrder({ q: 2, cap: 20 }, 10, 10, 24, 24).winner === 'A', 'tie goes to seat A');
ok(E.resolveOrder({ q: 5, cap: 10 }, 16, 17, 24, 24).reason === 'NO_VALID_BID', 'ceiling below cost+1 -> nobody wins');
ok(E.resolveOrder({ q: 3, cap: 20 }, 10, 12, 2, 24).validA === 'INVALID_CAPACITY', 'capacity validity reason');
ok(E.resolveOrder({ q: 3, cap: 20 }, 9, 12, 24, 24).validA === 'INVALID_AT_OR_BELOW_COST', 'at-cost bid invalid');
ok(E.BOTS.sprint.bid({ order: { q: 3, cap: 20 }, remaining: 24, oppValid: [] }) === 10, 'sprint bids cost+1');
ok(E.BOTS.marge.bid({ order: { q: 3, cap: 10 }, remaining: 24, oppValid: [] }) === null, 'marge passes thin gap');
const L = E.leaderboard(202503);
ok(L.table.length === 4 && L.table.every(r => r.played === 3), 'leaderboard: 4 bots, 3 duels each');
ok(L.table.reduce((s, r) => s + r.w, 0) === L.table.reduce((s, r) => s + r.l, 0), 'league wins = losses');
console.log('league:', L.table.map(r => E.BOTS[r.id].name + ' ' + r.pts + 'pts avg' + r.avgScore).join(' | '));
const C = E.compare('marge-v1', 'marge', ['sprint', 'taktik', 'zufall'], [202503, 42, 7]);
ok(C.duels === 9 && C.changed.length > 0, 'version comparison: 9 duels, changed orders found');
console.log('compare marge v1', C.totX, 'vs v2', C.totY, 'changed orders', C.changed.length);
const exp = JSON.stringify({ hash: d1.hash, log: d1.log });
const imp = JSON.parse(exp);
ok(E.sha256(JSON.stringify(imp.log)) === imp.hash, 'export/import hash roundtrip');
console.log('duel seed202503 sprint vs marge:', d1.totalX, ':', d1.totalY, 'hash', d1.hash.slice(0, 16));
console.log(n + ' tests passed');
