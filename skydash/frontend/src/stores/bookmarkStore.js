import { create } from 'zustand';
import { scopedStorageKey } from '../utils/storageScope';

const STORAGE_KEY = 'skydash_bookmarks';
const storageKey = () => scopedStorageKey(STORAGE_KEY);
const STORAGE_VERSION = 2;

const DEFAULT_BOOKMARKS = [
  {
    id: 'bk-default-1',
    name: 'High Threat Entities',
    type: 'filter',
    config: { types: [], threat: 'high', confidence: null, sort: 'threat', searchQuery: '' },
    createdAt: Date.now(),
  },
  {
    id: 'bk-default-2',
    name: 'Vehicles Only',
    type: 'filter',
    config: { types: ['vehicle'], threat: null, confidence: null, sort: 'name', searchQuery: '' },
    createdAt: Date.now(),
  },
  {
    id: 'bk-default-3',
    name: 'Default Map View',
    type: 'mapview',
    config: { center: [37.7755, -122.4180], zoom: 14, layers: { satellite: false, grid: true, flightPath: true, adsb: true, heatmap: true, entities: true, fleet: true, geofences: true } },
    createdAt: Date.now(),
  },
];

const loadBookmarks = () => {
  try {
    const raw = localStorage.getItem(storageKey());
    if (!raw) return DEFAULT_BOOKMARKS;
    const saved = JSON.parse(raw);
    // Version check — discard stale data on schema change
    if (!saved || saved.version !== STORAGE_VERSION) return DEFAULT_BOOKMARKS;
    if (!Array.isArray(saved.bookmarks)) return DEFAULT_BOOKMARKS;
    // Drop malformed or duplicate entries so a hand-edited payload cannot crash the bar.
    const seen = new Set();
    return saved.bookmarks.filter((b) => {
      const ok = b && typeof b === 'object' && typeof b.id === 'string' && b.id
        && typeof b.name === 'string' && b.name.trim()
        && (b.type === 'filter' || b.type === 'mapview')
        && b.config && typeof b.config === 'object' && !Array.isArray(b.config)
        && !seen.has(b.id);
      if (ok) seen.add(b.id);
      return ok;
    });
  } catch {
    return DEFAULT_BOOKMARKS;
  }
};

const persist = (bookmarks) => {
  try {
    localStorage.setItem(storageKey(), JSON.stringify({ version: STORAGE_VERSION, bookmarks }));
  } catch { /* quota exceeded — noop */ }
};

export const useBookmarkStore = create((set, get) => ({
  bookmarks: loadBookmarks(),
  activeBookmarkId: null,

  addBookmark: (bookmark) => {
    const entry = {
      ...bookmark,
      id: `bk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: Date.now(),
    };
    const next = [...get().bookmarks, entry];
    set({ bookmarks: next });
    persist(next);
    return entry;
  },

  removeBookmark: (id) => {
    const next = get().bookmarks.filter((b) => b.id !== id);
    const activeId = get().activeBookmarkId === id ? null : get().activeBookmarkId;
    set({ bookmarks: next, activeBookmarkId: activeId });
    persist(next);
  },

  renameBookmark: (id, name) => {
    const next = get().bookmarks.map((b) => (b.id === id ? { ...b, name } : b));
    set({ bookmarks: next });
    persist(next);
  },

  // Re-read for the account that just signed in.
  reload: () => set({ bookmarks: loadBookmarks(), activeBookmarkId: null }),

  setActive: (id) => set({ activeBookmarkId: id }),
  clearActive: () => set({ activeBookmarkId: null }),

  getByType: (type) => get().bookmarks.filter((b) => b.type === type),
}));
