import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { useMapStore } from './mapStore';
import { useIntelStore } from './intelStore';

beforeEach(() => vi.useFakeTimers().setSystemTime(1_700_000_000_000));
afterEach(() => vi.useRealTimers());

describe('ids generated in the same millisecond', () => {
  it('gives bearing lines distinct ids so removing one keeps the other', () => {
    useMapStore.setState({ bearingLines: [] });
    useMapStore.getState().addBearingLine({ from: [0, 0], bearing: 10 });
    useMapStore.getState().addBearingLine({ from: [1, 1], bearing: 20 });
    const [a, b] = useMapStore.getState().bearingLines;
    expect(a.id).not.toBe(b.id);
    useMapStore.getState().removeBearingLine(a.id);
    expect(useMapStore.getState().bearingLines.map((l) => l.id)).toEqual([b.id]);
  });

  it('gives intel events distinct ids', () => {
    const before = useIntelStore.getState().events.length;
    useIntelStore.getState().addEvent({ type: 'info', description: 'a' });
    useIntelStore.getState().addEvent({ type: 'info', description: 'b' });
    const added = useIntelStore.getState().events.slice(before);
    expect(added).toHaveLength(2);
    expect(added[0].id).not.toBe(added[1].id);
  });
});
