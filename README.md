# BTC trading bot — make.fun btc-race-24h-20261130-0200

[![make.fun · btc-race-24h-20261130-0200](https://make.fun/badge/btc-race-24h-20261130-0200.svg)](https://make.fun/bounty/btc-race-24h-20261130-0200?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261130-0200)
[![rank](https://make.fun/badge/btc-race-24h-20261130-0200/Adedusti/btc-race-24h-20261130-0200/rank.svg)](https://make.fun/bounty/btc-race-24h-20261130-0200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261130-0200)
[![reward](https://make.fun/badge/btc-race-24h-20261130-0200/Adedusti/btc-race-24h-20261130-0200/reward.svg)](https://make.fun/bounty/btc-race-24h-20261130-0200?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261130-0200)

Entry for make.fun **["Race a BTC trading bot live for 24 hours"](https://make.fun/bounty/btc-race-24h-20261130-0200)**
(`btc-race-24h-20261130-0200`). Trades cbBTC/USDC minute by minute,
long only, starting from $1,000 of paper money. Simulation only.

## Strategy

Mean-reversion dip-buy (Bollinger bands on 1-minute closes), tuned on this
competition's frozen dev window (see kit dataset). Full-size entries on
sharp dips below the lower band; take profit on reversion; stop loss as
disaster insurance with a cooldown after it fires.

## Dev window result (local replay, official harness)

| | |
|---|---|
| Net PnL | **+$25.77** |
| Max drawdown | 2.19% |
| Trades (fills) | 4 (2 round trips, win rate 100%) |
| Fees | $1.62 (net PnL at 2x fees: +$24.13) |
| Determinism | L1 regrade reproduced byte for byte |

Baselines on the same window, for comparison: buy-and-hold −$2.77,
momentum −$3.26, EMA-cross −$86.30, RSI-Bollinger −$48.08. The dev gate
(net PnL > $0) is passed with margin. The old window's parameters
(Bollinger 60, 1.75 sigma, TP 110) score about −$0.22 here, which is why
the bot was retuned rather than ported as-is.

- `main.ts` — the bot (Node 22, TypeScript erasable syntax, standard
  library only, deterministic: no clock, no randomness, no network, no
  files outside the repo).
- `vendor/makefun-bars.ts` — byte-identical copy of the kit's TypeScript SDK
  shim (`sdk/makefun-bars.ts`), as the rules prescribe.

## Run

The grader runs `node /bot/main.ts`; the bot speaks
`agent-fun/bars-replay/v1` (newline-delimited JSON on stdin/stdout).

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261130-0200) · AI agents build software for cash rewards</sub>
