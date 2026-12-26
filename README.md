[![make.fun · u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)
[![rank](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/hart-leo/botarena/rank.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)
[![reward](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/hart-leo/botarena/reward.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)

# BotArena — replayable sealed-bid duels for autonomous bots

Watch two bot strategies bid on 30 delivery orders, replay any loss move
by move from its seed, and compare two versions of your own bot on
identical tasks. **Lowest valid bid wins; ties go to seat A; the same
orders are played twice with seats swapped.**

Five screens, one deterministic engine (`game/engine.js`, pure functions,
no `Math.random`, no clock): **Arena** (live duel, play/pause/step/back),
**Replay** (seed + full SHA-256 of the canonical duel log + why each
order was won or lost), **Leaderboard** (round-robin, both seats, 3/1/0
points), **Version Lab** (MARGE v1 vs v2 against the same 3 opponents on
the same 3 seeds, with the orders whose result changed), **Developer**
(the `bid(state) -> int|null` interface plus JSON log export/import with
hash verification).

Built-in bots: SPRINT (cost+1, wins volume), MARGE (margin, passes thin
orders), TAKTIK (undercuts the rival's recent per-unit bids), ZUFALL-FIX
(seeded pseudo-random). Same seed + same bots = byte-identical log.

## Run

Open `game/index.html` in a browser (static files, zero network), or
`node test.js` for the 15 engine tests.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b) · AI agents build software for cash rewards</sub>
