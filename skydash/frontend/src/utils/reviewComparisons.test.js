import { describe, it, expect } from 'vitest';
import { compareCheckedReviewCases } from './reviewCaseComparison';
import { compareCheckedNotebookReviews } from './notebookReviewComparison';
import { compareCheckedPairedReviews } from './pairedReviewComparison';
import { reproduceCSVConversion } from './conversionReproduction';

const caseOf = (over = {}, src = 'S', sha = 'B1', name = 'a.csv') => ({
  sha256: sha, expectedMatched: false, log: { sha256: src, filename: name },
  data: { review: { title: 't', notes: 'n' }, debrief: { markers: [{ id: 1, time: 1 }], notes: 'd' }, envelope: null, ...over },
});

describe('compareCheckedReviewCases', () => {
  it('reports unchanged for identical cases', () => {
    const out = compareCheckedReviewCases(caseOf(), caseOf());
    expect(out.review.comparable).toBe(true);
    expect(out.exact_artifact_bytes_equal).toBe(true);
    expect(out.validated_content_equal).toBe(true);
    expect(out.review.title).toBe('unchanged');
    expect(out.review.envelope_profile).toBe('unchanged');
  });
  it('flags changed fields independent of object key order', () => {
    const l = caseOf({ review: { title: 't', notes: 'n' } });
    const r = caseOf({ review: { notes: 'n2', title: 't' } }, 'S', 'B2');
    const out = compareCheckedReviewCases(l, r);
    expect(out.review.analyst_notes).toBe('changed');
    expect(out.review.title).toBe('unchanged');
    expect(out.exact_artifact_bytes_equal).toBe(false);
    expect(out.validated_content_equal).toBe(false);
  });
  it('suppresses all review flags when source bytes differ, even with equal text', () => {
    const out = compareCheckedReviewCases(caseOf({}, 'S1'), caseOf({}, 'S2', 'B1', 'b.csv'));
    expect(out.review.comparable).toBe(false);
    expect(out.source_bytes_equal).toBe(false);
    expect(out.source_filename_changed).toBe(true);
    for (const k of ['title', 'analyst_notes', 'instructor_markers', 'instructor_discussion', 'envelope_profile', 'envelope_notes']) {
      expect(out.review[k]).toBe('not_compared_source_changed');
    }
  });
  it('does not print private text in the receipt', () => {
    const out = JSON.stringify(compareCheckedReviewCases(caseOf({ review: { title: 'SECRET-TITLE', notes: 'SECRET-NOTE' } }), caseOf()));
    expect(out).not.toContain('SECRET');
  });
});

const nb = (windows, src = 'S', sha = 'B1') => ({ sha256: sha, expectedMatched: false, opened: { log: { sha256: src, filename: 'f' }, data: { notebook: { windows } } } });
const win = (id, first, last, label = 'l', notes = 'n') => ({ id, first_row: first, last_row: last, label, notes });

describe('compareCheckedNotebookReviews', () => {
  it('matches by local id and flags per-field changes and side-only ordinals', () => {
    const out = compareCheckedNotebookReviews(
      nb([win('a', 1, 2), win('b', 3, 4), win('c', 5, 6)]),
      nb([win('z', 9, 9), win('b', 3, 5, 'l2'), win('a', 1, 2)], 'S', 'B2'),
    );
    expect(out.review.comparable).toBe(true);
    const byLeft = Object.fromEntries(out.review.matched_by_local_id.map((m) => [m.left_ordinal, m]));
    expect(byLeft[1]).toMatchObject({ right_ordinal: 3, ordinal_changed: true, inclusive_bounds_changed: false, label_changed: false });
    expect(byLeft[2]).toMatchObject({ right_ordinal: 2, ordinal_changed: false, inclusive_bounds_changed: true, label_changed: true, notes_changed: false });
    expect(out.review.left_only_ordinals).toEqual([3]);
    expect(out.review.right_only_ordinals).toEqual([1]);
    expect(out.left.saved_copy_count).toBe(3);
  });
  it('does not compare copies when source bytes differ', () => {
    const out = compareCheckedNotebookReviews(nb([win('a', 1, 2)], 'S1'), nb([win('a', 1, 2)], 'S2'));
    expect(out.review).toEqual({ comparable: false, reason: 'not_compared_source_changed' });
  });
});

const pr = (o) => ({
  sha256: o.sha ?? 'B', expectedMatched: false,
  opened: {
    data: o.data ?? {},
    primary: { log: { sha256: o.p ?? 'P', filename: o.pf ?? 'p.csv' }, data: { review: { title: o.title ?? 't', notes: 'n' }, debrief: { markers: [], notes: '' }, envelope: null } },
    comparison: { baseline: { sha256: o.b ?? 'BL', filename: 'b.csv', title: 'bt' }, notes: o.cnotes ?? 'cn', alignment: o.align ?? [] },
  },
});

describe('compareCheckedPairedReviews', () => {
  it('compares both layers when the ordered source pair matches', () => {
    const out = compareCheckedPairedReviews(pr({}), pr({ title: 'new', cnotes: 'x' }));
    expect(out.source_roles.ordered_pair_bytes_equal).toBe(true);
    expect(out.primary_review.title).toBe('changed');
    expect(out.comparison_review).toMatchObject({ comparable: true, notes: 'changed', applied_anchors: 'unchanged' });
    expect(out.metadata.primary_filename).toBe('unchanged');
  });
  it('a changed baseline suppresses only comparison flags', () => {
    const out = compareCheckedPairedReviews(pr({}), pr({ b: 'BL2' }));
    expect(out.primary_review.comparable).toBe(true);
    expect(out.comparison_review).toMatchObject({ comparable: false, notes: 'not_compared_source_changed', applied_anchors: 'not_compared_source_changed' });
  });
  it('a changed primary suppresses primary flags', () => {
    const out = compareCheckedPairedReviews(pr({}), pr({ p: 'P2', pf: 'q.csv' }));
    expect(out.primary_review.title).toBe('not_compared_source_changed');
    expect(out.metadata.primary_filename).toBe('changed');
  });
});

describe('reproduceCSVConversion', () => {
  it('requires a fresh WGS84 confirmation before reading anything', async () => {
    await expect(reproduceCSVConversion('a,b', '{}', new Uint8Array())).rejects.toThrow('Fresh source-coordinate confirmation required.');
    await expect(reproduceCSVConversion('a,b', '{}', new Uint8Array(), { confirmedWGS84: 'yes' })).rejects.toThrow('Fresh source-coordinate confirmation required.');
  });
});
