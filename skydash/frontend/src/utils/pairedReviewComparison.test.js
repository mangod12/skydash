import { describe, it, expect } from 'vitest';
import { compareCheckedPairedReviews } from './pairedReviewComparison';

const paired = (over = {}) => ({
  sha256: 'bundle-a',
  expectedMatched: true,
  opened: {
    primary: {
      log: { sha256: 'primary-a', filename: 'a.csv' },
      data: { review: { title: 'A title', notes: 'A notes' }, debrief: { markers: [{ id: 'm1', time_s: 5, text: 'x' }], notes: 'A held' }, envelope: { profile: { name: 'calm' }, notes: 'A env' } },
    },
    comparison: {
      baseline: { sha256: 'baseline-a', filename: 'b.csv', title: 'B title' },
      notes: 'comparison notes',
      alignment: { manual: false },
    },
    data: { paired: true },
  },
  ...over,
});

const withRoles = (primarySha, baselineSha) => {
  const base = paired();
  return {
    ...base,
    opened: {
      ...base.opened,
      primary: { ...base.opened.primary, log: { ...base.opened.primary.log, sha256: primarySha } },
      comparison: { ...base.opened.comparison, baseline: { ...base.opened.comparison.baseline, sha256: baselineSha } },
    },
  };
};

describe('compareCheckedPairedReviews', () => {
  it('reports an identical pair as unchanged', () => {
    const result = compareCheckedPairedReviews(paired(), paired());
    expect(result.format).toBe('skydash-paired-revision-comparison-v1');
    expect(result.source_roles).toEqual({ primary_bytes_equal: true, baseline_bytes_equal: true, ordered_pair_bytes_equal: true });
    expect(result.primary_review.comparable).toBe(true);
    expect(result.primary_review.title).toBe('unchanged');
    expect(result.comparison_review.comparable).toBe(true);
    expect(result.comparison_review.notes).toBe('unchanged');
  });

  it('gates the primary review on the primary source and the comparison review on both roles', () => {
    const changedPrimary = compareCheckedPairedReviews(paired(), withRoles('primary-b', 'baseline-a'));
    expect(changedPrimary.source_roles).toEqual({ primary_bytes_equal: false, baseline_bytes_equal: true, ordered_pair_bytes_equal: false });
    expect(changedPrimary.primary_review.comparable).toBe(false);
    expect(changedPrimary.primary_review.analyst_notes).toBe('not_compared_source_changed');
    expect(changedPrimary.comparison_review.comparable).toBe(false);

    const changedBaseline = compareCheckedPairedReviews(paired(), withRoles('primary-a', 'baseline-b'));
    expect(changedBaseline.source_roles).toEqual({ primary_bytes_equal: true, baseline_bytes_equal: false, ordered_pair_bytes_equal: false });
    expect(changedBaseline.primary_review.comparable).toBe(true);
    expect(changedBaseline.primary_review.title).toBe('unchanged');
    expect(changedBaseline.comparison_review.comparable).toBe(false);
    expect(changedBaseline.comparison_review.applied_anchors).toBe('not_compared_source_changed');
  });

  it('reports changed words and anchors when the sources are the same', () => {
    const edited = paired();
    edited.opened = {
      ...edited.opened,
      data: { paired: false },
      primary: { ...edited.opened.primary, data: { ...edited.opened.primary.data, review: { title: 'A title', notes: 'A notes, edited' } } },
      comparison: { ...edited.opened.comparison, notes: 'comparison notes, edited', alignment: { manual: true } },
    };
    const result = compareCheckedPairedReviews(paired(), edited);
    expect(result.primary_review.analyst_notes).toBe('changed');
    expect(result.primary_review.title).toBe('unchanged');
    expect(result.comparison_review.notes).toBe('changed');
    expect(result.comparison_review.applied_anchors).toBe('changed');
    expect(result.validated_content_equal).toBe(false);
  });

  it('compares filenames and baseline titles as metadata only', () => {
    const renamed = paired();
    renamed.opened = {
      ...renamed.opened,
      primary: { ...renamed.opened.primary, log: { ...renamed.opened.primary.log, filename: 'a-copy.csv' } },
      comparison: { ...renamed.opened.comparison, baseline: { ...renamed.opened.comparison.baseline, title: 'B title, renamed' } },
    };
    const result = compareCheckedPairedReviews(paired(), renamed);
    expect(result.metadata).toEqual({ primary_filename: 'changed', baseline_filename: 'unchanged', baseline_title: 'changed' });
    expect(result.primary_review.comparable).toBe(true);
  });

  it('carries both bundle digests and keeps private words out of the scope text', () => {
    const result = compareCheckedPairedReviews(paired({ sha256: 'bundle-z', expectedMatched: false }), paired());
    expect(result.left).toMatchObject({ exact_bundle_sha256: 'bundle-z', expected_bundle_digest_matched: false, primary_sha256: 'primary-a', baseline_sha256: 'baseline-a' });
    expect(result.exact_artifact_bytes_equal).toBe(false);
    expect(result.scope).not.toContain('A notes');
    expect(result.scope).not.toContain('comparison notes');
  });
});
