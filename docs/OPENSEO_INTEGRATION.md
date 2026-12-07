# AllSafe SEO & Growth Engine

Status: configuration prepared; authentication, live audit and deployment not yet verified.

Upstream: https://github.com/every-app/open-seo (MIT).
Official Codex instructions: https://openseo.so/docs/codex-plugin
Docker: https://github.com/every-app/open-seo/blob/main/docs/SELF_HOSTING_DOCKER.md

## Connect

In a trusted local Codex checkout of this branch, restart Codex and authenticate the project MCP server named openseo. If the project config is not loaded, use:
```sh
codex mcp add openseo --url https://app.openseo.so/mcp
codex mcp login openseo
codex mcp list
```
Alternatively use the official upstream plugin for its SEO skills, instead of configuring duplicate MCP servers:
```sh
codex plugin marketplace add every-app/open-seo
codex plugin add openseo@openseo
```
Restart, then authenticate per upstream documentation. Do not commit credentials. Confirm connection by listing SEO projects before performing any paid operation.

## Scope and safeguards

Target: https://allsafe-ai-trading.vercel.app/
Audit only publicly accessible marketing content: /, /what-we-done, and /privacy. Review actual route behavior before indexing; privacy page need not be a search landing page. Never provide OpenSEO with authentication credentials, signed-in content, customer data, proprietary signal implementation or broker credentials. Do not crawl authenticated routes or APIs, including /terminal, /account, /admin, /api, password reset and login pages. No robots.txt rule is a substitute for authentication. Keep Upstox, trading logic and Supabase unchanged. Do not claim guaranteed profits or imply trading execution.

## First audit

1. Check public HTML titles, descriptions, canonical URLs, robots directives, sitemap, broken links and mobile performance. Report actual URLs, evidence and timestamps. Confirm no private pages are indexed; check auth separately.
2. Research India-focused educational queries such as Nifty 50 market analysis, Bank Nifty market analysis and index chart analysis. Record actual volumes and difficulty only when returned by provider; otherwise mark unavailable.
3. Suggest changes in a separate reviewable PR. Do not auto-publish financial content or modify indicator logic. Check compliance and avoid promises of returns.
4. Connect Search Console only after owner authorization and property verification. Track impressions, clicks, CTR and rankings where available.
5. Before any billable tool calls, estimate costs and get owner approval; no new subscription or provider spending is authorized by this change. Self-hosting still incurs data-provider charges, and optional AI services may cost extra.

## Acceptance checks (pending live connection)

- MCP tool discovery and project list succeed; no credential exposed.
- Public-only crawl returns evidence; no private routes accessed.
- No trading runtime dependencies or production deployment changes.
- Any subsequent SEO code changes pass existing frontend tests, typecheck, lint, build and route/auth regression checks before merge.
- Keep a dated record of findings, actual costs and verification results. Store sanitized evidence privately.

## Operating cadence

After owner approval of budget and authentication, run a weekly public-site audit and search performance review. Never perform billable operations without an approved limit. Report evidence, suggested fixes, and whether each change is verified. Keep the SEO tooling separate from the production trading application.
