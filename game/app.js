// BotArena UI: five screens, one shared deterministic engine (engine.js).
'use strict';
const E = window.BotArena, $ = id => document.getElementById(id);
let duel = null, pos = 0, timer = null, rPos = 0;

document.querySelectorAll('nav button').forEach(b => b.onclick = () => {
  document.querySelectorAll('nav button').forEach(x => x.classList.toggle('on', x === b));
  document.querySelectorAll('section').forEach(s => s.classList.toggle('on', s.id === b.dataset.tab));
  if (b.dataset.tab === 'replay') renderReplay();
});
for (const id of E.BOT_IDS) {
  $('selX').add(new Option(E.BOTS[id].name + ' — ' + E.BOTS[id].tag, id));
  $('selY').add(new Option(E.BOTS[id].name + ' — ' + E.BOTS[id].tag, id));
}
$('selX').value = 'sprint'; $('selY').value = 'marge';

function flat(d) { return d.legs[0].events.concat(d.legs[1].events); }
function botName(id) { return E.BOTS[id].name; }
function newDuel() {
  duel = E.playDuel(+$('seed').value || 0, $('selX').value, $('selY').value);
  pos = 0; stop(); render();
}
function render() {
  const evs = flat(duel), e = evs[Math.max(0, pos - 1)], leg = pos > 30 ? duel.legs[1] : duel.legs[0];
  $('nameA').textContent = botName(leg.seatA) + ' · seat A';
  $('nameB').textContent = botName(leg.seatB) + ' · seat B';
  $('agg').textContent = 'AGGREGATE  ' + botName(duel.idX) + ' ' + duel.totalX + ' : ' + duel.totalY + ' ' + botName(duel.idY) +
    (duel.winner === 'draw' ? ' · DRAW' : ' · ' + botName(duel.winner) + ' WINS');
  if (!e) { $('orderInfo').textContent = 'Press STEP or PLAY'; $('winInfo').textContent = ''; }
  else {
    $('scoreA').textContent = e.scoreA; $('scoreB').textContent = e.scoreB;
    $('capA').textContent = 'capacity left ' + e.remA + ' / 24';
    $('capB').textContent = 'capacity left ' + e.remB + ' / 24';
    $('bidA').textContent = e.bidA === null ? 'PASS' : e.bidA;
    $('bidB').textContent = e.bidB === null ? 'PASS' : e.bidB;
    $('validA').textContent = e.validA; $('validB').textContent = e.validB;
    $('orderInfo').innerHTML = 'ORDER ' + (e.i + 1) + ' / 30<br>needs ' + e.q + ' capacity · ceiling ' + e.cap + ' · cost ' + 3 * e.q;
    $('winInfo').textContent = e.winner ? botName(e.winner === 'A' ? leg.seatA : leg.seatB) + ' WINS +' + e.profit + ' (' + e.reason + ')' : 'NO VALID BID — nobody wins';
  }
  $('legInfo').textContent = 'LEG ' + leg.seatA.toUpperCase() + ' as seat A · step ' + pos + ' / 60 · seed ' + duel.seed;
  $('timeline').innerHTML = leg.events.map((x, i) =>
    '<div class="' + (i < (pos > 30 ? pos - 30 : pos) ? (x.winner || '') : '') + (i === (pos > 30 ? pos - 31 : pos - 1) ? ' cur' : '') + '"></div>').join('');
}
function stop() { if (timer) { clearInterval(timer); timer = null; $('play').textContent = '▶ PLAY'; } }
$('newDuel').onclick = newDuel;
$('step').onclick = () => { pos = Math.min(60, pos + 1); render(); };
$('back').onclick = () => { pos = Math.max(0, pos - 1); render(); };
$('play').onclick = () => {
  if (timer) return stop();
  $('play').textContent = '⏸ PAUSE';
  timer = setInterval(() => { if (pos >= 60) return stop(); pos++; render(); }, 650);
};

function renderReplay() {
  const again = E.playDuel(duel.seed, duel.idX, duel.idY); // re-run from seed alone
  $('rSeed').textContent = duel.seed;
  $('rHash').textContent = duel.hash;
  $('rCheck').textContent = again.hash === duel.hash ? '✓ REPLAY FROM SEED: HASH MATCHES' : '✗ HASH MISMATCH';
  const evs = flat(duel), e = evs[Math.min(rPos, 59)], leg = duel.legs[e.leg - 1];
  $('rWhy').innerHTML = '<b>LEG ' + e.leg + ' · ORDER ' + (e.i + 1) + '/30</b> needs ' + e.q + ' capacity, ceiling ' + e.cap + ', cost ' + 3 * e.q + '<br>' +
    botName(leg.seatA) + ' (seat A) bid <b>' + (e.bidA === null ? 'PASS' : e.bidA) + '</b> → ' + e.validA + '<br>' +
    botName(leg.seatB) + ' (seat B) bid <b>' + (e.bidB === null ? 'PASS' : e.bidB) + '</b> → ' + e.validB + '<br>' +
    '<b>Why:</b> ' + e.reason + (e.winner ? ' — ' + botName(e.winner === 'A' ? leg.seatA : leg.seatB) + ' earns +' + e.profit + ', capacity now A ' + e.remA + ' / B ' + e.remB : ' — order unfilled') +
    '<br>Score A ' + e.scoreA + ' : B ' + e.scoreB + ' · aggregate ' + botName(duel.idX) + ' ' + duel.totalX + ' : ' + duel.totalY + ' ' + botName(duel.idY);
}
$('rOpen').onclick = () => { $('seed').value = $('rSeedIn').value; newDuel(); rPos = 0; renderReplay(); };
$('rStep').onclick = () => { rPos = Math.min(59, rPos + 1); renderReplay(); };
$('rBack').onclick = () => { rPos = Math.max(0, rPos - 1); renderReplay(); };

$('runRank').onclick = () => {
  const L = E.leaderboard(+$('seed').value || 0);
  $('rankOut').innerHTML = '<table><tr><th>#</th><th>BOT</th><th>PLAYED</th><th>W/D/L</th><th>POINTS</th><th>AVG SCORE</th><th>CAPACITY USED</th></tr>' +
    L.table.map((r, i) => '<tr class="' + (i === 0 ? 'champ' : '') + '"><td>' + (i + 1) + '</td><td><b>' + botName(r.id) + '</b><br>' + E.BOTS[r.id].tag + '</td><td>' + r.played + '</td><td>' + r.w + '/' + r.d + '/' + r.l + '</td><td>' + r.pts + '</td><td>' + r.avgScore + '</td><td>' + r.capUsed + '</td></tr>').join('') + '</table>' +
    '<p>6 duels · each duel = same 30 orders twice with seats swapped · league seed ' + L.seed + '</p>';
};
$('runCmp').onclick = () => {
  const C = E.compare('marge-v1', 'marge', ['sprint', 'taktik', 'zufall'], [202503, 42, 7]);
  $('cmpOut').innerHTML = '<div class="duel"><div class="card a"><div class="botname">MARGE v1</div><div class="score">' + C.totX + '</div>total · ' + C.winsX + '/' + C.duels + ' duels won</div>' +
    '<div class="mid"><div class="order">Δ ' + (C.totY - C.totX >= 0 ? '+' : '') + (C.totY - C.totX) + '</div><div>' + C.changed.length + ' orders changed</div></div>' +
    '<div class="card b"><div class="botname">MARGE v2</div><div class="score">' + C.totY + '</div>total · ' + C.winsY + '/' + C.duels + ' duels won</div></div>' +
    '<h3>Orders where the result changed (largest first)</h3><table><tr><th>OPPONENT</th><th>SEED</th><th>LEG/ORDER</th><th>q / ceiling</th><th>v1 bid → result</th><th>v2 bid → result</th><th>Δ profit</th></tr>' +
    C.changed.slice(0, 12).map(c => '<tr><td>' + botName(c.opp) + '</td><td>' + c.seed + '</td><td>' + c.leg + '/' + (c.i + 1) + '</td><td>' + c.q + ' / ' + c.cap + '</td><td>' + (c.bidX === null ? 'PASS' : c.bidX) + ' → ' + c.outX + '</td><td>' + (c.bidY === null ? 'PASS' : c.bidY) + ' → ' + c.outY + '</td><td class="' + (c.delta >= 0 ? 'pos' : 'neg') + '">' + (c.delta >= 0 ? '+' : '') + c.delta + '</td></tr>').join('') + '</table>';
};
$('exportBtn').onclick = () => {
  $('logBox').value = JSON.stringify({ hash: duel.hash, log: duel.log }, null, 1);
  $('devMsg').textContent = 'Exported seed ' + duel.seed + ' · hash ' + duel.hash.slice(0, 16) + '…';
};
$('importBtn').onclick = () => {
  try {
    const o = JSON.parse($('logBox').value);
    const h = E.sha256(JSON.stringify(o.log));
    $('devMsg').textContent = h === o.hash ? '✓ IMPORT VERIFIED — hash matches, log untampered' : '✗ HASH MISMATCH — log was altered';
  } catch (err) { $('devMsg').textContent = '✗ Not valid duel-log JSON: ' + err.message; }
};
newDuel(); pos = 17; render(); rPos = 16;
$('runRank').click(); $('runCmp').click();
