'use strict';

/**
 * Unsourced-claim detection for page text.
 *
 * Pure heuristic function — no I/O. Works on plain text or on Confluence
 * storage format (HTML-ish); tags are stripped before analysis.
 *
 * A sentence counts as a CLAIM when it carries a factual signal:
 *   - a number / quantity / percentage / money amount / date / version
 *   - a comparative or performance assertion ("faster", "increased", ...)
 *   - an absolute assertion ("supports", "guarantees", "always", ...)
 *
 * A claim counts as SOURCED when the same sentence carries a source signal:
 *   - an http(s) URL or a markdown link
 *   - a bracketed citation like [1] or [Smith, 2024]
 *   - an attribution phrase ("according to", "source:", "per the", ...)
 *
 * Returns every claim with its sourced flag, plus the unsourced subset —
 * the audit findings. Heuristic by design: it flags candidates for human /
 * agent review, it does not prove a claim false.
 */

const NUMBER_RE = /\d/;
const QUANTITY_RE =
  /(\d[\d.,]*\s*(%|percent|ms|s|sec|seconds|minutes|hours|days|users|customers|requests|records|items|times|x\b)|\$\s?\d|\d{4}-\d{2}-\d{2}|\bv\d+\.\d+|\b\d+\.\d+\b)/i;
const ASSERTION_RE =
  /\b(increas\w+|decreas\w+|reduc\w+|improv\w+|faster|slower|larger|smaller|supports?|guarantee\w*|always|never|ensures?|achieves?|delivers?|up to|at least|more than|less than)\b/i;

const URL_RE = /https?:\/\/\S+/i;
const MARKDOWN_LINK_RE = /\[[^\]]+\]\([^)]+\)/;
const CITATION_RE = /\[[A-Z][^\]]{1,60}\d{4}\]|\[\d+\]/;
const ATTRIBUTION_RE = /\b(according to|source:|sources:|per the|see also|reference:|as reported by|based on)\b/i;

function stripMarkup(text) {
  return String(text ?? '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function splitSentences(text) {
  const clean = stripMarkup(text);
  if (!clean) return [];
  // Split on sentence terminators while keeping decimals (e.g. 2.5) intact:
  // a '.' only terminates when followed by whitespace + capital/digit or EOL.
  const parts = clean
    .split(/(?<=[.!?])\s+(?=[A-Z0-9"“(])/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
  return parts;
}

function claimSignals(sentence) {
  const signals = [];
  if (NUMBER_RE.test(sentence)) signals.push('number');
  if (QUANTITY_RE.test(sentence)) signals.push('quantity');
  if (ASSERTION_RE.test(sentence)) signals.push('assertion');
  return signals;
}

function isClaim(sentence) {
  // A bare number alone in a very short fragment (e.g. a list marker) is not
  // a claim; require a quantity/assertion, or a number in a real sentence.
  const signals = claimSignals(sentence);
  if (signals.includes('quantity') || signals.includes('assertion')) return signals;
  if (signals.includes('number') && sentence.split(/\s+/).length >= 5) return signals;
  return [];
}

function isSourced(sentence) {
  return (
    URL_RE.test(sentence) ||
    MARKDOWN_LINK_RE.test(sentence) ||
    CITATION_RE.test(sentence) ||
    ATTRIBUTION_RE.test(sentence)
  );
}

function findUnsourcedClaims(text) {
  const sentences = splitSentences(text);
  const claims = [];
  for (const sentence of sentences) {
    const signals = isClaim(sentence);
    if (signals.length === 0) continue;
    claims.push({ sentence, signals, sourced: isSourced(sentence) });
  }
  const unsourced = claims.filter((c) => !c.sourced);
  return {
    totalClaims: claims.length,
    sourcedClaims: claims.length - unsourced.length,
    unsourcedClaims: unsourced,
    claims,
  };
}

module.exports = { findUnsourcedClaims, splitSentences, stripMarkup };
