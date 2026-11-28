'use strict';

const { freshnessScore } = require('./freshness');
const { findUnsourcedClaims } = require('./claims');
const { detectStatusConflicts } = require('./conflicts');

/**
 * Combined page audit — the single entry point the Forge action handlers call.
 * Pure: all Atlassian data must be fetched by the handler and passed in.
 *
 * page:         { id, title, text, lastUpdatedAt, createdAt?, declaredStatus? }
 * linkedIssues: [{ key, status, statusCategory }]
 */
function auditPage(page, linkedIssues = [], now = new Date(), options = {}) {
  const freshness = freshnessScore(page, linkedIssues, now, options);
  const claims = findUnsourcedClaims(page.text ?? '');
  const conflicts = detectStatusConflicts(page, linkedIssues);

  const findings = [];
  if (freshness.isStale) {
    findings.push({
      severity: freshness.level === 'critical' ? 'high' : 'medium',
      type: 'stale-page',
      message: `Page is ${freshness.level}: last updated ${freshness.ageDays} day(s) ago (freshness score ${freshness.score}/100).`,
    });
  }
  for (const c of claims.unsourcedClaims) {
    findings.push({
      severity: 'medium',
      type: 'unsourced-claim',
      message: `Claim without a source: "${c.sentence}"`,
    });
  }
  for (const conflict of conflicts.conflicts) {
    findings.push({ severity: 'high', type: 'status-conflict', message: conflict.message });
  }

  return {
    pageId: page.id ?? null,
    title: page.title ?? null,
    freshness,
    claims: {
      totalClaims: claims.totalClaims,
      sourcedClaims: claims.sourcedClaims,
      unsourcedClaims: claims.unsourcedClaims,
    },
    conflicts,
    findings,
    healthy: findings.length === 0,
  };
}

module.exports = { auditPage };
