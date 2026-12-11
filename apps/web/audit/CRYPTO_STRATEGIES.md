# Crypto indicator audit · December 11, 2026

## Existing indicator

The customer portal replays one long/short strategy on five aligned daily CoinLore USD histories. It filters for market breadth, trend and volatility, enters at the next open, and simulates stops, targets or a ten-day timeout. On ambiguous daily candles it gives the stop priority. It requires ten subsequent bars even for an early exit, so recent signals are omitted. The indicator estimates 20 basis points of round-trip cost and does not model borrow or funding.

The December 9 project audit reported zero of five markets passing in either segment of a 365-day CoinLore sample. Its latest six-month sample had only five to seven closed trades per coin. The marker summary now includes compounded net return and the first-entry to last-exit dates. Its trades and observation period differ from the spot comparison below. [Recorded release evidence](https://github.com/sanju245/allsafe-ai-trading/blob/305f3ea0fe630f4edf4c7cefbdf007d1461c3a67/apps/crypto_research/RELEASE_EVIDENCE.md)

## Spot strategy comparison

Five fixed daily rules cover trend following (20/50 SMA and 12/26/9 MACD), breakouts (20-day entry and 10-day exit channel), and mean reversion (Wilder RSI 14 and Bollinger bands 20/2). The displayed rules are independent implementations. No parameters were fitted to the samples. Indicator definitions were checked against the trend, momentum and volatility modules in the Technical Analysis Library. [Indicator reference](https://github.com/bukosabino/ta/tree/a890410710a6e483c9ba08da7f3dd5089e4b9dff/ta)

Each score is the final percentage gain or loss from one unit of cash over 90 completed days. Sixty earlier days initialize the indicators. Signals use information through the preceding close. Trades use the next open, invest the full available cash and incur 0.10% on each side. The last position closes at the final close. Each window starts flat. Drawdown uses daily closing equity and can understate intraday losses. Buy-and-hold uses the same entry day, final close and fees. Cash earns zero. Spreads, slippage and taxes are excluded.

## Historical results

The audit uses three non-overlapping 90-day scoring windows for each of BTC, ETH, BNB, XRP and SOL ending December 31, 2020, March 31, 2021 and June 30, 2021. Three additional BTC/USD windows end December 31, 2025, March 31, 2026 and June 30, 2026. The first dataset is archived USD cryptocurrency history and the second is archived Bitstamp BTC/USD. The portal computes its own rolling scores from the authenticated CoinLore feed. [Five-coin archive](https://github.com/anirban5468/CryptoCurrency-Data-Analysis/tree/555d24f381a84cca9e81d036ca1f908c300aa44e/Data) · [Bitstamp archive](https://github.com/alessiostomeo/btc-cycle-data/tree/b57f460fab1afb82705eb813cee2ef4afb1f6848/bitstamp/1day)

| Rule | Median net return | Positive windows | Beat holding | Worst daily equity drawdown | Windows in cash throughout |
| --- | ---: | ---: | ---: | ---: | ---: |
| Donchian breakout | 70.05% | 13/18 | 9/18 | 37.39% | 1 |
| Moving average | 29.80% | 12/18 | 9/18 | 64.25% | 0 |
| MACD | 19.73% | 14/18 | 8/18 | 65.34% | 0 |
| Bollinger reversion | 0.00% | 5/18 | 6/18 | 54.02% | 6 |
| RSI recovery | 0.00% | 4/18 | 7/18 | 37.30% | 10 |
| Buy and hold | 29.04% | 11/18 | — | 70.36% | 0 |

The five coins share historical market conditions, and the sample overweights the 2020–21 period. The median is across coin-windows, not a portfolio return. In the three recent Bitcoin windows the highest-scoring rule returned −5.20%, −4.54% and +4.71% respectively. Selecting the winner after seeing a window overstates what a trader could have identified beforehand. These results support showing comparisons and their risks. They do not establish a profitable live signal.

## Reproduce

From `apps/web`, run `node scripts/audit-crypto-strategies.mjs` to download the pinned public CSVs, validate each window and print the dates, per-market returns, trade counts, drawdowns, benchmark and original overlay results. Run `node --test tests/cryptoStrategyComparison.test.mjs` to exercise execution timing, fees, warmup, drawdown, zero-trade behavior and terminal liquidation. A separate pandas replay matched the return, drawdown and trade count for all 108 strategy and benchmark rows.
