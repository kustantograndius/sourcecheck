'use strict';

/**
 * Status-conflict detection between a Confluence page and its linked
 * Jira issues.
 *
 * Pure function — no I/O.
 *
 * The page's declared status comes from either:
 *   - page.declaredStatus — an explicit status string (e.g. from a page
 *     property / status lozenge), or
 *   - phrases in the page text such as "Status: Completed", "This feature
 *     is done", "Project finished", "Released to production".
 *
 * A CONFLICT is raised when the page presents the work as finished
 * (done / completed / released / shipped) while at least one linked Jira
 * issue is not in the Done status category — the documentation claims
 * completion the tracker does not agree with.
 */

const COMPLETION_PHRASES = [
  /\bstatus\s*[:\-]\s*(completed|complete|done|finished|released|shipped|live)\b/i,
  /\b(project|feature|migration|rollout|work)\s+(is\s+)?(now\s+)?(completed|complete|done|finished|released|shipped)\b/i,
  /\b(completed|finished|released|shipped)\s+(on|in)\s+(\d{4}|january|february|march|april|may|june|july|august|september|october|november|december)\b/i,
  /\bsuccessfully\s+(completed|migrated|released|deployed)\b/i,
  /\bnow\s+live\s+in\s+production\b/i,
];

const DONE_WORDS = new Set(['done', 'completed', 'complete', 'finished', 'released', 'shipped', 'live', 'closed']);

function pageDeclaresCompletion(page) {
  const evidence = [];
  const declared = (page.declaredStatus ?? '').toString().trim().toLowerCase();
  if (declared && DONE_WORDS.has(declared)) {
    evidence.push(`Declared status: "${page.declaredStatus}"`);
  }
  const text = `${page.title ?? ''} ${page.text ?? ''}`;
  for (const re of COMPLETION_PHRASES) {
    const m = text.match(re);
    if (m) evidence.push(`Text phrase: "${m[0]}"`);
  }
  return evidence;
}

function detectStatusConflicts(page, linkedIssues = []) {
  const completionEvidence = pageDeclaresCompletion(page);
  const issues = Array.isArray(linkedIssues) ? linkedIssues : [];
  const openIssues = issues.filter((i) => i && i.statusCategory !== 'done');

  const conflicts = [];
  if (completionEvidence.length > 0) {
    for (const issue of openIssues) {
      conflicts.push({
        type: 'page-complete-issue-open',
        issueKey: issue.key,
        issueStatus: issue.status ?? issue.statusCategory,
        pageEvidence: completionEvidence,
        message:
          `Page presents the work as finished (${completionEvidence[0]}), ` +
          `but linked issue ${issue.key} is not Done (status: ${issue.status ?? issue.statusCategory}).`,
      });
    }
  }

  return {
    hasConflict: conflicts.length > 0,
    pageDeclaresCompletion: completionEvidence.length > 0,
    completionEvidence,
    openLinkedIssues: openIssues.length,
    conflicts,
  };
}

module.exports = { detectStatusConflicts, pageDeclaresCompletion };
