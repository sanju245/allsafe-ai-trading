"use client";

import { memo, useState } from "react";
import Link from "next/link";
import BrandLink from "@/components/BrandLink";
import { useAuth } from "@/components/auth/AuthProvider";
import LandingChartPreview from "@/components/landing/LandingChartPreview";
import { useApiHealth } from "@/components/useApiHealth";
import IndianMarketStatusBadge from "@/components/landing/IndianMarketStatusBadge";
import LiveIstClock from "@/components/landing/LiveIstClock";
import AccountRequestButton from "@/components/landing/AccountRequestButton";

type ExampleMode = "BUY" | "SELL" | "WAIT";
const CREATOR_NAME = "Sanjay Singh";
const CONTRIBUTION_AMOUNT = 250;
const CONTRIBUTION_UPI_ID = "8240770247@upi";
const CONTRIBUTION_QUERY = new URLSearchParams({
  pa: CONTRIBUTION_UPI_ID,
  pn: CREATOR_NAME,
  am: CONTRIBUTION_AMOUNT.toFixed(2),
  cu: "INR",
  tn: "AllSafe AI Trading contribution",
}).toString().replaceAll("+", "%20");

const CHECK_NAMES = [
  "Candidate direction",
  "Trend agreement",
  "Momentum range",
  "Momentum direction",
  "Final trend filter",
];

const EXAMPLES: Record<ExampleMode, { summary: string; checks: string[] }> = {
  BUY: {
    summary: "A candidate BUY direction and four matching confirmations produce a BUY analysis output.",
    checks: ["BUY candidate", "Confirms BUY", "Confirms BUY", "Confirms BUY", "Confirms BUY"],
  },
  SELL: {
    summary: "A candidate SELL direction and four matching confirmations produce a SELL analysis output.",
    checks: ["SELL candidate", "Confirms SELL", "Confirms SELL", "Confirms SELL", "Confirms SELL"],
  },
  WAIT: {
    summary: "When the required checks disagree, the result is Wait. If there is too little history to run the checks, the terminal shows Data unavailable.",
    checks: ["BUY candidate", "Confirms BUY", "No agreement", "Confirms BUY", "No agreement"],
  },
};

const FEATURES = [
  {
    title: "Confirmed candle analysis",
    text: "Review completed 15-minute candles for NIFTY 50 and BANK NIFTY. The candle still forming is kept separate.",
  },
  {
    title: "A clear decision state",
    text: "See Buy, Sell, or Wait once the checks have run. The terminal also tells you when there is too little data for a decision.",
  },
  {
    title: "Visible feed status",
    text: "Check whether market data is connected and current before interpreting an analysis output. Stale or unavailable data is identified.",
  },
];

function LandingPage() {
  const { session } = useAuth();
  const [exampleMode, setExampleMode] = useState<ExampleMode>("WAIT");
  const { status, marketCalendar, serverTimeOffsetMs } = useApiHealth();
  const example = EXAMPLES[exampleMode];

  return (
    <div className="landing-page selection:bg-ui-green/30">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-emerald-400 focus:px-4 focus:py-3 focus:text-ui-ink"
      >
        Skip to main content
      </a>

      <header className="as-topbar">
        <div className="as-container as-topbar-inner">
          <BrandLink />
          <nav aria-label="Primary navigation" className="as-nav-group landing-navigation">
            <Link href="/what-we-done" className="as-nav-link">How It Works</Link>
            <a href="#market-preview" className="as-nav-link">Preview</a>
            <a href="#crypto-markets" className="as-nav-link">Crypto</a>
            <Link href="/ipo-gmp" className="as-nav-link">IPO GMP</Link>
            <a href="#contribute" className="as-nav-link">Contribute</a>
          </nav>
          <Link href={session ? "/terminal" : "/login"} className="as-button as-button--quiet">
            {session ? "Open Terminal" : "Customer Sign In"}
          </Link>
        </div>
      </header>

      <main id="main-content">
        <section className="landing-hero">
          <div className="as-container">
            <div className="landing-hero-inner">
              <div>
                <p className="as-kicker">NIFTY 50 · BANK NIFTY</p>
                <h1>Nifty 50 &amp; Bank Nifty analysis. <span>15-minute NSE charts.</span></h1>
              </div>
              <div>
                <p className="landing-hero-copy">Review completed 15-minute NSE index candles, see where Buy and Sell signals appeared, and check market-data freshness. AllSafe provides read-only educational analysis, not broker order execution.</p>
                <Link href="/what-we-done" className="as-link mt-3 inline-flex min-h-11 items-center text-sm font-semibold">Explore how the analysis works <span className="ml-2" aria-hidden="true">↗</span></Link>
              </div>
            </div>
            <section id="crypto-markets" aria-labelledby="crypto-markets-title" className="as-panel my-6 scroll-mt-6 border border-emerald-400/30 p-5 sm:p-7">
              <div className="flex flex-wrap items-center gap-3">
                <p className="as-pill as-pill--green">AVAILABLE NOW</p>
                <p className="as-kicker">CRYPTO MARKET · 24/7</p>
              </div>
              <h2 id="crypto-markets-title" className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">Cryptocurrency market analysis is now available</h2>
              <p className="mt-3 max-w-3xl text-sm leading-relaxed text-ui-muted">Explore cryptocurrency markets, which operate 24/7, with daily price charts, BUY and SELL crossover signals, and historical strategy comparisons.</p>
              <ul aria-label="Supported cryptocurrency markets" className="mt-5 flex flex-wrap gap-2">
                {["Bitcoin (BTC)", "Ethereum (ETH)", "BNB", "XRP", "Solana (SOL)"].map((coin) => (
                  <li key={coin} className="as-inset rounded-lg px-3 py-2 text-sm font-semibold">{coin}</li>
                ))}
              </ul>
              <p className="mt-4 text-xs leading-relaxed text-ui-muted">Signals use completed daily candles; historical simulations are for educational analysis only. Prices may be delayed. No broker order execution or guaranteed returns.</p>
              <p className="mt-4 text-sm font-medium text-ui-muted">Cryptocurrency charts and daily signals are available in the customer portal after sign-in.</p>
              <Link href="/terminal/crypto" className="as-button as-button--primary mt-4 inline-flex">Explore Cryptocurrency</Link>
            </section>
            <section className="as-panel my-6 p-5 sm:p-7" aria-labelledby="ipo-gmp-title">
              <p className="as-kicker">PUBLIC IPO RESEARCH · NO LOGIN REQUIRED</p>
              <h2 id="ipo-gmp-title" className="mt-3 text-2xl font-bold">Grey Market Premium for IPOs</h2>
              <p className="mt-3 text-sm text-ui-muted">Explore unofficial IPO premiums, estimated listing prices and how to interpret them. GMP is not an exchange price or a guaranteed listing gain.</p>
              <Link href="/ipo-gmp" className="as-button as-button--primary mt-4 inline-flex">View IPO GMP</Link>
            </section>
            <div id="market-preview" className="landing-preview-grid">
              <aside className="landing-access" aria-labelledby="landing-access-title">
                <h2 id="landing-access-title">Get access to AllSafe</h2>
                <ol>
                  <li>Choose your email and password.</li>
                  <li>Verify your email address.</li>
                  <li>Sign in once your account is approved.</li>
                </ol>
                <div className="landing-access-actions">
                  <AccountRequestButton />
                  <Link href={session ? "/terminal" : "/login"} className="as-link">
                    {session ? "Open your terminal" : "Already approved? Sign in"}
                  </Link>
                </div>
              </aside>
              <LandingChartPreview />
            </div>
            <div className="landing-health">
              <LiveIstClock serverTimeOffsetMs={serverTimeOffsetMs} />
              <IndianMarketStatusBadge calendar={marketCalendar} serverTimeOffsetMs={serverTimeOffsetMs} />
              <div className="landing-account-service">
                <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-ui-muted">Account service</p>
                <p role="status" className={`as-pill mt-2 ${status === "online" ? "as-pill--green" : "as-pill--amber"}`}>
                  {status === "checking" ? "Checking…" : status === "online" ? "Reachable" : "Currently unavailable"}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-ui-muted">Sign-in and application service</p>
              </div>
            </div>
          </div>
        </section>

        <section className="as-container landing-section">
          <h2>Learn to read NSE index charts</h2>
          <p className="mt-3 text-sm leading-relaxed text-ui-muted">Explore educational guides to completed candles, index comparisons and data freshness.</p>
          <div className="mt-5 flex flex-wrap gap-4">
            <Link className="as-link font-semibold" href="/nifty-50-bank-nifty-charts">Nifty 50 and Bank Nifty chart guide</Link>
            <Link className="as-link font-semibold" href="/candlestick-chart-guide">How to read candlestick charts</Link>
          </div>
        </section>

        <section id="features" className="as-container landing-section">
          <h2>What you’ll see in the terminal</h2>
          <div className="landing-features mt-6">
            {FEATURES.map((feature) => (
              <article key={feature.title} className="as-panel landing-feature">
                <h3 className="text-lg font-semibold">{feature.title}</h3>
                <p className="mt-3 text-sm leading-relaxed text-ui-muted">{feature.text}</p>
              </article>
            ))}
          </div>
        </section>

        <section id="dashboard-preview" className="landing-example scroll-mt-6">
          <div className="as-container landing-section">
            <div className="max-w-2xl">
              <h2>How a signal is confirmed</h2>
              <p className="mt-3 text-sm leading-relaxed text-ui-muted">Choose a sample decision to see how its checks work.</p>
              <p className="as-pill as-pill--amber mt-3" aria-label="ILLUSTRATIVE TERMINAL SIMULATION">NOT LIVE MARKET PRICES</p>
            </div>
            <div className="as-panel mt-6 grid gap-6 p-5 sm:p-7 lg:grid-cols-[0.7fr_1.3fr]">
              <div>
                <fieldset>
                  <legend className="text-sm font-semibold text-ui-muted">Choose an example</legend>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {(["WAIT", "BUY", "SELL"] as const).map((mode) => (
                      <button type="button" key={mode} aria-pressed={exampleMode === mode} onClick={() => setExampleMode(mode)} className={`as-button ${exampleMode === mode ? "as-button--primary" : "as-button--quiet"}`}>{mode}</button>
                    ))}
                  </div>
                </fieldset>
                <div aria-live="polite" aria-atomic="true" className="mt-6">
                  <p className="as-kicker">Example result</p>
                  <p className="mt-2 font-mono text-3xl font-bold text-ui-ink">{exampleMode}</p>
                  <p className="mt-3 text-sm leading-relaxed text-ui-muted">{example.summary}</p>
                </div>
              </div>
              <ol aria-label="Five example signal checks" className="space-y-2">
                {CHECK_NAMES.map((name, index) => (
                  <li key={name} className="as-inset flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
                    <span>{name}</span>
                    <span className="font-mono text-xs text-ui-muted">{example.checks[index]}</span>
                  </li>
                ))}
              </ol>
            </div>
            <p className="mt-5 text-xs leading-relaxed text-ui-muted">The terminal evaluates actual available candle history. This example does not calculate account-specific position size, entry prices, stop losses, or profit targets.</p>
          </div>
        </section>

        <section id="access" className="as-container landing-section grid gap-8 lg:grid-cols-2">
          <div>
            <h2>Sign in to AllSafe</h2>
            <p className="mt-4 text-sm leading-relaxed text-ui-muted">After approval, sign in with the email and password you chose when applying. Customers can access their account from any network.</p>
            <p className="mt-3 text-sm leading-relaxed text-ui-muted">Administrator tools remain available only to accounts assigned the admin role.</p>
            <div className="mt-6 flex flex-wrap gap-4">
              <Link href="/login" className="as-button as-button--primary">Customer Sign In</Link>
              <Link href="/admin/login" className="as-button as-button--quiet">Administrator Sign In</Link>
            </div>
          </div>
          <div className="as-panel p-6">
            <h3 className="text-lg font-semibold">Before using the analysis</h3>
            <div className="mt-5 space-y-3 text-sm leading-relaxed text-ui-muted">
              <p>Check the feed status and timestamp. A scheduled market session does not confirm that your data feed is connected.</p>
              <p>BUY and SELL are rule-based analysis outputs. AllSafe provides no broker order execution or account-specific risk sizing.</p>
              <p>Signals can be wrong or delayed. Trading involves risk of loss, and no strategy guarantees a profit. This service provides information, not personalized investment advice.</p>
            </div>
          </div>
        </section>

        <section id="contribute" aria-labelledby="contribute-title" className="as-container scroll-mt-6 pb-12 sm:pb-16">
          <div className="as-panel flex flex-col gap-6 p-6 sm:p-8 md:flex-row md:items-center md:justify-between">
            <div>
              <h2 id="contribute-title" className="text-2xl font-bold tracking-tight">Buy me a beer</h2>
              <p id="contribution-amount" className="mt-2 max-w-lg text-sm leading-relaxed text-ui-muted">
                If you like this project, you can make a one-time contribution of ₹{CONTRIBUTION_AMOUNT} via UPI.
              </p>
              <p className="mt-3 text-sm text-ui-muted">
                Choose Pay now to open your UPI app with ₹{CONTRIBUTION_AMOUNT} pre-filled. You can review the payment before continuing.
              </p>
            </div>
            <div className="flex flex-col items-start gap-3">
              <a
                href={`upi://pay?${CONTRIBUTION_QUERY}`}
                aria-describedby="contribution-amount"
                className="as-button as-button--primary"
              >
                Pay now
              </a>
              <a
                href={`gpay://upi/pay?${CONTRIBUTION_QUERY}`}
                aria-describedby="contribution-amount"
                className="rounded text-xs text-ui-green underline underline-offset-4 hover:text-ui-green focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-300"
              >
                Google Pay on iPhone
              </a>
            </div>
          </div>
        </section>
      </main>

      <footer className="as-footer">
        <div className="as-container flex flex-wrap items-center justify-between gap-5 py-7 text-xs text-ui-muted">
          <div>
            <p>AllSafe AI Trading · Supervised, read-only market analysis</p>
            <p className="mt-2 font-medium text-ui-muted">Made by {CREATOR_NAME}</p>
          </div>
          <nav aria-label="Footer navigation" className="flex flex-wrap gap-5">
            <Link href="/what-we-done" className="rounded py-2 hover:text-ui-ink focus-visible:outline-2 focus-visible:outline-emerald-400">How It Works</Link>
            <Link href="/login" className="rounded py-2 hover:text-ui-ink focus-visible:outline-2 focus-visible:outline-emerald-400">Customer Sign In</Link>
            <Link href="/admin/login" className="rounded py-2 hover:text-ui-ink focus-visible:outline-2 focus-visible:outline-emerald-400">Administrator Sign In</Link>
            <Link href="/privacy" className="rounded py-2 hover:text-ui-ink focus-visible:outline-2 focus-visible:outline-emerald-400">Privacy</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}

export default memo(LandingPage);
