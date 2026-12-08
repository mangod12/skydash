import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { validTimedEvents, eventWindow, bucketEvents, buildGrid } from './eventBuckets';

const NOW = Date.UTC(2026, 0, 1, 12, 0, 0);
beforeEach(() => vi.useFakeTimers().setSystemTime(NOW));
afterEach(() => vi.useRealTimers());

describe('validTimedEvents', () => {
  it('drops non-arrays, bad times and future events', () => {
    expect(validTimedEvents(null, NOW)).toEqual([]);
    const ok = { time: NOW - 1000 };
    const out = validTimedEvents([ok, null, { time: NaN }, { time: '5' }, { time: Infinity }, { time: NOW + 1 }, { time: 9e15 }], NOW);
    expect(out).toEqual([ok]);
  });
});

describe('eventWindow', () => {
  it('uses at least a one-minute span', () => {
    expect(eventWindow([{ time: NOW }], NOW, 12).step).toBe(5000);
    expect(eventWindow([{ time: NOW - 120000 }], NOW, 12)).toEqual({ oldest: NOW - 120000, step: 10000 });
  });
});

describe('bucketEvents', () => {
  it('returns nothing without valid events', () => {
    expect(bucketEvents([])).toEqual([]);
    expect(bucketEvents([{ time: NOW + 5000, severity: 'info' }])).toEqual([]);
  });
  it('maps severities and puts the newest event in the last bucket', () => {
    const b = bucketEvents([
      { time: NOW - 120000, severity: 'info' },
      { time: NOW - 60000, severity: 'warning' },
      { time: NOW, severity: 'critical' },
      { time: NOW - 100000, severity: 'bogus' },
    ]);
    expect(b).toHaveLength(12);
    expect(b[0].low).toBe(1);
    expect(b[11].critical).toBe(1);
    expect(b.reduce((n, x) => n + x.medium, 0)).toBe(1);
    expect(b.reduce((n, x) => n + x.low, 0)).toBe(2);
    expect(b[0].label).toMatch(/^\d\d:\d\d$/);
  });
  it('ignores prototype-key severities', () => {
    const b = bucketEvents([{ time: NOW - 1000, severity: 'constructor' }]);
    expect(b.reduce((n, x) => n + x.low, 0)).toBe(1);
  });
});

describe('buildGrid', () => {
  it('returns an empty 4x12 grid without valid events', () => {
    const { grid, colLabels } = buildGrid([]);
    expect(grid).toHaveLength(4);
    expect(grid.every((r) => r.length === 12 && r.every((c) => c === 0))).toBe(true);
    expect(colLabels).toEqual([]);
  });
  it('rows by severity, falling back to type then detection row', () => {
    const { grid, colLabels } = buildGrid([
      { time: NOW, severity: 'critical' },
      { time: NOW, severity: 'warning' },
      { time: NOW, type: 'info' },
      { time: NOW, severity: 'x', type: 'detection' },
      { time: NOW, type: 'toString' },
    ]);
    expect(grid.map((r) => r[0])).toEqual([1, 1, 1, 2]);
    expect(colLabels).toHaveLength(12);
  });
});
