import { describe, it, expect } from 'vitest';
import { renderTrainingAgenda } from './trainingAgendaHtml';
import { renderPrivateDebrief } from './privateDebriefHtml';
import { linkCheckedTrainingConversions } from './trainingLineageLinks';

const EVIL = '<script>alert(1)</script>&"\'';

describe('renderTrainingAgenda', () => {
  const checked = { exact_manifest_sha256: 'a'.repeat(64), expected_manifest_digest_matched: false, bundles: [1, 2] };
  const chapter = (over = {}) => ({ ordinal: 1, kind: 'case', artifactDigest: 'b'.repeat(64), sourceDigest: 'c'.repeat(64), items: [], discussed: 2, undiscussedObservations: 3, ...over });

  it('escapes reviewer text and keeps a no-script CSP', () => {
    const html = renderTrainingAgenda([chapter({ items: [{ kind: 'Question', time: 4, timelineOrdinal: 1, text: EVIL }] })], checked);
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;&amp;&quot;&#39;');
    expect(html).toContain("default-src 'none'");
    expect(html).toContain('2 listed originals');
  });

  it('reports no eligible markers and notebook / paired chapter notes', () => {
    const html = renderTrainingAgenda([chapter(), chapter({ ordinal: 2, kind: 'notebook' }), chapter({ ordinal: 3, kind: 'paired' })], checked);
    expect(html).toContain('No Question or Follow-up marker is currently marked undiscussed');
    expect(html).toContain('saved window copies');
    expect(html).toContain('Baseline B, comparison notes and anchor labels are excluded');
  });

  it('reflects the manifest expectation result', () => {
    expect(renderTrainingAgenda([chapter()], checked)).toContain('No independent manifest expectation supplied');
    expect(renderTrainingAgenda([chapter()], { ...checked, expected_manifest_digest_matched: true })).toContain('Caller manifest expectation matched');
  });
});

describe('renderPrivateDebrief', () => {
  const data = (extra = {}) => ({
    sources: [{ role: 'Primary A', sha256: 'd'.repeat(64), samples: 10, start_s: 0, end_s: 9 }],
    sections: [{ heading: EVIL, text: EVIL }],
    ...extra,
  });

  it('escapes headings, body text and source roles', () => {
    const html = renderPrivateDebrief('case', data({ sources: [{ role: EVIL, sha256: EVIL, samples: 1, start_s: 0, end_s: 1 }] }), { digest: EVIL });
    expect(html).not.toContain('<script>');
    expect(html).toContain("default-src 'none'");
  });

  it('describes each kind and the digest expectation', () => {
    expect(renderPrivateDebrief('notebook', data(), { digest: 'x' })).toContain('Exact-source saved notebook');
    expect(renderPrivateDebrief('case', data(), { digest: 'x' })).toContain('Single primary A');
    const paired = data({ sources: [
      { role: 'Primary A', sha256: 'same', samples: 1, start_s: 0, end_s: 1 },
      { role: 'Baseline B', sha256: 'same', samples: 1, start_s: 0, end_s: 1 }] });
    const html = renderPrivateDebrief('paired', paired, { digest: 'x', expectedSha256: 'y' });
    expect(html).toContain('Ordered primary A and baseline B');
    expect(html).toContain('Identical exact source bytes');
    expect(html).toContain('digest matched');
    expect(renderPrivateDebrief('case', data(), { digest: 'x' })).toContain('No independent complete-original digest supplied');
  });

  it('marks compact sections and links the nav to section ids', () => {
    const html = renderPrivateDebrief('case', data({ sections: [{ heading: 'One', text: 't', compact: true }, { heading: 'Two', text: 'u' }] }), { digest: 'x' });
    expect(html).toContain('<section class="compact" aria-labelledby="section-1">');
    expect(html).toContain('<section class="chapter" aria-labelledby="section-2">');
    expect(html).toContain('href="#section-2"');
  });
});

describe('linkCheckedTrainingConversions', () => {
  const training = { receipts: [
    { ordinal: 1, kind: 'case', receipt: { source: { sha256: 'S1' } } },
    { ordinal: 2, kind: 'paired', receipt: { primary: { sha256: 'S2' }, baseline: { sha256: 'S3' } } },
  ] };
  const conversions = [
    { ordinal: 1, receipt: { exact_converted_sha256: 'S1' } },
    { ordinal: 2, receipt: { exact_converted_sha256: 'S3' } },
    { ordinal: 3, receipt: { exact_converted_sha256: 'ZZ' } },
  ];

  it('links review sources to matching conversions and lists unreferenced ones', () => {
    const out = linkCheckedTrainingConversions(training, conversions, { lineageDigest: 'L' });
    expect(out.review_sources.map((s) => [s.bundle_ordinal, s.role, s.matching_conversion_ordinals])).toEqual([
      [1, 'source', [1]], [2, 'primary', []], [2, 'baseline', [2]],
    ]);
    expect(out.unreferenced_conversion_ordinals).toEqual([3]);
    expect(out.all_review_sources_linked).toBe(false);
    expect(out.exact_lineage_manifest_sha256).toBe('L');
    expect(out.expected_lineage_manifest_digest_matched).toBe(false);
  });

  it('throws when every source must be covered and one is not', () => {
    expect(() => linkCheckedTrainingConversions(training, conversions, { lineageDigest: 'L', requireAllReviewSources: true })).toThrow(/no exact reproduced conversion link/);
  });

  it('succeeds with full coverage', () => {
    const all = [...conversions, { ordinal: 4, receipt: { exact_converted_sha256: 'S2' } }];
    const out = linkCheckedTrainingConversions(training, all, { lineageDigest: 'L', expectedMatched: true, requireAllReviewSources: true });
    expect(out.all_review_sources_linked).toBe(true);
    expect(out.expected_lineage_manifest_digest_matched).toBe(true);
  });
});
