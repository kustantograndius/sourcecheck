'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { freshnessScore } = require('../src/core/freshness');

const NOW = new Date('2026-11-27T00:00:00Z');
const daysAgo = (n) => new Date(NOW.getTime() - n * 86_400_000).toISOString();

test('page updated today scores 100 and is fresh', () => {
  const r = freshnessScore({ lastUpdatedAt: daysAgo(0) }, [], NOW);
  assert.equal(r.score, 100);
  assert.equal(r.ageDays, 0);
  assert.equal(r.level, 'fresh');
  assert.equal(r.isStale, false);
});

test('page updated 10 days ago is still fresh with a decayed score', () => {
  const r = freshnessScore({ lastUpdatedAt: daysAgo(10) }, [], NOW);
  assert.equal(r.ageDays, 10);
  assert.equal(r.level, 'fresh');
  assert.ok(r.score < 100 && r.score > 90);
});

test('page older than the 90-day threshold is stale', () => {
  const r = freshnessScore({ lastUpdatedAt: daysAgo(120) }, [], NOW);
  assert.equal(r.level, 'stale');
  assert.equal(r.isStale, true);
});

test('page older than 180 days is critical', () => {
  const r = freshnessScore({ lastUpdatedAt: daysAgo(200) }, [], NOW);
  assert.equal(r.level, 'critical');
  assert.equal(r.isStale, true);
});

test('score reaches 0 at one year of age', () => {
  const r = freshnessScore({ lastUpdatedAt: daysAgo(365) }, [], NOW);
  assert.equal(r.score, 0);
});

test('stale page with open linked issues gets the extra penalty', () => {
  const issues = [{ key: 'ABC-1', statusCategory: 'indeterminate' }];
  const withOpen = freshnessScore({ lastUpdatedAt: daysAgo(120) }, issues, NOW);
  const without = freshnessScore({ lastUpdatedAt: daysAgo(120) }, [], NOW);
  assert.equal(withOpen.score, without.score - 15);
  assert.equal(withOpen.openLinkedIssues, 1);
});

test('stale page whose linked issues are all Done gets no penalty', () => {
  const issues = [{ key: 'ABC-1', statusCategory: 'done' }];
  const r = freshnessScore({ lastUpdatedAt: daysAgo(120) }, issues, NOW);
  const without = freshnessScore({ lastUpdatedAt: daysAgo(120) }, [], NOW);
  assert.equal(r.score, without.score);
  assert.equal(r.openLinkedIssues, 0);
});

test('recent page with open issues is not penalised', () => {
  const issues = [{ key: 'ABC-1', statusCategory: 'new' }];
  const r = freshnessScore({ lastUpdatedAt: daysAgo(5) }, issues, NOW);
  const without = freshnessScore({ lastUpdatedAt: daysAgo(5) }, [], NOW);
  assert.equal(r.score, without.score);
});

test('custom stale threshold is honoured', () => {
  const r = freshnessScore({ lastUpdatedAt: daysAgo(45) }, [], NOW, { staleAfterDays: 30 });
  assert.equal(r.isStale, true);
});

test('invalid date throws a TypeError', () => {
  assert.throws(() => freshnessScore({ lastUpdatedAt: 'not-a-date' }, [], NOW), TypeError);
});
