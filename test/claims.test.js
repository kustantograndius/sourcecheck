'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { findUnsourcedClaims } = require('../src/core/claims');

test('numeric claim without any source is flagged', () => {
  const r = findUnsourcedClaims('The new API handles 5000 requests per second.');
  assert.equal(r.totalClaims, 1);
  assert.equal(r.unsourcedClaims.length, 1);
});

test('claim with a URL in the same sentence counts as sourced', () => {
  const r = findUnsourcedClaims(
    'The new API handles 5000 requests per second, see https://example.com/benchmark for details.'
  );
  assert.equal(r.totalClaims, 1);
  assert.equal(r.unsourcedClaims.length, 0);
});

test('claim with a bracketed citation counts as sourced', () => {
  const r = findUnsourcedClaims('Latency improved by 40% after the migration [Platform Team, 2025].');
  assert.equal(r.totalClaims, 1);
  assert.equal(r.sourcedClaims, 1);
});

test('claim with an attribution phrase counts as sourced', () => {
  const r = findUnsourcedClaims('According to the status page, uptime was 99.95% last quarter.');
  assert.equal(r.unsourcedClaims.length, 0);
});

test('assertion without numbers is still a claim', () => {
  const r = findUnsourcedClaims('The service guarantees data durability for all customers.');
  assert.equal(r.totalClaims, 1);
  assert.equal(r.unsourcedClaims.length, 1);
});

test('plain narrative text produces no claims', () => {
  const r = findUnsourcedClaims('Welcome to the team page. We meet on Fridays to plan the week.');
  assert.equal(r.totalClaims, 0);
});

test('mixed text: only the unsourced claim is returned', () => {
  const text =
    'Our checkout conversion increased by 25% this year. ' +
    'The mobile app supports offline mode for up to 30 days, as reported by the release notes at https://example.com/releases.';
  const r = findUnsourcedClaims(text);
  assert.equal(r.totalClaims, 2);
  assert.equal(r.unsourcedClaims.length, 1);
  assert.match(r.unsourcedClaims[0].sentence, /conversion increased by 25%/);
});

test('Confluence storage markup is stripped before analysis', () => {
  const html = '<p>The migration reduced costs by <strong>18%</strong> overall.</p>';
  const r = findUnsourcedClaims(html);
  assert.equal(r.totalClaims, 1);
  assert.equal(r.unsourcedClaims.length, 1);
  assert.ok(!r.unsourcedClaims[0].sentence.includes('<'));
});

test('decimal numbers do not break sentence splitting', () => {
  const r = findUnsourcedClaims('The error rate dropped to 0.25% in November. Everything else stayed the same.');
  assert.equal(r.totalClaims, 1);
});

test('empty text yields zero claims', () => {
  const r = findUnsourcedClaims('');
  assert.equal(r.totalClaims, 0);
  assert.deepEqual(r.unsourcedClaims, []);
});
