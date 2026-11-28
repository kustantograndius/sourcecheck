'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { auditPage } = require('../src/core/audit');

const NOW = new Date('2026-11-27T00:00:00Z');

test('healthy page produces no findings', () => {
  const page = {
    id: '123',
    title: 'Team handbook',
    text: 'Welcome to the handbook. Uptime was 99.9% last quarter, see https://example.com/status for the report.',
    lastUpdatedAt: '2026-11-25T00:00:00Z',
  };
  const r = auditPage(page, [], NOW);
  assert.equal(r.healthy, true);
  assert.deepEqual(r.findings, []);
});

test('stale page with unsourced claim and status conflict yields all three finding types', () => {
  const page = {
    id: '456',
    title: 'Migration plan',
    text: 'Status: Completed. The migration reduced infrastructure costs by 30% overall.',
    lastUpdatedAt: '2026-05-01T00:00:00Z',
  };
  const issues = [{ key: 'OPS-9', status: 'In Progress', statusCategory: 'indeterminate' }];
  const r = auditPage(page, issues, NOW);
  assert.equal(r.healthy, false);
  const types = r.findings.map((f) => f.type).sort();
  assert.deepEqual(types, ['stale-page', 'status-conflict', 'unsourced-claim']);
});
