import { describe, it, expect } from 'vitest';
import { compareCheckedNotebookReviews } from './notebookReviewComparison';

const snapshot = (over = {}) => ({
  sha256: 'bundle-a',
  expectedMatched: true,
  opened: {
    log: { sha256: 'source-a', filename: 'flight.csv' },
    data: {
      notebook: {
        windows: [
          { id: 'w1', first_row: 1, last_row: 10, label: 'Climb', notes: 'smooth' },
          { id: 'w2', first_row: 11, last_row: 20, label: 'Cruise', notes: '' },
        ],
      },
    },
  },
  ...over,
});

const windows = (list, source = 'source-a') => ({
  sha256: 'bundle-b',
  expectedMatched: true,
  opened: { log: { sha256: source, filename: 'flight.csv' }, data: { notebook: { windows: list } } },
});

describe('compareCheckedNotebookReviews', () => {
  it('matches copies by their local id and reports no change for an identical notebook', () => {
    const result = compareCheckedNotebookReviews(snapshot(), snapshot());
    expect(result.format).toBe('skydash-notebook-revision-comparison-v1');
    expect(result.review.comparable).toBe(true);
    expect(result.review.matched_by_local_id).toEqual([
      { left_ordinal: 1, right_ordinal: 1, ordinal_changed: false, inclusive_bounds_changed: false, label_changed: false, notes_changed: false },
      { left_ordinal: 2, right_ordinal: 2, ordinal_changed: false, inclusive_bounds_changed: false, label_changed: false, notes_changed: false },
    ]);
    expect(result.left.saved_copy_count).toBe(2);
  });

  it('reports bounds, label and note edits against the same id', () => {
    const result = compareCheckedNotebookReviews(
      snapshot(),
      windows([{ id: 'w1', first_row: 1, last_row: 12, label: 'Climb', notes: 'rough' }, { id: 'w2', first_row: 13, last_row: 20, label: 'Cruise', notes: '' }]),
    );
    expect(result.review.matched_by_local_id[0]).toMatchObject({ inclusive_bounds_changed: true, label_changed: false, notes_changed: true });
    expect(result.review.matched_by_local_id[1]).toMatchObject({ inclusive_bounds_changed: true, notes_changed: false });
  });

  it('reports moved ordinals without treating them as content changes', () => {
    const result = compareCheckedNotebookReviews(
      snapshot(),
      windows([{ id: 'w2', first_row: 11, last_row: 20, label: 'Cruise', notes: '' }, { id: 'w1', first_row: 1, last_row: 10, label: 'Climb', notes: 'smooth' }]),
    );
    expect(result.review.matched_by_local_id[0]).toMatchObject({ left_ordinal: 1, right_ordinal: 2, ordinal_changed: true, inclusive_bounds_changed: false });
    expect(result.review.matched_by_local_id[1]).toMatchObject({ left_ordinal: 2, right_ordinal: 1, ordinal_changed: true });
  });

  it('keeps copies without a shared id as left-only or right-only', () => {
    const result = compareCheckedNotebookReviews(snapshot(), windows([{ id: 'w1', first_row: 1, last_row: 10, label: 'Climb', notes: 'smooth' }, { id: 'w9', first_row: 21, last_row: 30, label: 'Descent', notes: '' }]));
    expect(result.review.left_only_ordinals).toEqual([2]);
    expect(result.review.right_only_ordinals).toEqual([2]);
    expect(result.review.matched_by_local_id).toHaveLength(1);
  });

  it('suppresses the notebook comparison when the embedded source bytes differ', () => {
    const result = compareCheckedNotebookReviews(snapshot(), windows([{ id: 'w1', first_row: 1, last_row: 10, label: 'Climb', notes: 'smooth' }], 'source-b'));
    expect(result.source_bytes_equal).toBe(false);
    expect(result.review).toEqual({ comparable: false, reason: 'not_compared_source_changed' });
  });

  it('compares saved copies in order and ignores JSON key order in content equality', () => {
    const left = snapshot();
    const reordered = {
      sha256: 'bundle-a',
      expectedMatched: true,
      opened: {
        log: { filename: 'flight.csv', sha256: 'source-a' },
        data: { notebook: { windows: [{ notes: 'smooth', label: 'Climb', last_row: 10, first_row: 1, id: 'w1' }, { notes: '', label: 'Cruise', last_row: 20, first_row: 11, id: 'w2' }] } },
      },
    };
    const result = compareCheckedNotebookReviews(left, reordered);
    expect(result.validated_content_equal).toBe(true);
    expect(result.exact_artifact_bytes_equal).toBe(true);
    expect(result.source_filename_changed).toBe(false);
  });
});
