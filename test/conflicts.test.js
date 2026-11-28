'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { detectStatusConflicts, pageDeclaresCompletion } = require('../src/core/conflicts');

test('page saying "Status: Completed" with an open linked issue is a conflict', () => {
  const page = { title: 'Migration plan', text: 'Status: Completed. All services moved over.' };
  const issues = [{ key: 'OPS-12', status: 'In Progress', statusCategory: 'indeterminate' }];
  const r = detectStatusConflicts(page, issues);
  assert.equal(r.hasConflict, true);
  assert.equal(r.conflicts.length, 1);
  assert.equal(r.conflicts[0].issueKey, 'OPS-12');
});

test('page declaring completion with all issues Done has no conflict', () => {
  const page = { title: 'Migration plan', text: 'Status: Completed.' };
  const issues = [{ key: 'OPS-12', status: 'Done', statusCategory: 'done' }];
  const r = detectStatusConflicts(page, issues);
  assert.equal(r.pageDeclaresCompletion, true);
  assert.equal(r.hasConflict, false);
});

test('page without completion language and open issues has no conflict', () => {
  const page = { title: 'Migration plan', text: 'Status: In progress. Work continues.' };
  const issues = [{ key: 'OPS-12', status: 'To Do', statusCategory: 'new' }];
  const r = detectStatusConflicts(page, issues);
  assert.equal(r.pageDeclaresCompletion, false);
  assert.equal(r.hasConflict, false);
});

test('explicit declaredStatus "done" triggers completion detection', () => {
  const page = { title: 'Q3 rollout', text: 'Notes about the rollout.', declaredStatus: 'Done' };
  const issues = [{ key: 'APP-3', status: 'In Review', statusCategory: 'indeterminate' }];
  const r = detectStatusConflicts(page, issues);
  assert.equal(r.hasConflict, true);
});

test('"feature is now released" phrase is detected as completion', () => {
  const evidence = pageDeclaresCompletion({ title: '', text: 'The feature is now released to all tenants.' });
  assert.ok(evidence.length >= 1);
});

test('one conflict is raised per open linked issue', () => {
  const page = { title: 'Launch', text: 'Project completed in November.' };
  const issues = [
    { key: 'A-1', status: 'To Do', statusCategory: 'new' },
    { key: 'A-2', status: 'Done', statusCategory: 'done' },
    { key: 'A-3', status: 'In Progress', statusCategory: 'indeterminate' },
  ];
  const r = detectStatusConflicts(page, issues);
  assert.equal(r.conflicts.length, 2);
  assert.deepEqual(
    r.conflicts.map((c) => c.issueKey).sort(),
    ['A-1', 'A-3']
  );
});

test('page with completion claim but no linked issues has no conflict', () => {
  const r = detectStatusConflicts({ title: 'Solo page', text: 'Status: Done.' }, []);
  assert.equal(r.hasConflict, false);
  assert.equal(r.openLinkedIssues, 0);
});
