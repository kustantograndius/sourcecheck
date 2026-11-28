'use strict';

/**
 * Freshness scoring for a Confluence page.
 *
 * Pure function — no Atlassian APIs, no I/O. All inputs are plain data so the
 * logic can be unit-tested locally and reused unchanged inside Forge handlers.
 *
 * Inputs:
 *   page.lastUpdatedAt  ISO date string (or Date) of the last page update
 *   page.createdAt      ISO date string (or Date), optional
 *   linkedIssues        [{ key, statusCategory }] — statusCategory is one of
 *                       'done' | 'indeterminate' | 'new' (Jira status categories)
 *   now                 reference time (Date / ISO string / epoch ms)
 *   options.staleAfterDays   age at which a page counts as stale (default 90)
 *   options.criticalAfterDays age at which a page counts as critical (default 180)
 *
 * Score: 100 = updated today, decays linearly to 0 at 365 days of age.
 * Linked-issue modifier: while any linked issue is still open (not 'done'),
 * the page is expected to keep changing, so an old page is penalised extra.
 * If every linked issue is done, the page documents finished work and decays
 * on age alone (no extra penalty).
 */

const MS_PER_DAY = 86_400_000;
const DECAY_FULL_DAYS = 365;

function toTime(value) {
  if (value instanceof Date) return value.getTime();
  if (typeof value === 'number') return value;
  const t = Date.parse(value);
  if (Number.isNaN(t)) throw new TypeError(`Invalid date value: ${value}`);
  return t;
}

function freshnessScore(page, linkedIssues = [], now = new Date(), options = {}) {
  const staleAfterDays = options.staleAfterDays ?? 90;
  const criticalAfterDays = options.criticalAfterDays ?? 180;

  const updated = toTime(page.lastUpdatedAt);
  const ref = toTime(now);
  const ageDays = Math.max(0, Math.floor((ref - updated) / MS_PER_DAY));

  // Base score: linear decay, 100 today -> 0 at DECAY_FULL_DAYS.
  let score = Math.round(100 * Math.max(0, 1 - ageDays / DECAY_FULL_DAYS));

  const reasons = [];
  if (ageDays === 0) reasons.push('Updated today.');
  else reasons.push(`Last updated ${ageDays} day(s) ago.`);

  const issues = Array.isArray(linkedIssues) ? linkedIssues : [];
  const openIssues = issues.filter((i) => i && i.statusCategory !== 'done');

  let openIssuePenalty = 0;
  if (issues.length > 0 && openIssues.length === 0) {
    reasons.push('All linked Jira issues are Done — page documents finished work.');
  } else if (openIssues.length > 0 && ageDays > staleAfterDays) {
    // Work is still moving but the page stopped moving with it.
    openIssuePenalty = 15;
    reasons.push(
      `${openIssues.length} linked Jira issue(s) still open while the page is stale — content likely out of sync.`
    );
  } else if (openIssues.length > 0) {
    reasons.push(`${openIssues.length} linked Jira issue(s) still open.`);
  }

  score = Math.max(0, Math.min(100, score - openIssuePenalty));

  let level;
  if (ageDays >= criticalAfterDays || score <= 25) level = 'critical';
  else if (ageDays >= staleAfterDays || score <= 50) level = 'stale';
  else if (ageDays >= 30 || score <= 75) level = 'aging';
  else level = 'fresh';

  if (level === 'stale' || level === 'critical') {
    reasons.push(`Page is ${level} (stale threshold ${staleAfterDays} days, critical ${criticalAfterDays} days).`);
  }

  return {
    score,
    ageDays,
    level,
    isStale: level === 'stale' || level === 'critical',
    openLinkedIssues: openIssues.length,
    totalLinkedIssues: issues.length,
    reasons,
  };
}

module.exports = { freshnessScore };
