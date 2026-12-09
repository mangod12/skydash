import { describe, it, expect } from 'vitest';
import { linkCheckedTrainingConversions } from './trainingLineageLinks';

const src = (sha256) => ({ sha256 });
const training = {
  receipts: [
    { ordinal: 1, kind: 'case', receipt: { source: src('aaa') } },
    { ordinal: 2, kind: 'paired', receipt: { primary: src('bbb'), baseline: src('ccc') } },
  ],
};
const conv = (ordinal, converted) => ({ ordinal, receipt: { exact_converted_sha256: converted } });

describe('linkCheckedTrainingConversions', () => {
  it('links review sources to conversions by exact converted hash', () => {
    const out = linkCheckedTrainingConversions(training, [conv(1, 'aaa'), conv(2, 'ccc'), conv(3, 'zzz')], { lineageDigest: 'd1' });
    expect(out.format).toBe('skydash-training-lineage-receipt-v1');
    expect(out.exact_lineage_manifest_sha256).toBe('d1');
    expect(out.review_sources.map((s) => [s.bundle_ordinal, s.role, s.matching_conversion_ordinals])).toEqual([
      [1, 'source', [1]], [2, 'primary', []], [2, 'baseline', [2]],
    ]);
    expect(out.all_review_sources_linked).toBe(false);
    expect(out.unreferenced_conversion_ordinals).toEqual([3]);
    expect(out.expected_lineage_manifest_digest_matched).toBe(false);
    expect(out.require_all_review_sources).toBe(false);
  });

  it('keeps multiple relations for the same converted bytes separate', () => {
    const out = linkCheckedTrainingConversions(training, [conv(1, 'aaa'), conv(2, 'aaa')], { lineageDigest: 'd' });
    expect(out.review_sources[0].matching_conversion_ordinals).toEqual([1, 2]);
    expect(out.unreferenced_conversion_ordinals).toEqual([]);
  });

  it('reports fully linked when every role matches', () => {
    const out = linkCheckedTrainingConversions(training, [conv(1, 'aaa'), conv(2, 'bbb'), conv(3, 'ccc')], { lineageDigest: 'd', expectedMatched: true, requireAllReviewSources: true });
    expect(out.all_review_sources_linked).toBe(true);
    expect(out.expected_lineage_manifest_digest_matched).toBe(true);
    expect(out.require_all_review_sources).toBe(true);
  });

  it('throws when all sources are required but some are unlinked', () => {
    expect(() => linkCheckedTrainingConversions(training, [conv(1, 'aaa')], { lineageDigest: 'd', requireAllReviewSources: true }))
      .toThrow('no exact reproduced conversion link');
  });

  it('works with no options and no conversions', () => {
    const out = linkCheckedTrainingConversions({ receipts: [] }, []);
    expect(out.review_sources).toEqual([]);
    expect(out.all_review_sources_linked).toBe(true);
    expect(out.exact_lineage_manifest_sha256).toBeUndefined();
  });
});
