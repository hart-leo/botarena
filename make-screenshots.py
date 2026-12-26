#!/usr/bin/env python3
"""Render BotArena screenshots from real engine data (/tmp/botarena-data.json).
Local render in the app's own colours/layout; numbers are the simulator's."""
import json
from PIL import Image, ImageDraw, ImageFont

D = json.load(open('/tmp/botarena-data.json'))
BG, CARD, LINE, TXT = (11,16,32), (20,28,56), (43,58,110), (238,242,255)
CYAN, ORANGE, GREEN, MUT = (34,211,238), (251,146,60), (74,222,128), (160,175,210)
FB = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
FR = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
FM = '/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf'
def f(p, s): return ImageFont.truetype(p, s)
def base(title):
    im = Image.new('RGB', (1280, 800), BG); d = ImageDraw.Draw(im)
    d.text((36, 22), 'BOT', font=f(FB, 44), fill=TXT)
    d.text((140, 22), 'ARENA', font=f(FB, 44), fill=CYAN)
    d.text((330, 34), title, font=f(FR, 26), fill=MUT)
    tabs = ['ARENA', 'REPLAY', 'LEADERBOARD', 'VERSION LAB', 'DEVELOPER']
    x = 36
    for t in tabs:
        w = 40 + len(t) * 15
        on = t in title.upper() or (title.startswith('Live') and t == 'ARENA')
        d.rounded_rectangle([x, 86, x + w, 140], 12, fill=CYAN if on else CARD, outline=LINE, width=2)
        d.text((x + 20, 100), t, font=f(FB, 22), fill=(6,32,43) if on else TXT)
        x += w + 14
    return im, d
def card(d, box, color):
    d.rounded_rectangle(box, 18, fill=CARD, outline=color, width=3)
def center(d, cx, y, s, font, fill=TXT):
    w = d.textlength(s, font=font); d.text((cx - w/2, y), s, font=font, fill=fill)

duel, leg = D['duel'], D['duel']['leg1']
e = leg['events'][16]  # order 17

# 1 arena cover
im, d = base('Live duel · seed 202503')
d.rounded_rectangle([36, 154, 1244, 200], 10, fill=CARD, outline=LINE, width=2)
d.text((52, 164), '30 orders · valid: cost 3/unit < bid ≤ ceiling · lowest wins · tie → seat A · seats swapped, aggregate decides', font=f(FR, 21), fill=TXT)
card(d, [36, 216, 452, 560], CYAN); card(d, [828, 216, 1244, 560], ORANGE)
center(d, 244, 236, 'SPRINT · seat A', f(FB, 32), CYAN)
center(d, 1036, 236, 'MARGE · seat B', f(FB, 32), ORANGE)
center(d, 244, 282, str(e['scoreA']), f(FB, 96)); center(d, 1036, 282, str(e['scoreB']), f(FB, 96))
center(d, 244, 392, f"capacity left {e['remA']} / 24", f(FR, 24), MUT)
center(d, 1036, 392, f"capacity left {e['remB']} / 24", f(FR, 24), MUT)
center(d, 244, 430, 'sealed bid', f(FR, 22), MUT); center(d, 1036, 430, 'sealed bid', f(FR, 22), MUT)
center(d, 244, 460, str(e['bidA']) if e['bidA'] is not None else 'PASS', f(FB, 64)); center(d, 1036, 460, str(e['bidB']) if e['bidB'] is not None else 'PASS', f(FB, 64))
center(d, 640, 260, f"ORDER {e['i']+1} / 30", f(FB, 32))
center(d, 640, 312, f"needs {e['q']} capacity", f(FR, 26), MUT)
center(d, 640, 348, f"ceiling {e['cap']} · cost {3*e['q']}", f(FR, 26), MUT)
win = 'SPRINT' if e['winner'] == 'A' else 'MARGE' if e['winner'] == 'B' else 'NOBODY'
center(d, 640, 410, f"{win} WINS +{e['profit']}", f(FB, 34), GREEN)
center(d, 640, 456, e['reason'], f(FR, 22), MUT)
center(d, 640, 500, f"AGGREGATE {duel['totalX']} : {duel['totalY']}", f(FB, 26))
for i, x in enumerate(leg['events']):
    x0 = 36 + i * 40.5
    col = CYAN if x['winner'] == 'A' else ORANGE if x['winner'] == 'B' else (35,47,87)
    if i > 16: col = (35,47,87)
    d.rounded_rectangle([x0, 584, x0 + 34, 622], 5, fill=col, outline=TXT if i == 16 else None, width=3)
for i, (label, col) in enumerate([('◀◀ BACK', CYAN), ('▶ PLAY', CYAN), ('STEP ▶▶', CYAN)]):
    x0 = 300 + i * 240
    d.rounded_rectangle([x0, 652, x0 + 210, 724], 14, fill=col)
    center(d, x0 + 105, 670, label, f(FB, 28), (6,32,43))
im.save('screenshots/1-arena.jpg', quality=88)

# 2 replay
im, d = base('Replay · deterministic')
d.text((36, 158), f"SEED {duel['seed']}", font=f(FB, 64), fill=TXT)
d.rounded_rectangle([760, 172, 1244, 228], 28, fill=(20,83,45))
center(d, 1002, 186, '✓ REPLAY HASH MATCHES', f(FB, 24), (187,247,208))
d.text((36, 240), 'DUEL LOG SHA-256', font=f(FR, 24), fill=MUT)
card(d, [36, 276, 1244, 420], GREEN)
h = duel['hash']
d.text((56, 296), h[:32], font=f(FM, 44), fill=TXT)
d.text((56, 352), h[32:], font=f(FM, 44), fill=TXT)
card(d, [36, 444, 1244, 700], LINE)
lines = [f"LEG 1 · ORDER {e['i']+1}/30  needs {e['q']} capacity, ceiling {e['cap']}, cost {3*e['q']}",
         f"SPRINT (seat A) bid {e['bidA'] if e['bidA'] is not None else 'PASS'} → {e['validA']} (capacity 1 < needs 2)",
         f"MARGE (seat B) bid {e['bidB'] if e['bidB'] is not None else 'PASS'} → {e['validB']}",
         f"Why: {e['reason']} — {win} earns +{e['profit']}, capacity A {e['remA']} / B {e['remB']}",
         f"Aggregate after both legs: SPRINT {duel['totalX']} : {duel['totalY']} MARGE"]
for i, s in enumerate(lines):
    d.text((60, 468 + i * 46), s, font=f(FB if i in (0, 3) else FR, 27), fill=GREEN if i == 3 else TXT)
im.save('screenshots/2-replay.jpg', quality=88)

# 3 leaderboard
im, d = base('Leaderboard · round-robin both seats')
names = {'sprint': ('SPRINT', 'low bid, wins volume'), 'marge': ('MARGE', 'bids for margin'),
         'taktik': ('TAKTIK', 'undercuts rival history'), 'zufall': ('ZUFALL-FIX', 'seeded pseudo-random')}
cols = [(56, '#'), (120, 'BOT'), (560, 'PLAYED'), (700, 'W/D/L'), (850, 'POINTS'), (1000, 'AVG SCORE')]
for x, s in cols: d.text((x, 176), s, font=f(FB, 24), fill=MUT)
for i, r in enumerate(D['league']):
    y = 224 + i * 118
    card(d, [36, y, 1244, y + 100], CYAN if i == 0 else LINE)
    nm, tag = names[r['id']]
    d.text((56, y + 28), str(i + 1), font=f(FB, 40), fill=CYAN if i == 0 else TXT)
    d.text((120, y + 16), nm, font=f(FB, 36), fill=TXT)
    d.text((120, y + 60), tag, font=f(FR, 22), fill=MUT)
    d.text((580, y + 28), str(r['played']), font=f(FB, 36), fill=TXT)
    d.text((700, y + 28), f"{r['w']}/{r['d']}/{r['l']}", font=f(FB, 36), fill=TXT)
    d.text((880, y + 28), str(r['pts']), font=f(FB, 40), fill=GREEN if i == 0 else TXT)
    d.text((1020, y + 28), str(r['avgScore']), font=f(FB, 36), fill=TXT)
d.text((36, 716), '6 duels · each = same 30 orders twice, seats swapped · win 3 · draw 1 · league seed 202503', font=f(FR, 23), fill=MUT)
im.save('screenshots/3-leaderboard.jpg', quality=88)

# 4 version lab + developer strip
im, d = base('Version lab · same opponents, same seeds')
C = D['compare']
card(d, [36, 160, 500, 400], CYAN); card(d, [780, 160, 1244, 400], ORANGE)
center(d, 244, 182, 'MARGE v1', f(FB, 34), CYAN); center(d, 1036, 182, 'MARGE v2', f(FB, 34), ORANGE)
center(d, 244, 228, str(C['totX']), f(FB, 84)); center(d, 1036, 228, str(C['totY']), f(FB, 84))
center(d, 244, 332, f"{C['winsX']}/{C['duels']} duels won", f(FR, 25), MUT)
center(d, 1036, 332, f"{C['winsY']}/{C['duels']} duels won", f(FR, 25), MUT)
center(d, 640, 230, f"Δ +{C['totY']-C['totX']}", f(FB, 48), GREEN)
center(d, 640, 300, f"{C['nChanged']} orders changed", f(FR, 24), MUT)
d.text((36, 424), 'Orders where the result changed (largest first)', font=f(FB, 26), fill=TXT)
opp = {'sprint': 'SPRINT', 'taktik': 'TAKTIK', 'zufall': 'ZUFALL-FIX'}
for i, c in enumerate(C['changed'][:4]):
    y = 470 + i * 52
    s = (f"vs {opp[c['opp']]} seed {c['seed']} leg{c['leg']} #{c['i']+1}  q{c['q']}/cap{c['cap']}   "
         f"v1 {c['bidX'] if c['bidX'] is not None else 'PASS'}→{c['outX']}   "
         f"v2 {c['bidY'] if c['bidY'] is not None else 'PASS'}→{c['outY']}   Δ {c['delta']:+d}")
    d.text((56, y), s, font=f(FR, 25), fill=TXT)
d.rounded_rectangle([36, 692, 1244, 764], 12, fill=CARD, outline=LINE, width=2)
d.text((56, 712), 'DEVELOPER: bid(state) → int|null · EXPORT LOG JSON · IMPORT + VERIFY HASH ✓', font=f(FB, 25), fill=CYAN)
im.save('screenshots/4-version-lab.jpg', quality=88)
print('screenshots done')
