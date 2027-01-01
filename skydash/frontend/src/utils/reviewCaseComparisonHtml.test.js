import { describe, it, expect } from 'vitest';
import { renderReviewCaseComparison } from './reviewCaseComparisonHtml';

const comparison = (over = {}) => ({
  format: 'skydash-review-case-revision-comparison-v1',
  left: { exact_bundle_sha256: 'aaaa1111', source_sha256: 'bbbb2222', expected_bundle_digest_matched: true },
  right: { exact_bundle_sha256: 'cccc3333', source_sha256: 'bbbb2222', expected_bundle_digest_matched: false },
  exact_artifact_bytes_equal: false,
  validated_content_equal: false,
  source_bytes_equal: true,
  source_filename_changed: true,
  review: {
    comparable: true,
    title: 'changed',
    analyst_notes: 'unchanged',
    instructor_markers: 'changed',
    instructor_discussion: 'unchanged',
    envelope_profile: 'changed',
    envelope_notes: 'unchanged',
  },
  scope: 'Scope text',
  ...over,
});

describe('renderReviewCaseComparison', () => {
  it('renders a static document with a CSP and no scripts or external assets', () => {
    const html = renderReviewCaseComparison(comparison());
    expect(html.startsWith('<!doctype html>')).toBe(true);
    expect(html).toContain('Content-Security-Policy');
    expect(html).toContain("default-src 'none'");
    expect(html).not.toContain('<script');
    expect(html).not.toContain('http://');
    expect(html).not.toContain('https://');
  });

  it('reports the agreement indicators and each review flag', () => {
    const html = renderReviewCaseComparison(comparison());
    expect(html).toContain('Complete artifact bytes: different');
    expect(html).toContain('Validated case content: different');
    expect(html).toContain('Embedded CSV source bytes: equal');
    expect(html).toContain('Source filename metadata: different');
    expect(html).toContain('Title: changed');
    expect(html).toContain('Analyst notes: unchanged');
    expect(html).toContain('Instructor marker array: changed');
    expect(html).toContain('Envelope notes: unchanged');
    expect(html).toContain('Exact source CSV bytes agree. Review sections compared.');
  });

  it('suppresses every review flag when the sources differ', () => {
    const html = renderReviewCaseComparison(comparison({
      source_bytes_equal: false,
      review: { comparable: false, title: 'not_compared_source_changed', analyst_notes: 'not_compared_source_changed', instructor_markers: 'not_compared_source_changed', instructor_discussion: 'not_compared_source_changed', envelope_profile: 'not_compared_source_changed', envelope_notes: 'not_compared_source_changed' },
    }));
    expect(html).toContain('Source CSV bytes differ. Review sections NOT compared.');
    expect(html).toContain('Title: not compared, source changed');
    expect(html).toContain('Envelope notes: not compared, source changed');
    expect(html).not.toContain('Title: changed');
  });

  it('says when no independent expectation was supplied for a side', () => {
    const html = renderReviewCaseComparison(comparison());
    expect(html).toContain('Caller-supplied expected complete-case digest matched.');
    expect(html).toContain('No independent complete-case expectation supplied for this side.');
  });

  it('escapes anything that could become markup', () => {
    const html = renderReviewCaseComparison(comparison({
      left: { exact_bundle_sha256: '<img src=x onerror="alert(1)">', source_sha256: 'b', expected_bundle_digest_matched: true },
    }));
    expect(html).not.toContain('<img');
    expect(html).toContain('&lt;img src=x onerror=&quot;alert(1)&quot;&gt;');
  });

  it('prints no filenames and keeps the custody caveats', () => {
    const html = renderReviewCaseComparison(comparison({
      left: { exact_bundle_sha256: 'aaaa1111', source_sha256: 'bbbb2222', expected_bundle_digest_matched: true, filename: 'private-flight.csv' },
      right: { exact_bundle_sha256: 'cccc3333', source_sha256: 'bbbb2222', expected_bundle_digest_matched: false, filename: 'private-flight.csv' },
    }));
    expect(html).not.toContain('private-flight.csv');
    expect(html).toContain('No authenticated history, authorship or readiness claim.');
    expect(html).toContain('Filenames are not printed.');
  });
});
