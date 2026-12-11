import { create } from 'zustand';
import { scopedStorageKey } from '../utils/storageScope';

// AuditEntry shape:
// { id, timestamp, action, category, detail, entityId?, missionId? }
//
// Categories: 'entity', 'mission', 'map', 'export', 'system'
// Actions: 'create', 'update', 'delete', 'link', 'unlink', 'export', 'annotate', 'view'

const MAX_ENTRIES = 500;
const STORAGE_KEY = 'skydash_audit';
const STORAGE_VERSION = 1;

function isEntry(e) {
  return Boolean(e) && typeof e === 'object'
    && typeof e.id === 'string' && e.id
    && typeof e.timestamp === 'string' && !Number.isNaN(Date.parse(e.timestamp))
    && typeof e.action === 'string' && e.action
    && typeof e.category === 'string' && e.category
    && typeof e.detail === 'string';
}

function loadEntries() {
  try {
    const raw = localStorage.getItem(scopedStorageKey(STORAGE_KEY));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.version !== STORAGE_VERSION || !Array.isArray(parsed.entries)) return [];
    return parsed.entries.filter(isEntry).slice(0, MAX_ENTRIES);
  } catch {
    return [];
  }
}

function persistEntries(entries) {
  try {
    localStorage.setItem(scopedStorageKey(STORAGE_KEY), JSON.stringify({ version: STORAGE_VERSION, entries }));
  } catch { /* storage blocked or over quota — the in-memory trail still works */ }
}

const uid = () => Date.now() + '-' + Math.random().toString(36).slice(2, 6);

export const useAuditStore = create((set, get) => ({
  entries: loadEntries(),

  log: (action, category, detail, meta = {}) => {
    const entry = {
      id: uid(),
      timestamp: new Date().toISOString(),
      action,
      category,
      detail,
      ...meta,
    };
    const entries = [entry, ...get().entries].slice(0, MAX_ENTRIES);
    set({ entries });
    persistEntries(entries);
  },

  getByCategory: (cat) => get().entries.filter((e) => e.category === cat),
  getByEntity: (id) => get().entries.filter((e) => e.entityId === id),
  getByMission: (id) => get().entries.filter((e) => e.missionId === id),
  // Re-read for the account that just signed in.
  reload: () => set({ entries: loadEntries() }),

  clear: () => { set({ entries: [] }); persistEntries([]); },
}));

/** Global audit helper — call from anywhere without hooks */
export const audit = (action, category, detail, meta) =>
  useAuditStore.getState().log(action, category, detail, meta);
