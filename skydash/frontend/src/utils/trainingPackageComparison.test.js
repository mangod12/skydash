import { describe, it, expect } from 'vitest';
import { compareCheckedTrainingPackages } from './trainingPackageComparison';

const item = (ordinal, kind, sha, src = {}) => ({ ordinal, kind, receipt: { exact_bundle_sha256: sha, ...src } });
const pkg = (receipts, manifest = 'M') => ({ format: 'f1', exact_manifest_sha256: manifest, expected_manifest_digest_matched: false, bundle_count: receipts.length, receipts });
const caseItem = (o, sha, csv) => item(o, 'case', sha, { source: { sha256: csv } });
const pairItem = (o, sha, p, b) => item(o, 'paired', sha, { primary: { sha256: p }, baseline: { sha256: b } });

describe('compareCheckedTrainingPackages', () => {
  it('reports equal for identical packages', () => {
    const a = pkg([caseItem(1, 'A1', 'C1'), pairItem(2, 'A2', 'C2', 'C3')]);
    const out = compareCheckedTrainingPackages(a, pkg([caseItem(1, 'A1', 'C1'), pairItem(2, 'A2', 'C2', 'C3')]));
    expect(out.exact_manifest_bytes_equal).toBe(true);
    expect(out.ordered_artifact_sequence_equal).toBe(true);
    expect(out.artifact_occurrence_inventory_equal).toBe(true);
    expect(out.source_occurrence_inventory_equal).toBe(true);
    expect(out.source_groups).toHaveLength(3);
    expect(out.left.bundle_count).toBe(2);
  });

  it('keeps inventory equal but sequence different when artifacts are reordered', () => {
    const l = pkg([caseItem(1, 'A1', 'C1'), caseItem(2, 'A2', 'C2')]);
    const r = pkg([caseItem(1, 'A2', 'C2'), caseItem(2, 'A1', 'C1')], 'M2');
    const out = compareCheckedTrainingPackages(l, r);
    expect(out.exact_manifest_bytes_equal).toBe(false);
    expect(out.ordered_artifact_sequence_equal).toBe(false);
    expect(out.artifact_occurrence_inventory_equal).toBe(true);
  });

  it('groups artifacts by kind plus digest and records each ordinal reference', () => {
    const l = pkg([caseItem(1, 'X', 'C1')]);
    const r = pkg([pairItem(1, 'X', 'C1', 'C1')]);
    const out = compareCheckedTrainingPackages(l, r);
    expect(out.artifact_groups).toHaveLength(2);
    expect(out.artifact_occurrence_inventory_equal).toBe(false);
    const src = out.source_groups.find((g) => g.sha256 === 'C1');
    expect(src.left_references).toEqual([{ ordinal: 1, kind: 'case', role: 'source' }]);
    expect(src.right_references.map((x) => x.role)).toEqual(['primary', 'baseline']);
    expect(src.occurrence_counts_equal).toBe(false);
  });

  it('flags repeated artifacts on one side only', () => {
    const l = pkg([caseItem(1, 'A', 'C'), caseItem(2, 'A', 'C')]);
    const r = pkg([caseItem(1, 'A', 'C')]);
    const out = compareCheckedTrainingPackages(l, r);
    expect(out.artifact_occurrence_inventory_equal).toBe(false);
    expect(out.ordered_artifact_sequence_equal).toBe(false);
    expect(out.artifact_groups[0].left_references).toHaveLength(2);
  });

  it('does not print private paths or text', () => {
    const out = JSON.stringify(compareCheckedTrainingPackages(pkg([caseItem(1, 'A', 'C')]), pkg([caseItem(1, 'A', 'C')])));
    expect(out).not.toMatch(/"(filename|notes|title)"/);
  });
});
