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

const load = async () => (await import('./bookmarkStore')).useBookmarkStore.getState().bookmarks;
const good = (id, extra = {}) => ({ id, name: 'Name ' + id, type: 'filter', config: { types: [] }, createdAt: 1, ...extra });

describe('bookmark loading from localStorage', () => {
  it('falls back to defaults when nothing or garbage is stored', async () => {
    expect((await load()).map((b) => b.id)).toContain('bk-default-1');
    vi.resetModules();
    store.skydash_bookmarks = '{not json';
    expect((await load()).length).toBe(3);
  });

  it('falls back to defaults for a different version or non-array bookmarks', async () => {
    store.skydash_bookmarks = JSON.stringify({ version: 1, bookmarks: [good('a')] });
    expect((await load()).map((b) => b.id)).toContain('bk-default-1');
    vi.resetModules();
    store.skydash_bookmarks = JSON.stringify({ version: 2, bookmarks: 'x' });
    expect((await load()).length).toBe(3);
  });

  it('keeps valid entries and drops malformed or duplicate ones', async () => {
    store.skydash_bookmarks = JSON.stringify({ version: 2, bookmarks: [
      good('ok1'), null, 5, 'str', good('noname', { name: '' }), good('numname', { name: 7 }),
      good('badtype', { type: 'other' }), good('noconfig', { config: null }), good('arrcfg', { config: [] }),
      good('ok1'), { name: 'no id', type: 'filter', config: {} }, good('ok2', { type: 'mapview' }),
    ] });
    expect((await load()).map((b) => b.id)).toEqual(['ok1', 'ok2']);
  });

  it('keeps an intentionally emptied list instead of restoring defaults', async () => {
    store.skydash_bookmarks = JSON.stringify({ version: 2, bookmarks: [] });
    expect(await load()).toEqual([]);
  });
});
