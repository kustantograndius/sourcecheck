# Skill: Auditing Confluence documentation health with SourceCheck

Use this skill when you need to check whether Confluence documentation is
stale, makes unsourced factual claims, or contradicts the status of its
linked Jira work. SourceCheck exposes three tools (as Rovo actions and as
MCP tools — same names, same inputs).

## Tools

### `list-stale-pages`
Inputs: `spaceId` (space key like `TK`, or numeric space ID),
`staleAfterDays` (optional, default 90).
Returns: the stale pages in the space, each with `pageId`, `title`,
`ageDays`, `level` (`aging` | `stale` | `critical`), and `score` (0–100).

### `audit-page`
Input: `pageId`.
Returns: the full audit for one page — freshness (score, level, age),
claims analysis (totals + the unsourced ones), and status conflicts
(page presents work as finished while a linked Jira issue is not Done).

### `check-claim-sources`
Input: `pageId`.
Returns: `totalClaims`, `sourcedClaims`, and `unsourcedClaims` (the claim
texts that carry no link, citation, or attribution).

## How to interpret results

- Freshness score decays linearly from 100 (just updated) to 0 at 365
  days. Levels: `fresh` < 30 days, `aging` ≥ 30, `stale` ≥ 90 days or
  score ≤ 50, `critical` ≥ 180 days or score ≤ 25. A page whose linked
  Jira issues are still open gets a −15 penalty: the work moved on, the
  doc did not.
- "Unsourced" is a **review flag, not a truth verdict**. A claim is a
  sentence with a factual signal (number, quantity, percent, money, date,
  version, or an assertion verb) and no URL, citation, or attribution in
  the same sentence. Present flagged claims to the user as candidates to
  verify, never as proven errors.
- A status conflict means the page's own text declares completion
  ("Status: Completed", "feature is now released", …) while at least one
  linked Jira issue has a status category other than Done.

## Caveats

- The app only sees spaces its app user may view. A `404` / "not found"
  result for a space or page that exists almost always means the space is
  restricted — say so, and suggest trying an open space or asking an admin
  to grant the app access.
- Linked Jira issues are discovered from Jira macros and `/browse/KEY`
  links in the page body. Issues mentioned as bare text are ignored on
  purpose, so "no conflicts" means "no conflicts among linked issues".
