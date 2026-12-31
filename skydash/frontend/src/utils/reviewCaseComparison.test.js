import { describe, it, expect } from 'vitest';
import { compareCheckedReviewCases } from './reviewCaseComparison';

const review = (over = {}) => ({
  sha256: 'bundle-a',
  expectedMatched: true,
  log: { sha256: 'source-a', filename: 'flight.csv' },
  data: {
    review: { title: 'Night sortie', notes: 'Looks stable' },
    debrief: { markers: [{ id: 'm1', time_s: 12, text: 'check' }], notes: 'Held' },
    envelope: { profile: { name: 'calm', max: 5 }, notes: 'within' },
  },
  ...over,
});

describe('compareCheckedReviewCases', () => {
  it('reports an identical case as unchanged everywhere', () => {
    const result = compareCheckedReviewCases(review(), review());
    expect(result.format).toBe('skydash-review-case-revision-comparison-v1');
    expect(result.exact_artifact_bytes_equal).toBe(true);
    expect(result.validated_content_equal).toBe(true);
    expect(result.source_bytes_equal).toBe(true);
    expect(result.source_filename_changed).toBe(false);
    expect(result.review.comparable).toBe(true);
    expect(Object.values(result.review).filter((v) => typeof v === 'string')).toEqual(['unchanged', 'unchanged', 'unchanged', 'unchanged', 'unchanged', 'unchanged']);
  });

  it('treats object key order as equal but text and marker arrays as content', () => {
    const left = review();
    const right = review({
      data: {
        review: { notes: 'Looks stable', title: 'Night sortie' },
        debrief: { markers: [{ text: 'check', time_s: 12, id: 'm1' }], notes: 'Held' },
        envelope: { notes: 'within', profile: { max: 5, name: 'calm' } },
      },
    });
    const result = compareCheckedReviewCases(left, right);
    expect(result.review.title).toBe('unchanged');
    expect(result.review.instructor_markers).toBe('unchanged');
    expect(result.validated_content_equal).toBe(true);

    const changed = compareCheckedReviewCases(left, review({ data: { ...left.data, debrief: { markers: [{ id: 'm1', time_s: 13, text: 'check' }], notes: 'Held' } } }));
    expect(changed.review.instructor_markers).toBe('changed');
    expect(changed.review.analyst_notes).toBe('unchanged');
    expect(changed.validated_content_equal).toBe(false);
  });

  it('suppresses every review comparison when the source bytes differ', () => {
    const result = compareCheckedReviewCases(review(), review({ log: { sha256: 'source-b', filename: 'flight.csv' } }));
    expect(result.source_bytes_equal).toBe(false);
    expect(result.review.comparable).toBe(false);
    expect(result.review.title).toBe('not_compared_source_changed');
    expect(result.review.envelope_notes).toBe('not_compared_source_changed');
  });

  it('reports a renamed source as metadata only and keeps comparing the review', () => {
    const result = compareCheckedReviewCases(review(), review({ log: { sha256: 'source-a', filename: 'copy.csv' } }));
    expect(result.source_filename_changed).toBe(true);
    expect(result.review.comparable).toBe(true);
    expect(result.review.title).toBe('unchanged');
  });

  it('treats a missing envelope as null rather than a change against an empty profile', () => {
    const left = review({ data: { review: { title: 't', notes: 'n' }, debrief: { markers: [], notes: '' } } });
    const right = review({ data: { review: { title: 't', notes: 'n' }, debrief: { markers: [], notes: '' }, envelope: { profile: null, notes: null } } });
    const result = compareCheckedReviewCases(left, right);
    expect(result.review.envelope_profile).toBe('unchanged');
    expect(result.review.envelope_notes).toBe('unchanged');
  });

  it('carries the caller digests and prints no private words in the scope text', () => {
    const result = compareCheckedReviewCases(review({ sha256: 'bundle-z', expectedMatched: false }), review());
    expect(result.left.exact_bundle_sha256).toBe('bundle-z');
    expect(result.left.expected_bundle_digest_matched).toBe(false);
    expect(result.exact_artifact_bytes_equal).toBe(false);
    expect(result.scope).not.toContain('Night sortie');
    expect(result.scope).not.toContain('Looks stable');
  });
});
