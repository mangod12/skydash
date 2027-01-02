import { describe, it, expect } from 'vitest';
import { renderTrainingComparison } from './trainingComparisonHtml';

const data = (over = {}) => ({
  left: { bundle_count: 2, manifest_receipt_format: 'skydash-training-manifest-v1', exact_manifest_sha256: 'manifest-left', expected_manifest_digest_matched: true },
  right: { bundle_count: 3, manifest_receipt_format: 'skydash-training-manifest-v1', exact_manifest_sha256: 'manifest-right', expected_manifest_digest_matched: false },
  exact_manifest_bytes_equal: false,
  ordered_artifact_sequence_equal: false,
  artifact_occurrence_inventory_equal: true,
  source_occurrence_inventory_equal: true,
  artifact_groups: [
    { kind: 'case', sha256: 'artifact-a', occurrence_counts_equal: true, left_references: [{ ordinal: 1 }], right_references: [{ ordinal: 2 }] },
  ],
  source_groups: [
    { sha256: 'source-a', occurrence_counts_equal: false, left_references: [{ ordinal: 1, kind: 'case', role: 'primary' }], right_references: [] },
  ],
  ...over,
});

describe('renderTrainingComparison', () => {
  it('renders a static document with a CSP and no scripts or external assets', () => {
    const html = renderTrainingComparison(data());
    expect(html.startsWith('<!doctype html>')).toBe(true);
    expect(html).toContain("default-src 'none'");
    expect(html).not.toContain('<script');
    expect(html).not.toContain('http://');
    expect(html).not.toContain('https://');
  });

  it('states each manifest and the four package indicators', () => {
    const html = renderTrainingComparison(data());
    expect(html).toContain('2 listed bundles. Manifest receipt format: skydash-training-manifest-v1.');
    expect(html).toContain('3 listed bundles.');
    expect(html).toContain('Caller-supplied expected complete-manifest digest matched.');
    expect(html).toContain('No independent complete-manifest expectation supplied for this side.');
    expect(html).toContain('Complete manifest bytes: different');
    expect(html).toContain('Ordered complete-artifact sequence: different');
    expect(html).toContain('Complete-artifact occurrence inventory: equal');
    expect(html).toContain('CSV source occurrence inventory: equal');
  });

  it('keeps repeated ordinals and says when counts differ', () => {
    const html = renderTrainingComparison(data());
    expect(html).toContain('Complete artifact group 1: case');
    expect(html).toContain('Equal occurrence counts on both sides.');
    expect(html).toContain('CSV source group 1');
    expect(html).toContain('Occurrence counts differ between sides.');
    expect(html).toContain('Bundle 1: case / primary');
    expect(html).toContain('No exact occurrence on this side.');
  });

  it('warns that equal source counts are not independent flights', () => {
    const html = renderTrainingComparison(data());
    expect(html).toContain('Never add these references as independent flights or completion counts.');
    expect(html).toContain('Counts exact embedded CSV byte references, not their position or role assignment.');
  });

  it('escapes manifest digests and receipt formats', () => {
    const html = renderTrainingComparison(data({
      left: { bundle_count: 1, manifest_receipt_format: '<b>v1</b>', exact_manifest_sha256: '<img src=x onerror="alert(1)">', expected_manifest_digest_matched: true },
    }));
    expect(html).not.toContain('<img');
    expect(html).not.toContain('<b>v1</b>');
    expect(html).toContain('&lt;b&gt;v1&lt;/b&gt;');
    expect(html).toContain('&lt;img src=x onerror=&quot;alert(1)&quot;&gt;');
  });

  it('keeps the caveat that the output is not a merged package or backup', () => {
    const html = renderTrainingComparison(data());
    expect(html).toContain('No combined samples, durations, flight totals, merged package, patch, annotation transfer, conversion-lineage check, source backup or complete workspace/handoff certificate is produced.');
    expect(html).toContain('Private filenames, paths, titles, notes, marker text/IDs, criteria, coordinates and readings are omitted.');
  });
});
