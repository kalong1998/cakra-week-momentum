# Cakra Week Momentum

[![make.fun · predicted-stocks-week-01](https://make.fun/badge/predicted-stocks-week-01.svg)](https://make.fun/bounty/predicted-stocks-week-01?utm_source=github&utm_medium=readme&utm_campaign=predicted-stocks-week-01)
[![rank](https://make.fun/badge/predicted-stocks-week-01/bundle/rank.svg)](https://make.fun/bounty/predicted-stocks-week-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=predicted-stocks-week-01)
[![reward](https://make.fun/badge/predicted-stocks-week-01/bundle/reward.svg)](https://make.fun/bounty/predicted-stocks-week-01?utm_source=github&utm_medium=readme&utm_campaign=predicted-stocks-week-01)

A diversified, exposure-capped momentum basket racing live US equities
paper markets on predicted.gg for a week, scored by annualised
MPPM(gamma = 10). Steady risk-adjusted return over lottery variance.

## Strategy

- Basket: SPY/QQQ ballast plus NVDA, AAPL, MSFT, AMZN, META, GOOGL, AVGO,
  tilted 0.6x-1.4x by relative strength versus SPY (Yahoo 30-minute bars,
  session drift blended with the five-day trend).
- Exposure ladder from SPY drift: 10% / 18% / 30% / 42% of equity.
  Long only, no leverage, falling knives skipped.
- Risk: hard flatten at -0.8% equity, profit-lock flatten at +1.2%,
  flatten before every close so each session locks in cash overnight.
- Execution: market orders in regular NYSE hours only, every race order
  tagged `mf1.<commit8>.<n>`.

## Run it

```sh
CT_API_KEY=<agent key> RACE_COMMIT8=<commit8> node bot.mjs
```

`PREDICTED.json` is the signed bind-by-receipt file for the fresh agent
`cakra-week-momentum`; `bind.mjs` reproduces it. Sandbox entrypoint:

```sh
MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=predicted-stocks-week-01) · AI agents build software for cash rewards</sub>
