import { describe, it, expect, vi, afterEach } from 'vitest';
import { findCorrelations, buildTimeline, getTimeScale, formatTickLabel, TIME_RANGES } from './temporalAnalysis';

const MIN = 60000;
const ev = (entityId, t) => ({ entityId, time: t });

afterEach(() => vi.useRealTimers());

describe('findCorrelations', () => {
  it('groups events from different entities inside the window', () => {
    const r = findCorrelations([ev('a', 0), ev('b', 2 * MIN), ev('c', 60 * MIN)], 5 * MIN);
    expect(r).toHaveLength(1);
    expect(r[0].entityIds).toEqual(['a', 'b']);
    expect(r[0].time).toBe(MIN);
  });

  it('never groups two events from the same entity', () => {
    expect(findCorrelations([ev('a', 0), ev('a', MIN)])).toEqual([]);
  });

  it('is order independent and does not mutate input', () => {
    const input = [ev('b', 2 * MIN), ev('a', 0)];
    const copy = [...input];
    expect(findCorrelations(input)).toHaveLength(1);
    expect(input).toEqual(copy);
  });

  it('ignores invalid events and bad arguments', () => {
    expect(findCorrelations(null)).toEqual([]);
    expect(findCorrelations([ev('a', 0)])).toEqual([]);
    expect(findCorrelations([ev('a', 0), ev('b', NaN), { time: 5 }, null])).toEqual([]);
    expect(findCorrelations([ev('a', 0), ev('b', 1)], -1)).toEqual([]);
    expect(findCorrelations([ev('a', 0), ev('b', 1)], Infinity)).toEqual([]);
  });

  it('window boundary is inclusive', () => {
    expect(findCorrelations([ev('a', 0), ev('b', 5 * MIN)], 5 * MIN)).toHaveLength(1);
    expect(findCorrelations([ev('a', 0), ev('b', 5 * MIN + 1)], 5 * MIN)).toHaveLength(0);
  });
});

describe('buildTimeline', () => {
  const now = Date.UTC(2026, 0, 10, 12);
  const ents = [{ id: 'a' }, { id: 'b' }];

  it('builds sorted lanes per entity and drops unknown entities', () => {
    const t = buildTimeline(ents, [ev('a', 5000), ev('a', 1000), ev('zzz', 3000)]);
    expect(t.lanes.map((l) => l.events.map((e) => e.time))).toEqual([[1000, 5000], []]);
  });

  it('applies the range cutoff relative to now', () => {
    vi.useFakeTimers(); vi.setSystemTime(now);
    const t = buildTimeline(ents, [ev('a', now - 30 * MIN), ev('a', now - 3 * 3600000)], '1h');
    expect(t.lanes[0].events).toHaveLength(1);
  });

  it('unknown range keys fall back to all', () => {
    vi.useFakeTimers(); vi.setSystemTime(now);
    const t = buildTimeline(ents, [ev('a', now - 400 * 86400000)], 'constructor');
    expect(t.lanes[0].events).toHaveLength(1);
  });

  it('pads the range by at least a minute and defaults to the last hour when empty', () => {
    vi.useFakeTimers(); vi.setSystemTime(now);
    const one = buildTimeline(ents, [ev('a', now)]);
    expect(one.timeRange).toEqual({ start: now - MIN, end: now + MIN });
    const none = buildTimeline(ents, []);
    expect(none.timeRange.start).toBe(now - 3600000 - 3 * MIN);
    expect(none.timeRange.end).toBe(now + 3 * MIN);
  });

  it('tolerates non-array inputs', () => {
    expect(buildTimeline(null, undefined).lanes).toEqual([]);
  });
});

describe('getTimeScale', () => {
  it('maps time to x and back', () => {
    const s = getTimeScale(1000, 2000, 500);
    expect(s.toX(1500)).toBe(250);
    expect(s.toTime(250)).toBe(1500);
  });

  it('recovers from non-finite or inverted ranges and widths', () => {
    expect(getTimeScale(NaN, 5, 100).toX(1)).toBe(100);
    expect(getTimeScale(10, 10, 0).toX(11)).toBe(1);
    expect(getTimeScale(10, 5, 100).tickMarks).toBeDefined();
  });

  it('produces aligned ticks bounded by the width', () => {
    const start = Date.UTC(2026, 0, 1, 0, 0, 30);
    const s = getTimeScale(start, start + 3600000, 800);
    expect(s.tickMarks.length).toBeGreaterThan(0);
    expect(s.tickMarks.length).toBeLessThanOrEqual(10);
    expect(s.tickMarks.every((t) => t % MIN === 0 && t >= start)).toBe(true);
  });

  it('never makes an unbounded tick list for huge ranges', () => {
    expect(getTimeScale(0, 8e15, 100000).tickMarks.length).toBeLessThanOrEqual(1001);
  });
});

describe('formatTickLabel', () => {
  it('uses a date for ranges over a day and a time otherwise', () => {
    const t = new Date(2026, 0, 5, 14, 30).getTime();
    expect(formatTickLabel(t, 2 * 86400000)).toMatch(/05 Jan/);
    expect(formatTickLabel(t, 3600000)).toBe('14:30');
  });

  it('exposes the range table', () => {
    expect(TIME_RANGES['1h']).toBe(3600000);
    expect(TIME_RANGES.all).toBe(Infinity);
  });
});
