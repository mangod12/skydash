import { describe, it, expect, beforeEach, vi } from 'vitest';

const store = {};
beforeEach(() => {
  vi.resetModules();
  for (const k of Object.keys(store)) delete store[k];
  vi.stubGlobal('localStorage', {
    getItem: (k) => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: (k) => { delete store[k]; },
  });
});

const entry = (id, extra = {}) => ({ id, timestamp: '2026-03-01T10:00:00.000Z', action: 'create', category: 'entity', detail: 'd' + id, ...extra });

describe('audit trail persistence', () => {
  it('keeps entries across a reload', async () => {
    const first = await import('./auditStore');
    first.audit('create', 'entity', 'Entity added', { entityId: 'e1' });
    vi.resetModules();
    const second = await import('./auditStore');
    const [saved] = second.useAuditStore.getState().entries;
    expect(saved).toMatchObject({ action: 'create', category: 'entity', detail: 'Entity added', entityId: 'e1' });
  });

  it('drops a malformed or stale payload instead of rendering it', async () => {
    store['skydash_audit'] = JSON.stringify({ version: 1, entries: [entry('ok'), { id: 'bad' }, null, entry('ok2', { timestamp: 'not a date' })] });
    const { useAuditStore } = await import('./auditStore');
    expect(useAuditStore.getState().entries.map((e) => e.id)).toEqual(['ok']);
    vi.resetModules();
    store['skydash_audit'] = JSON.stringify({ version: 99, entries: [entry('old')] });
    const again = await import('./auditStore');
    expect(again.useAuditStore.getState().entries).toEqual([]);
  });

  it('clears the saved trail as well as the in-memory one', async () => {
    const { useAuditStore, audit } = await import('./auditStore');
    audit('create', 'entity', 'Entity added');
    useAuditStore.getState().clear();
    expect(useAuditStore.getState().entries).toEqual([]);
    expect(JSON.parse(store['skydash_audit']).entries).toEqual([]);
  });

  it('reads only the signed-in account trail', async () => {
    store['skydash_user'] = JSON.stringify({ username: 'anshaj' });
    store['skydash_audit::anshaj'] = JSON.stringify({ version: 1, entries: [entry('mine')] });
    store['skydash_audit'] = JSON.stringify({ version: 1, entries: [entry('theirs')] });
    const { useAuditStore } = await import('./auditStore');
    expect(useAuditStore.getState().entries.map((e) => e.id)).toEqual(['mine']);
  });
});
