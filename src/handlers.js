'use strict';

const { auditPage } = require('./core/audit');

/**
 * Forge function handlers for SourceCheck.
 *
 * Each handler backs BOTH a Rovo agent action and an MCP tool (the manifest
 * points `rovo:agent` actions and the `rovo:mcp` tool list at the same
 * `action` modules, which point at these functions).
 *
 * Data access seam: `fetchPage` / `fetchSpacePages` / `fetchLinkedIssues`
 * are the only places that talk to Atlassian REST APIs (via @forge/api,
 * available only inside the Forge runtime). They are intentionally thin;
 * ALL audit logic lives in src/core/* as pure functions that are
 * unit-tested locally.
 *
 * Linked Jira issues for a page: Confluence has no API that lists the Jira
 * issues a page links to, so the issue keys are extracted from the page's
 * storage-format body (Jira macros and /browse/KEY links — see
 * extractJiraIssueKeys) and each key is then resolved against the Jira
 * REST API (GET /rest/api/3/issue/{key}?fields=status) into the
 * { key, status, statusCategory } shape the core audit expects.
 */

// eslint-disable-next-line import/no-unresolved -- provided by the Forge runtime
function forgeApi() {
  // Required lazily so this file can be loaded by local unit tests.
  return require('@forge/api');
}

const ISSUE_KEY_PATTERN = '[A-Z][A-Z0-9_]*-\\d+';
// Jira issue macro in storage format:
//   <ac:structured-macro ac:name="jira" ...>
//     <ac:parameter ac:name="key">ABC-123</ac:parameter> ...
const JIRA_MACRO_KEY_RE = new RegExp(
  `<ac:parameter\\s+ac:name="key">\\s*(${ISSUE_KEY_PATTERN})\\s*</ac:parameter>`,
  'g'
);
// Issue links (smart links / plain links to the Jira browse view):
//   <a href="https://<site>.atlassian.net/browse/ABC-123">
const BROWSE_LINK_RE = new RegExp(`/browse/(${ISSUE_KEY_PATTERN})\\b`, 'g');

const MAX_LINKED_ISSUES = 50;

/**
 * Extract the unique Jira issue keys a Confluence page references, from its
 * storage-format body. Pure string work (no I/O) — safe to call anywhere.
 * Only the two reliable reference forms are recognised (Jira macro key
 * parameters and /browse/KEY links); bare key mentions in prose are ignored
 * on purpose to avoid false positives from examples and code samples.
 */
function extractJiraIssueKeys(storageHtml) {
  const text = storageHtml ?? '';
  const keys = new Set();
  for (const re of [JIRA_MACRO_KEY_RE, BROWSE_LINK_RE]) {
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(text)) !== null) {
      keys.add(m[1]);
      if (keys.size >= MAX_LINKED_ISSUES) break;
    }
    if (keys.size >= MAX_LINKED_ISSUES) break;
  }
  return [...keys];
}

/**
 * Resolve issue keys to { key, status, statusCategory } via the Jira REST
 * API. Issues that cannot be read (deleted, or no permission) are skipped —
 * one bad link must not fail the whole page audit.
 */
async function fetchLinkedIssues(api, storageHtml) {
  const keys = extractJiraIssueKeys(storageHtml);
  if (keys.length === 0) return [];
  const issues = await Promise.all(
    keys.map(async (key) => {
      try {
        const res = await api
          .asApp()
          .requestJira(api.route`/rest/api/3/issue/${key}?fields=status`);
        if (!res.ok) return null;
        const data = await res.json();
        const status = data.fields?.status;
        if (!status) return null;
        return {
          key: data.key ?? key,
          status: status.name,
          statusCategory: status.statusCategory?.key,
        };
      } catch {
        return null;
      }
    })
  );
  return issues.filter(Boolean);
}

async function fetchPage(pageId) {
  const api = forgeApi();
  const res = await api
    .asApp()
    .requestConfluence(api.route`/wiki/api/v2/pages/${pageId}?body-format=storage`, {
      headers: { Accept: 'application/json' },
    });
  if (!res.ok) {
    throw new Error(`Confluence page fetch failed with status ${res.status} for page ${pageId}.`);
  }
  const data = await res.json();
  const storageHtml = data.body?.storage?.value ?? '';
  const linkedIssues = await fetchLinkedIssues(api, storageHtml);
  return {
    page: {
      id: data.id,
      title: data.title,
      text: storageHtml,
      lastUpdatedAt: data.version?.createdAt,
      createdAt: data.createdAt,
    },
    linkedIssues,
  };
}

/**
 * The list-stale-pages input may arrive as a space KEY (what people and
 * Rovo naturally use, e.g. "EO") while the v2 pages endpoint needs the
 * numeric space ID. Resolve key -> ID when it is not already numeric.
 */
async function resolveSpaceId(api, spaceIdOrKey) {
  if (/^\d+$/.test(String(spaceIdOrKey))) return spaceIdOrKey;
  const res = await api
    .asApp()
    .requestConfluence(api.route`/wiki/api/v2/spaces?keys=${String(spaceIdOrKey)}`, {
      headers: { Accept: 'application/json' },
    });
  if (!res.ok) {
    throw new Error(`Confluence space lookup failed with status ${res.status} for "${spaceIdOrKey}".`);
  }
  const data = await res.json();
  const space = (data.results ?? [])[0];
  if (!space) throw new Error(`Confluence space not found: ${spaceIdOrKey}`);
  return space.id;
}

async function fetchSpacePages(spaceId, limit = 25) {
  const api = forgeApi();
  const resolvedId = await resolveSpaceId(api, spaceId);
  const res = await api
    .asApp()
    .requestConfluence(api.route`/wiki/api/v2/spaces/${resolvedId}/pages?limit=${limit}&body-format=storage`, {
      headers: { Accept: 'application/json' },
    });
  if (!res.ok) {
    throw new Error(`Confluence space pages fetch failed with status ${res.status} for space ${spaceId}.`);
  }
  const data = await res.json();
  return (data.results ?? []).map((p) => ({
    id: p.id,
    title: p.title,
    text: p.body?.storage?.value ?? '',
    lastUpdatedAt: p.version?.createdAt,
    createdAt: p.createdAt,
  }));
}

/** Action/tool: audit one Confluence page. Input: { pageId } */
async function auditPageHandler(payload) {
  const { pageId } = payload ?? {};
  if (!pageId) throw new Error('audit_page requires input "pageId".');
  const { page, linkedIssues } = await fetchPage(pageId);
  return auditPage(page, linkedIssues, new Date());
}

/** Action/tool: list stale pages in a space. Inputs: { spaceId, staleAfterDays? } */
async function listStalePagesHandler(payload) {
  const { spaceId, staleAfterDays } = payload ?? {};
  if (!spaceId) throw new Error('list_stale_pages requires input "spaceId".');
  const pages = await fetchSpacePages(spaceId);
  const options = staleAfterDays ? { staleAfterDays: Number(staleAfterDays) } : {};
  return pages
    .map((p) => auditPage(p, [], new Date(), options))
    .filter((r) => r.freshness.isStale)
    .map((r) => ({
      pageId: r.pageId,
      title: r.title,
      ageDays: r.freshness.ageDays,
      level: r.freshness.level,
      score: r.freshness.score,
    }));
}

/** Action/tool: check a page's claims for missing sources. Input: { pageId } */
async function checkClaimSourcesHandler(payload) {
  const { pageId } = payload ?? {};
  if (!pageId) throw new Error('check_claim_sources requires input "pageId".');
  const { page, linkedIssues } = await fetchPage(pageId);
  const report = auditPage(page, linkedIssues, new Date());
  return {
    pageId: report.pageId,
    title: report.title,
    totalClaims: report.claims.totalClaims,
    sourcedClaims: report.claims.sourcedClaims,
    unsourcedClaims: report.claims.unsourcedClaims,
  };
}

module.exports = {
  auditPageHandler,
  listStalePagesHandler,
  checkClaimSourcesHandler,
  extractJiraIssueKeys,
};
