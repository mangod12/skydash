import { describe, it, expect } from 'vitest';
import { renderReviewCaseComparison } from './reviewCaseComparisonHtml';
import { renderTrainingComparison } from './trainingComparisonHtml';
import { renderReviewComparison } from './reviewComparisonHtml';

const EVIL = '<img src=x onerror=alert(1)>';

describe('renderReviewCaseComparison', () => {
  const data = (comparable, over = {}) => ({
    left: { exact_bundle_sha256: 'L'.repeat(8), source_sha256: 'LS', expected_bundle_digest_matched: true },
    right: { exact_bundle_sha256: 'R'.repeat(8), source_sha256: 'RS', expected_bundle_digest_matched: false },
    exact_artifact_bytes_equal: false, validated_content_equal: true, source_bytes_equal: comparable, source_filename_changed: false,
    review: { comparable, title: comparable ? 'unchanged' : 'not_compared_source_changed', analyst_notes: 'changed', instructor_markers: 'unchanged', instructor_discussion: 'unchanged', envelope_profile: 'unchanged', envelope_notes: 'unchanged' },
    ...over,
  });
  it('says review sections were compared when sources agree', () => {
    const html = renderReviewCaseComparison(data(true));
    expect(html).toContain('Review sections compared.');
    expect(html).toContain('Analyst notes: changed');
    expect(html).toContain('Caller-supplied expected complete-case digest matched.');
    expect(html).toContain('No independent complete-case expectation supplied for this side.');
  });
  it('suppresses flags when sources differ', () => {
    const html = renderReviewCaseComparison(data(false));
    expect(html).toContain('Review sections NOT compared.');
    expect(html).toContain('Title: not compared, source changed');
  });
  it('escapes hashes and keeps a no-script CSP', () => {
    const html = renderReviewCaseComparison(data(true, { left: { exact_bundle_sha256: EVIL, source_sha256: EVIL, expected_bundle_digest_matched: false } }));
    expect(html).not.toContain('<img');
    expect(html).toContain("default-src 'none'");
    expect(html).not.toContain('<script');
  });
});

describe('renderTrainingComparison', () => {
  const side = (n, matched = false) => ({ bundle_count: n, manifest_receipt_format: 'f', exact_manifest_sha256: 'M', expected_manifest_digest_matched: matched });
  const base = (over = {}) => ({
    left: side(1), right: side(2, true),
    exact_manifest_bytes_equal: false, ordered_artifact_sequence_equal: true, artifact_occurrence_inventory_equal: true, source_occurrence_inventory_equal: false,
    artifact_groups: [{ sha256: 'A', kind: 'case', left_references: [{ ordinal: 1 }], right_references: [], occurrence_counts_equal: false }],
    source_groups: [{ sha256: 'S', left_references: [{ ordinal: 1, kind: 'paired', role: 'baseline' }], right_references: [{ ordinal: 2, kind: 'case', role: 'source' }, { ordinal: 3, kind: 'case', role: 'source' }], occurrence_counts_equal: false }],
    ...over,
  });
  it('pluralises counts and reports equal/different per indicator', () => {
    const html = renderTrainingComparison(base());
    expect(html).toContain('1 listed bundle.');
    expect(html).toContain('2 listed bundles.');
    expect(html).toContain('Complete manifest bytes: different');
    expect(html).toContain('Ordered complete-artifact sequence: equal');
    expect(html).toContain('Left: 1 occurrence<');
    expect(html).toContain('Right: 2 occurrences<');
    expect(html).toContain('paired / baseline');
    expect(html).toContain('No exact occurrence on this side.');
  });
  it('escapes kinds, roles and hashes', () => {
    const html = renderTrainingComparison(base({
      artifact_groups: [{ sha256: EVIL, kind: EVIL, left_references: [], right_references: [], occurrence_counts_equal: true }],
      source_groups: [{ sha256: EVIL, left_references: [{ ordinal: EVIL, kind: EVIL, role: EVIL }], right_references: [], occurrence_counts_equal: true }],
    }));
    expect(html).not.toContain('<img');
  });
});

describe('renderReviewComparison', () => {
  it('rejects unsupported kinds', () => {
    expect(() => renderReviewComparison('case', {})).toThrow('Explicit supported kind required.');
    expect(() => renderReviewComparison(undefined, {})).toThrow();
  });
  it('renders a notebook comparison and suppresses associations when sources differ', () => {
    const side = (s) => ({ exact_bundle_sha256: 'B' + s, expected_bundle_digest_matched: false, saved_copy_count: 1, source_sha256: 'S' + s });
    const html = renderReviewComparison('notebook', {
      left: side('1'), right: side('2'), exact_artifact_bytes_equal: false, validated_content_equal: false,
      source_bytes_equal: false, source_filename_changed: true,
      review: { comparable: false },
    });
    expect(html).toContain('NOT compared. Required source bytes differ.');
    expect(html).toContain('All saved-copy associations');
    expect(html).toContain('Source filename metadata: different');
  });
});
