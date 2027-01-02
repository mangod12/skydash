import { describe, it, expect } from 'vitest';
import { renderReviewComparison } from './reviewComparisonHtml';

const notebook = (over = {}) => ({
  left: { exact_bundle_sha256: 'left-a', expected_bundle_digest_matched: true, saved_copy_count: 2, source_sha256: 'source-a' },
  right: { exact_bundle_sha256: 'right-a', expected_bundle_digest_matched: false, saved_copy_count: 3, source_sha256: 'source-a' },
  exact_artifact_bytes_equal: false,
  validated_content_equal: false,
  source_bytes_equal: true,
  source_filename_changed: false,
  review: {
    comparable: true,
    matched_by_local_id: [
      { left_ordinal: 1, right_ordinal: 2, ordinal_changed: true, inclusive_bounds_changed: false, label_changed: true, notes_changed: false },
    ],
    left_only_ordinals: [2],
    right_only_ordinals: [1, 3],
  },
  ...over,
});

const paired = (over = {}) => ({
  left: { exact_bundle_sha256: 'left-a', expected_bundle_digest_matched: true, primary_sha256: 'primary-a', baseline_sha256: 'baseline-a' },
  right: { exact_bundle_sha256: 'right-a', expected_bundle_digest_matched: true, primary_sha256: 'primary-a', baseline_sha256: 'baseline-b' },
  exact_artifact_bytes_equal: false,
  validated_content_equal: false,
  source_roles: { primary_bytes_equal: true, baseline_bytes_equal: false, ordered_pair_bytes_equal: false },
  metadata: { primary_filename: 'equal', baseline_filename: 'different', baseline_title: 'equal' },
  primary_review: { comparable: true, title: 'unchanged', analyst_notes: 'changed', instructor_markers: 'unchanged', instructor_discussion: 'unchanged', envelope_profile: 'unchanged', envelope_notes: 'unchanged' },
  comparison_review: { comparable: false, notes: 'not_compared_source_changed', applied_anchors: 'not_compared_source_changed' },
  ...over,
});

describe('renderReviewComparison', () => {
  it('refuses a kind it was not told to render', () => {
    expect(() => renderReviewComparison('everything', notebook())).toThrow('Explicit supported kind required.');
    expect(() => renderReviewComparison(undefined, notebook())).toThrow('Explicit supported kind required.');
  });

  it('renders a static notebook document with the source gate and local-ID associations', () => {
    const html = renderReviewComparison('notebook', notebook());
    expect(html.startsWith('<!doctype html>')).toBe(true);
    expect(html).toContain("default-src 'none'");
    expect(html).not.toContain('<script');
    expect(html).toContain('Notebook source gate');
    expect(html).toContain('Local-ID association 1');
    expect(html).toContain('Left bundle copy ordinal 1; right bundle copy ordinal 2.');
    expect(html).toContain('2 saved-copy references, not independent flights.');
  });

  it('keeps the notebook associations out when the sources differ', () => {
    const html = renderReviewComparison('notebook', notebook({ source_bytes_equal: false, review: { comparable: false, matched_by_local_id: [], left_only_ordinals: [], right_only_ordinals: [] } }));
    expect(html).toContain('Only exact embedded source CSV equality allows saved-copy comparison');
    expect(html).not.toContain('Local-ID association 1');
  });

  it('gates paired primary and comparison reviews separately', () => {
    const html = renderReviewComparison('paired', paired());
    expect(html).toContain('Ordered source-role gate');
    expect(html).toContain('Primary CSV bytes: equal');
    expect(html).toContain('Baseline CSV bytes: different');
    expect(html).toContain('Analyst notes: changed');
    expect(html).toContain('Comparison notes: not compared, source changed');
    expect(html).toContain('Only exact ordered primary AND baseline CSV equality allows comparison notes and applied-anchor flags.');
  });

  it('reports metadata flags without printing the filenames or titles', () => {
    const html = renderReviewComparison('paired', paired({
      metadata: { primary_filename: 'equal', baseline_filename: 'different', baseline_title: 'equal' },
      left: { exact_bundle_sha256: 'left-a', expected_bundle_digest_matched: true, primary_sha256: 'primary-a', baseline_sha256: 'baseline-a', filename: 'private-a.csv' },
    }));
    expect(html).toContain('Primary filename: equal');
    expect(html).toContain('Baseline title: equal');
    expect(html).not.toContain('private-a.csv');
    expect(html).toContain('Values are omitted.');
  });

  it('escapes a digest that could become markup', () => {
    const html = renderReviewComparison('notebook', notebook({
      left: { exact_bundle_sha256: '<svg onload="alert(1)">', expected_bundle_digest_matched: true, saved_copy_count: 1, source_sha256: 's' },
    }));
    expect(html).not.toContain('<svg');
    expect(html).toContain('&lt;svg onload=&quot;alert(1)&quot;&gt;');
  });
});
