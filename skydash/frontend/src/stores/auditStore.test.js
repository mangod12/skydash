import { describe, it, expect, beforeEach } from 'vitest';
import { useAuditStore, audit } from './auditStore';

beforeEach(() => useAuditStore.getState().clear());

describe('auditStore', () => {
  it('logs newest first with id, ISO timestamp and meta', () => {
    audit('create', 'entity', 'first', { entityId: 'e1' });
    audit('delete', 'map', 'second');
    const [newest, oldest] = useAuditStore.getState().entries;
    expect(newest).toMatchObject({ action: 'delete', category: 'map', detail: 'second' });
    expect(oldest).toMatchObject({ action: 'create', entityId: 'e1' });
    expect(new Date(oldest.timestamp).toISOString()).toBe(oldest.timestamp);
    expect(newest.id).not.toBe(oldest.id);
  });

  it('keeps only the latest 500 entries', () => {
    for (let i = 0; i < 505; i++) audit('view', 'system', `d${i}`);
    const { entries } = useAuditStore.getState();
    expect(entries).toHaveLength(500);
    expect(entries[0].detail).toBe('d504');
    expect(entries.at(-1).detail).toBe('d5');
  });

  it('filters by category, entity and mission', () => {
    audit('create', 'entity', 'a', { entityId: 'e1' });
    audit('link', 'mission', 'b', { missionId: 'm1', entityId: 'e1' });
    audit('create', 'mission', 'c', { missionId: 'm2' });
    const s = useAuditStore.getState();
    expect(s.getByCategory('mission')).toHaveLength(2);
    expect(s.getByEntity('e1')).toHaveLength(2);
    expect(s.getByMission('m2').map((e) => e.detail)).toEqual(['c']);
    expect(s.getByEntity('none')).toEqual([]);
  });

  it('clear empties the log', () => {
    audit('view', 'system', 'x');
    useAuditStore.getState().clear();
    expect(useAuditStore.getState().entries).toEqual([]);
  });
});
