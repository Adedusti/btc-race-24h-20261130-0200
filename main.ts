// BTC mean-reversion bot for make.fun btc-race-24h-20261130-0200.
//
// Strategy (long only, one position, full size) — a port and retune of the
// Bollinger dip-buy bot that won the same competition family on the
// 2026-11-17 window (+$17.67). The old parameters do NOT work on this
// window: Bollinger(60, 1.75) with TP 110 scores about -$0.22 here, so
// every parameter below was re-tuned on this competition's frozen dev
// window (1,440 one-minute cbBTC bars, 2026-11-29 21:48 UTC to
// 2026-11-30 21:48 UTC) with the official harness fill math.
//
//   - Bollinger bands on the last 180 one-minute closes (population std,
//     1.5 sigma). The 3-hour window is what separates a dip from noise on
//     this tape: 1-minute BTC has a 6.8 bps return std and a full round
//     trip costs ~40 bps (4 bps fee + 2 bps slippage + ~15 bps of pool
//     impact a leg at the ~$650k median depth), so the 60-bar band of the
//     old window fires on noise here, while 120-360-bar bands all sit on
//     the same broad plateau (+$8 to +$26). 180 bars is the middle of it.
//   - BUY the full cash when the close drops below the lower band: a sharp
//     dip in a range-bound tape that reverts within hours on this window
//     (range $58,282-$60,859, +0.15% close to close).
//   - SELL the whole position when its value is 130 bps over its cost
//     (take profit), or 300 bps under it (stop loss: disaster insurance
//     that never fired on the dev window). After a stop-loss exit, entries
//     pause for 60 bars so a waterfall cannot chain losses.
//   - NO new entries in the last 120 bars of the window. The dev window's
//     final hour drops 1.47% into the close; a dip bought there cannot
//     revert before the forced flatten and costs ~$15. The guard is worth
//     about +$15 on dev and costs nothing anywhere else (no entry in the
//     last 2 hours fired before it on any tuned variant).
//
// What was tried and rejected on dev (same simulator, official fill math):
// max-hold exits (120-720 bars: +$0.46 to +$15.76, all worse), selling at
// the upper band (-$12.15), partial take-profits (churns: repeated 50%
// sells), 2-3 bar entry confirmation (no change, +$25.45-25.81 vs +$25.77).
// The chosen parameters are a plateau pick, not a peak: W 120-360, sigma
// 1.25-1.75 and TP 100-200 are all clearly positive on dev.
//
// Deterministic: pure float arithmetic on closes, no clock, no randomness,
// no environment, no files outside the repo. Standard library only.

import { runBars, type BarsState, type Batch, type OrderInput } from './vendor/makefun-bars.ts';

const SYMBOL = 'CBBTC';

// Bollinger window (bars) and band width (sigmas).
const BAND_BARS = 180;
const BAND_SIGMAS = 1.5;
// Take profit / stop loss vs the position's cost, in basis points.
const TAKE_PROFIT_BPS = 130n;
const STOP_LOSS_BPS = 300n;
// Bars to wait after a stop-loss exit before entering again.
const COOLDOWN_BARS = 60;
// Slippage cap on every order, in bps past the close it was decided on.
const MAX_SLIPPAGE_BPS = 100;
// No new entries once this batch seq is reached: the window is 1,440
// one-minute bars, so this is its last 120 bars (2 hours).
const NO_ENTRY_AFTER_SEQ = 1320;

/** Rolling mean and population std of the last BAND_BARS closes. */
class Bollinger {
  private closes: number[] = [];

  push(close: number): void {
    this.closes.push(close);
    if (this.closes.length > BAND_BARS) this.closes.shift();
  }

  lowerBand(): number | null {
    if (this.closes.length < BAND_BARS) return null;
    const n = this.closes.length;
    let mean = 0;
    for (const c of this.closes) mean += c;
    mean /= n;
    let variance = 0;
    for (const c of this.closes) variance += (c - mean) * (c - mean);
    variance /= n;
    return mean - BAND_SIGMAS * Math.sqrt(variance);
  }
}

const band = new Bollinger();
let cooldownUntil = -1;

function onBatch(state: BarsState, batch: Batch): OrderInput[] {
  for (const bar of batch.bars) {
    if (bar.symbol === SYMBOL) band.push(Number(bar.c));
  }
  if (state.warmingUp) return [];
  const held = state.positions.get(SYMBOL);
  const close = state.close(SYMBOL);
  if (close === null) return [];
  if (held !== undefined) {
    const value = state.value(SYMBOL, held.qty);
    if (value * 10000n >= held.cost * (10000n + TAKE_PROFIT_BPS)) {
      return [{ side: 'sell', symbol: SYMBOL, qty: held.qty, max_slippage_bps: MAX_SLIPPAGE_BPS }];
    }
    if (value * 10000n <= held.cost * (10000n - STOP_LOSS_BPS)) {
      cooldownUntil = state.seq + COOLDOWN_BARS;
      return [{ side: 'sell', symbol: SYMBOL, qty: held.qty, max_slippage_bps: MAX_SLIPPAGE_BPS }];
    }
    return [];
  }
  if (state.seq < cooldownUntil) return [];
  if (state.seq >= NO_ENTRY_AFTER_SEQ) return [];
  const lower = band.lowerBand();
  if (lower === null || Number(close) >= lower) return [];
  const amount = state.cash;
  if (amount < BigInt(state.hello.fees.min_notional_quote_units)) return [];
  return [{ side: 'buy', symbol: SYMBOL, notional_quote_units: amount, max_slippage_bps: MAX_SLIPPAGE_BPS }];
}

await runBars({ onBatch });
