# SourceCheck — Codegeist 2026 submission description

## Tagline

Your Confluence is lying to you. SourceCheck catches it — stale pages,
unsourced claims, and "done" docs whose Jira issues are still open.

## Inspiration

Every team has documentation that quietly rots: a help article last touched
498 days ago, a product page stating conversion limits with no source, a
project page declaring a feature "released" while its Jira issue sits in
progress. Nobody audits this by hand, because auditing means opening every
page, checking every date, and cross-referencing every linked issue. We
built the auditor that does it conversationally — and, more importantly,
exposes the same checks as MCP tools so *any* agent can run them.

## What it does

SourceCheck is a Forge app that audits Confluence documentation health
through three actions:

1. **Audit a page** — returns a freshness score (0–100, decaying with age
   and penalised when linked Jira work is still moving), the factual claims
   on the page that carry no source, and any status conflicts.
2. **List stale pages in a space** — scans a space and returns the pages
   past the staleness threshold with age and severity (fresh / aging /
   stale / critical). Accepts a space key (e.g. `TK`) or a numeric space ID.
3. **Check claim sources** — extracts factual/numeric claims from a page
   and reports which ones lack a link, citation, or attribution.

Verified live on a real site: on the Tally KB knowledge base, SourceCheck
listed 25 stale pages (all critical, up to 498 days old), audited the page
"How Can I Convert Money" to a freshness score of 0/100, and flagged two
unsourced claims — including a specific conversion-limits statement and
"You'll always get the mid-market exchange rate when converting money."

## One app, two surfaces (the Codegeist bonus play)

The same three actions back **both** bonus surfaces from a single codebase:

- a **Rovo agent** (`rovo:agent`) that runs the audits conversationally in
  Rovo Chat, with conversation starters for each check; and
- an **MCP server** (`rovo:mcp`) exposing the identical actions as tools,
  so custom agents built in Rovo Studio — and third-party MCP clients —
  can audit documentation programmatically.

The manifest also carries the new `app.rovo` metadata (tag, description,
keywords) so the app is ready for the Rovo discovery requirements that
become mandatory on 5 January 2027.

## How we built it

- **Forge (Node.js 24)** with a strict split: all audit logic lives in
  `src/core/` as pure functions (freshness scoring, claim detection,
  conflict detection), unit-tested locally with `node:test` — 29 tests,
  all passing. The Forge handlers in `src/handlers.js` are a thin
  data-access layer over `@forge/api` (Confluence API v2 + Jira REST).
- **Linked-issue resolution without an API for it**: Confluence offers no
  endpoint listing the Jira issues a page links to, so the handler
  extracts issue keys from the page's storage format (Jira macros and
  `/browse/KEY` links only — bare mentions in prose are deliberately
  ignored) and resolves each against the Jira REST API.
- **Claim detection is heuristic by design**: it flags *candidates for
  review* (sentences with numbers, quantities, dates, versions, or
  assertion verbs and no citation/link/attribution in the same sentence),
  not verdicts of truth.

## Challenges we ran into

- The bundled CLI schema did not yet know the brand-new `app.rovo`
  manifest field (announced 27 Nov 2026); we validated the block against
  the official manifest reference and the changelog instead of deleting it.
- The current `@forge/api` rejects plain-string request URLs at runtime —
  every call must be built with the `route` template tag. Our first live
  test surfaced this as a 500 from the agent; the fix (plus a space-key →
  space-ID resolver, because people and Rovo both say "EO" while the API
  wants a number) took the agent from total failure to verified results.
- Forge apps see only the spaces the app user may view — a restricted
  space correctly returns 404, which the agent now surfaces as an
  access issue instead of a crash.

## Accomplishments we're proud of

- One implementation, two judged surfaces: Rovo agent **and** MCP server.
- The agent works end-to-end on real content with consistent results
  across all three actions (the same page shows the same age and the same
  unsourced claims in the list, the audit, and the claims check).
- A fully local, reproducible test suite for the audit logic — the part
  that decides what "stale" and "unsourced" mean is testable without an
  Atlassian site.

## What we learned

Rovo actions fail in instructive ways: the gap between "the agent
answered politely" and "the tool actually ran" only shows up in
`forge logs`. Testing against a provisioned demo site with realistic,
messy content (a 498-day-old knowledge base) caught problems that clean
fixtures never would.

## What's next

- Scheduled space-wide audits with a digest posted to a Confluence page.
- Claim-source suggestions: propose the Jira issue or page that likely
  supports an unsourced claim.
- A Rovo Studio custom agent that chains SourceCheck with page-editing
  actions to open fix-up tasks automatically.

## Built with

Atlassian Forge, Rovo (agent + MCP), Node.js, Confluence API v2, Jira REST
API, `node:test`.
