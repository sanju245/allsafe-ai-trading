# Website audit · 13 December 2026

The audit started from main at `56aaf87`. Chromium exercised the Next.js production build with anonymous, customer and administrator sessions. Authentication, account changes, email responses and market outages used local fixtures. Historical crypto signal checks used archived prices with the browser clock set to the corresponding date.

## Defects repaired

| Area | Reproduction and verified outcome |
| --- | --- |
| Crypto full screen | Open a coin with a confirmed crossover and select **Full screen**. The expanded view now includes the same BUY or SELL, UTC date and close as the inline view. When no crossover qualifies, it explains the available history. The exit button has readable contrast, and closing the dialog returns keyboard focus to its opener. |
| Chart accessibility | The daily chart contained a keyboard-accessible attribution link inside a container exposed as a single image. The container is now a named group, so the chart and its attribution remain available to assistive technology. |
| Admin applications | With 26 applications, open page two and remove its sole application. The queue now returns to the first page and displays the remaining 25. Delivery notices distinguish pending, sent and failed email responses. |
| Small-screen navigation | The How It Works page measured 372 pixels across in a 320-pixel viewport. Its header now wraps, keeping sign-in and the navigation menu reachable at that width. |
| Public pages and account details | Improved the contrast of publication dates on both chart guides. Inline links in the IPO and crypto source credits have an underline. Account details now expose valid term-and-description groups. The IPO tracker uses the retrieval timestamp for subscription freshness. The previously failing lint check passes. |

## Coverage

| Surface | Checks exercised |
| --- | --- |
| Public routes and navigation | Home, How It Works, privacy, both chart guides, the IPO tracker, customer and admin sign-in, and the two password pages. Verified internal destinations and fragments, chart-preview controls, the mobile menu and the interactive signal explanations. Checked sitemap, robots, health and a missing route. |
| Access and customer account | Anonymous entry to the terminal, crypto alias, both index charts, account and admin. Tested registration, email-code resend, application submission, password recovery, password setup, sign-in return destination, password changes, warning-history pagination and recovery from a failed request. |
| Index terminal | Nifty 50 and Bank Nifty, live and historic views, both data providers, chart intervals, candlesticks and Heikin Ashi, confirmed markers, zoom, drag, fit, full screen and sign-out across tabs. Checked delayed history, stale quotes, a newly closed candle and refresh failure. |
| Crypto terminal | BTC, ETH, BNB, XRP and SOL. Compared signal side and date with a separate moving-average calculation and checked that the canvas actually drew BUY and SELL labels on desktop and mobile. Exercised chart modes, crossover history, full screen, retry, insufficient history and a missing coin feed. Tested the authenticated server route with fixture upstream responses for all five coins. |
| Admin directory and applications | Create, search and filter accounts. Open and refresh sign-in history. Test individual and broadcast warnings, pause and resume, and cancelled and confirmed deletion. Test approval, resumed approval, decline, email retry and resend, removal, pagination, history and refresh after failure. |
| IPO tracker | Desktop table, mobile cards, listing-results button, text search, market and status filters, empty results and an unavailable upstream provider. |

## Verification

- 69 web tests and 356 API tests passed. Lint, TypeScript and the production build passed. The backend suite emitted one Starlette test-client deprecation warning.
- 62 general browser checks and 16 account and admin action sequences passed. The general run recorded zero uncaught page errors.
- The layout sweep covered 320, 390, 768 and 1366 pixels. The final automated WCAG A/AA scan of 20 mobile page and dialog states reported zero violations with reduced motion enabled. All 25 collected internal link destinations resolved.
- The chart regression suite includes a repeatable full-screen crypto check. From the repository root, run `node apps/web/scripts/browser-chart-audit.mjs` with the browser prerequisites listed in that script.

The cloud proxy returned HTTP 403 before connecting to the production website. Production sessions, real email delivery and current CoinLore and IPO quotes remain unverified. The historical replay establishes whether the chart displays a qualifying crossover. It does not measure the profitability of a live trade.
