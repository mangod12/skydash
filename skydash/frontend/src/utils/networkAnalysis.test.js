import { describe, it, expect } from 'vitest';
import { generateNetworkSummary } from './networkAnalysis';

const ent = (id, threatLevel = 'low') => ({ id, name: id.toUpperCase(), threatLevel });
const rel = (from, to, type = 'linked') => ({ from, to, type });
const MIN = 60000;

describe('generateNetworkSummary', () => {
  it('handles empty and non-array input', () => {
    const s = generateNetworkSummary(null, undefined, 'x');
    expect(s.nodeCount).toBe(0);
    expect(s.edgeCount).toBe(0);
    expect(s.hubEntities).toEqual([]);
    expect(s.keyFindings.at(-1)).toBe('0 entities tracked across 0 confirmed relationships.');
  });

  it('computes density, hubs and isolated entities', () => {
    const s = generateNetworkSummary(
      [ent('a'), ent('b'), ent('c'), ent('d'), ent('e')],
      [rel('a', 'b'), rel('a', 'c'), rel('a', 'd')], [],
    );
    expect(s.nodeCount).toBe(5);
    expect(s.edgeCount).toBe(3);
    expect(s.networkDensity).toBeCloseTo(0.3);
    expect(s.hubEntities[0]).toEqual({ id: 'a', name: 'A', connections: 3 });
    expect(s.isolatedEntities).toEqual([{ id: 'e', name: 'E' }]);
    expect(s.keyFindings).toContain('A is a critical hub with 3 connections.');
    expect(s.keyFindings).toContain('1 isolated entity requires further link analysis.');
  });

  it('drops invalid ids, self links, dangling links and duplicate edges', () => {
    const s = generateNetworkSummary(
      [ent('a'), ent('a'), ent('b'), { id: '' }, null, { id: NaN }],
      [rel('a', 'a'), rel('a', 'zzz'), rel('a', 'b'), rel('b', 'a')], [],
    );
    expect(s.nodeCount).toBe(2);
    expect(s.edgeCount).toBe(1);
  });

  it('ranks strongest links by relationships plus close-in-time events and names them', () => {
    const t0 = 1_700_000_000_000;
    const s = generateNetworkSummary(
      [ent('a'), ent('b'), ent('c')],
      [rel('a', 'b'), rel('b', 'c')],
      [
        { entityId: 'a', time: t0 }, { entityId: 'b', time: t0 + 10 * MIN },
        { entityId: 'b', time: t0 + 500 * MIN }, { entityId: 'c', time: t0 + 900 * MIN },
      ],
    );
    expect(s.strongestLinks[0]).toMatchObject({ fromName: 'A', toName: 'B', count: 2 });
    expect(s.strongestLinks[1]).toMatchObject({ fromName: 'B', toName: 'C', count: 1 });
  });

  it('ignores events with non-finite times or unknown entities', () => {
    const s = generateNetworkSummary(
      [ent('a'), ent('b')], [rel('a', 'b')],
      [{ entityId: 'a', time: NaN }, { entityId: 'b', time: Infinity }, { entityId: 'q', time: 1 }],
    );
    expect(s.strongestLinks[0].count).toBe(1);
    expect(s.temporalTrend.label).toBe('Insufficient data');
  });

  it('flags separate clusters and critical concentration', () => {
    const s = generateNetworkSummary(
      [ent('a', 'critical'), ent('b'), ent('c'), ent('d')],
      [rel('a', 'b'), rel('c', 'd')], [],
    );
    expect(s.communityCount).toBe(2);
    expect(s.threatConcentration[0].maxThreat).toBe('critical');
    expect(s.threatConcentration[0].label).toBe('A');
    expect(s.keyFindings.some((f) => /2 distinct clusters/.test(f))).toBe(true);
    expect(s.keyFindings.some((f) => /Critical threat concentrated around A/.test(f))).toBe(true);
  });

  it('scores unknown threat levels as zero rather than NaN', () => {
    const s = generateNetworkSummary([{ id: 'a', name: 'A', threatLevel: 'weird' }], [], []);
    expect(s.threatConcentration[0].avgThreat).toBe(0);
  });

  it('detects accelerating and declining activity', () => {
    const mk = (times) => times.map((time) => ({ entityId: 'a', time }));
    const fast = generateNetworkSummary([ent('a')], [], mk([0, 1000, 2000, 3000, 3100, 3200, 3300, 3400]));
    expect(fast.temporalTrend.direction).toBe('growing');
    expect(fast.keyFindings).toContain('Network activity is accelerating — increased operational tempo detected.');
    const slow = generateNetworkSummary([ent('a')], [], mk([0, 100, 200, 300, 1300, 2300, 3300, 4300]));
    expect(slow.temporalTrend.direction).toBe('shrinking');
    const even = generateNetworkSummary([ent('a')], [], mk([0, 1000, 2000, 3000, 4000, 5000, 6000, 7000]));
    expect(even.temporalTrend.direction).toBe('stable');
  });
});
