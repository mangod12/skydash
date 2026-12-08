import { describe, it, expect } from 'vitest';
import { renderTrainingIntake } from './trainingIntakeHtml';

const H = (c) => c.repeat(64);
const src = (c) => ({ sha256: H(c), samples: 10, start_s: 0, end_s: 9 });
const base = (over = {}) => ({
  bundle_count: 1,
  format: 'x-v2',
  exact_manifest_sha256: H('a'),
  expected_manifest_digest_matched: false,
  repeated_sources: [],
  repeated_artifacts: [],
  receipts: [{
    ordinal: 1, kind: 'case',
    receipt: { exact_bundle_sha256: H('b'), source: src('c'), included_reviews: { instructor_markers: 2, evaluated_envelope: true } },
  }],
  ...over,
});

describe('renderTrainingIntake', () => {
  it('renders a full document with the no-lineage notice', () => {
    const html = renderTrainingIntake(base());
    expect(html.startsWith('<!doctype html>')).toBe(true);
    expect(html).toContain('Conversion lineage not checked');
    expect(html).toContain('for 1 listed bundle.');
    expect(html).toContain('Manifest version: 2');
    expect(html).toContain('No external complete-manifest digest was supplied');
    expect(html).toContain('Instructor markers: 2. Envelope review included: yes.');
    expect(html).toContain('No exact CSV hash is reused');
  });

  it('pluralises bundles, reports v1 manifests and matched digests', () => {
    const html = renderTrainingIntake(base({ bundle_count: 3, format: 'x-v1', expected_manifest_digest_matched: true }));
    expect(html).toContain('for 3 listed bundles.');
    expect(html).toContain('Manifest version: 1');
    expect(html).toContain('A caller-supplied expected complete-manifest digest matched.');
  });

  it('renders paired and notebook bundles', () => {
    const html = renderTrainingIntake(base({ receipts: [
      { ordinal: 1, kind: 'paired', receipt: { exact_bundle_sha256: H('b'), primary: src('c'), baseline: src('d'),
        included_reviews: { primary_instructor_markers: 1, evaluated_envelope: false, applied_manual_anchors: true } } },
      { ordinal: 2, kind: 'notebook', receipt: { exact_bundle_sha256: H('e'), source: src('f'), saved_copy_count: 1,
        copies: [{ ordinal: 1, first_row: 2, last_row: 9, samples: 8, intervals_over_5s: 0,
          channels: { altitude_m: { known: 8, missing: 0 }, ground_speed_m_s: { known: 7, missing: 1 }, battery_pct: { known: 8, missing: 0 } } }] } },
      { ordinal: 3, kind: 'notebook', receipt: { exact_bundle_sha256: H('9'), source: src('8'), saved_copy_count: 0, copies: [] } },
    ] }));
    expect(html).toContain('Applied manual anchors included: yes.');
    expect(html).toContain('<td>primary</td>');
    expect(html).toContain('<td>baseline</td>');
    expect(html).toContain('2 to 9');
    expect(html).toContain('7 / 1');
    expect(html).toContain('No saved copies in this notebook.');
  });

  it('lists reused sources and repeated artifacts', () => {
    const html = renderTrainingIntake(base({
      repeated_sources: [{ sha256: H('c'), references: [{ ordinal: 1, role: 'source' }, { ordinal: 2, role: 'primary' }] }],
      repeated_artifacts: [{ sha256: H('b'), ordinals: [1, 2] }],
    }));
    expect(html).toContain('Bundle 1 source; Bundle 2 primary');
    expect(html).toContain('Bundle 1; Bundle 2');
    expect(html).not.toContain('No exact complete-artifact hash is repeated');
  });

  it('renders lineage evidence', () => {
    const lineage = {
      expected_lineage_manifest_digest_matched: true, exact_lineage_manifest_sha256: H('1'),
      conversions: [{ ordinal: 1, receipt: { exact_original_sha256: H('2'), exact_recipe_sha256: H('3'), exact_converted_sha256: H('4') } }],
      review_sources: [
        { bundle_ordinal: 1, kind: 'case', role: 'source', source_sha256: H('c'), matching_conversion_ordinals: [1, 2] },
        { bundle_ordinal: 2, kind: 'case', role: 'source', source_sha256: H('d'), matching_conversion_ordinals: [] },
      ],
      require_all_review_sources: false, all_review_sources_linked: false, unreferenced_conversion_ordinals: [],
    };
    const html = renderTrainingIntake(base(), lineage);
    expect(html).toContain('Reproduced conversion relations');
    expect(html).toContain('Caller-supplied expected complete-lineage-manifest digest matched.');
    expect(html).toContain('1, 2');
    expect(html).toContain('No exact relation');
    expect(html).toContain('Some review-source roles have no exact reproduced relation.');
    expect(html).toContain('Unreferenced conversion ordinals: none.');
    expect(html).not.toContain('Conversion lineage not checked');
  });

  it('escapes interpolated values', () => {
    const bad = '<script>"&\'';
    const html = renderTrainingIntake(base({ receipts: [{ ordinal: 1, kind: bad,
      receipt: { exact_bundle_sha256: bad, source: src('c'), included_reviews: { instructor_markers: 0, evaluated_envelope: false } } }] }));
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;&quot;&amp;&#39;');
  });
});
