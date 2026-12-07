import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { useProvenanceStore, logProvenance } from './provenanceStore';

const seed = useProvenanceStore.getState().entries;

beforeEach(() => { useProvenanceStore.setState({ entries: seed }); });
afterEach(() => { vi.useRealTimers(); });

describe('provenanceStore', () => {
  it('addEntry appends with defaults and a valid ISO timestamp', () => {
    useProvenanceStore.getState().addEntry('ent-x', 'created', 'hello');
    const e = useProvenanceStore.getState().entries.at(-1);
    expect(e).toMatchObject({ entityId: 'ent-x', action: 'created', actor: 'analyst', detail: 'hello' });
    expect(new Date(e.timestamp).toISOString()).toBe(e.timestamp);
    expect(typeof e.id).toBe('string');
  });

  it('gives each entry a unique id', () => {
    const s = useProvenanceStore.getState();
    s.addEntry('ent-x', 'a', '1');
    s.addEntry('ent-x', 'a', '2');
    const ids = useProvenanceStore.getState().entries.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('keeps only the latest 1000 entries', () => {
    useProvenanceStore.setState({ entries: [] });
    for (let i = 0; i < 1005; i++) useProvenanceStore.getState().addEntry('e', 'a', `d${i}`);
    const { entries } = useProvenanceStore.getState();
    expect(entries).toHaveLength(1000);
    expect(entries[0].detail).toBe('d5');
    expect(entries.at(-1).detail).toBe('d1004');
  });

  it('getForEntity filters by entity', () => {
    const list = useProvenanceStore.getState().getForEntity('ent-001');
    expect(list).toHaveLength(4);
    expect(list.every((e) => e.entityId === 'ent-001')).toBe(true);
    expect(useProvenanceStore.getState().getForEntity('nope')).toEqual([]);
  });

  it('getChain orders oldest first even when entries were added out of order', () => {
    useProvenanceStore.setState({
      entries: [
        { id: '2', entityId: 'e', action: 'b', actor: 'x', timestamp: '2026-01-02T00:00:00.000Z' },
        { id: '1', entityId: 'e', action: 'a', actor: 'x', timestamp: '2026-01-01T00:00:00.000Z' },
      ],
    });
    expect(useProvenanceStore.getState().getChain('e').map((e) => e.id)).toEqual(['1', '2']);
  });

  it('getSourceCount counts distinct actors', () => {
    expect(useProvenanceStore.getState().getSourceCount('ent-001')).toBe(3);
    expect(useProvenanceStore.getState().getSourceCount('nope')).toBe(0);
  });

  it('getLastVerified returns the newest confirmed timestamp or null', () => {
    useProvenanceStore.setState({
      entries: [
        { id: '1', entityId: 'e', action: 'confirmed', actor: 'a', timestamp: '2026-01-01T00:00:00.000Z' },
        { id: '2', entityId: 'e', action: 'confirmed', actor: 'a', timestamp: '2026-03-01T00:00:00.000Z' },
        { id: '3', entityId: 'e', action: 'updated', actor: 'a', timestamp: '2026-05-01T00:00:00.000Z' },
      ],
    });
    expect(useProvenanceStore.getState().getLastVerified('e')).toBe('2026-03-01T00:00:00.000Z');
    expect(useProvenanceStore.getState().getLastVerified('none')).toBeNull();
  });

  it('logProvenance writes through the store', () => {
    logProvenance('ent-y', 'sourced', 'via helper', 'osint');
    expect(useProvenanceStore.getState().getForEntity('ent-y')[0]).toMatchObject({ actor: 'osint', detail: 'via helper' });
  });
});
