import { create } from 'zustand';
import { useAuthStore } from './authStore';
import { audit } from './auditStore';
import { scopedStorageKey } from '../utils/storageScope';

const MAX_NOTIFICATIONS = 50;
const STORAGE_KEY = 'skydash_notifications';
const STORAGE_VERSION = 1;
const STATUSES = ['new', 'acknowledged', 'escalated'];

const SEED_NOTIFICATIONS = [
  {
    id: 1, type: 'intel', title: 'New entities detected',
    message: '3 new entities detected near warehouse district',
    severity: 'info', timestamp: new Date(Date.now() - 720000),
    read: false, entityId: 'ent-003',
  },
  {
    id: 2, type: 'alert', title: 'Low battery warning',
    message: 'ALPHA-1 battery below 30%',
    severity: 'warning', timestamp: new Date(Date.now() - 300000),
    read: false, location: { lat: 37.7749, lon: -122.4194 },
  },
  {
    id: 3, type: 'alert', title: 'Geofence breach',
    message: 'Geofence breach: BRAVO-2 exited Zone Alpha',
    severity: 'critical', timestamp: new Date(Date.now() - 120000),
    read: false, location: { lat: 37.7849, lon: -122.4094 },
  },
  {
    id: 4, type: 'system', title: 'ADS-B feed connected',
    message: 'ADS-B feed connected — tracking 12 aircraft',
    severity: 'info', timestamp: new Date(Date.now() - 1800000),
    read: true,
  },
  {
    id: 5, type: 'mission', title: 'Mission updated',
    message: 'Mission OVERWATCH updated by analyst',
    severity: 'info', timestamp: new Date(Date.now() - 3600000),
    read: true, missionId: 'mission-001',
  },
  {
    id: 6, type: 'alert', title: 'Signal interference',
    message: 'RF interference detected on CHARLIE-3 downlink — 5.8 GHz band',
    severity: 'warning', timestamp: new Date(Date.now() - 480000),
    read: false,
  },
];

// Seeded items are demo samples, not live detections. They carry sample: true
// so the UI can label them and nobody reads them as real fleet events.
const withStatus = (list) => list.map((n) => ({ status: 'new', sample: true, ...n }));

const computeUnread = (notifications) =>
  notifications.filter((n) => !n.read).length;

const isStored = (n) => Boolean(n) && typeof n === 'object'
  && (typeof n.id === 'string' || typeof n.id === 'number')
  && typeof n.title === 'string' && n.title.trim()
  && typeof n.message === 'string'
  && typeof n.read === 'boolean'
  && STATUSES.includes(n.status)
  && !Number.isNaN(Date.parse(n.timestamp));

// An acknowledgement has to survive a reload: the audit trail already records
// it, so a fresh-looking alert list would contradict the record.
function loadNotifications() {
  try {
    const raw = localStorage.getItem(scopedStorageKey(STORAGE_KEY));
    if (!raw) return withStatus(SEED_NOTIFICATIONS);
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.version !== STORAGE_VERSION || !Array.isArray(parsed.notifications)) {
      return withStatus(SEED_NOTIFICATIONS);
    }
    const kept = parsed.notifications.filter(isStored).slice(0, MAX_NOTIFICATIONS);
    // An empty saved list is a real state (everything dismissed). A non-empty
    // list where nothing validates is a corrupt payload, so show the samples.
    if (parsed.notifications.length > 0 && kept.length === 0) return withStatus(SEED_NOTIFICATIONS);
    return kept.map((n) => ({ ...n, timestamp: new Date(n.timestamp) }));
  } catch {
    return withStatus(SEED_NOTIFICATIONS);
  }
}

function persistNotifications(notifications) {
  try {
    localStorage.setItem(scopedStorageKey(STORAGE_KEY), JSON.stringify({
      version: STORAGE_VERSION,
      notifications: notifications.map((n) => ({
        ...n,
        timestamp: n.timestamp instanceof Date ? n.timestamp.toISOString() : n.timestamp,
      })),
    }));
  } catch { /* storage blocked or over quota — alerts still work for this session */ }
}

const useNotificationStore = create((set, get) => {
  const initial = loadNotifications();

  const save = (notifications) => {
    persistNotifications(notifications);
    return { notifications, unreadCount: computeUnread(notifications) };
  };

  return {
    notifications: initial,
    unreadCount: computeUnread(initial),

    addNotification: (notification) => set((s) => {
      const entry = {
        ...notification,
        id: Date.now() + '-' + Math.random().toString(36).slice(2, 6),
        read: false,
        status: 'new',
        timestamp: new Date(),
      };
      return save([entry, ...s.notifications].slice(0, MAX_NOTIFICATIONS));
    }),

    markRead: (id) => set((s) => save(s.notifications.map((n) =>
      n.id === id ? { ...n, read: true } : n,
    ))),

    // Workflow status for alerts: new -> acknowledged -> escalated
    // Each change records who acted and when, and writes an audit entry.
    setStatus: (id, status) => {
      const target = get().notifications.find((n) => n.id === id);
      if (!target) return;
      const actor = useAuthStore.getState().user?.username || 'local operator';
      const statusAt = new Date();
      set((s) => save(s.notifications.map((n) =>
        n.id === id ? { ...n, status, read: true, statusAt, statusBy: actor } : n,
      )));
      audit(status === 'escalated' ? 'escalate' : 'acknowledge', 'alert',
        `${status === 'escalated' ? 'Escalated' : 'Acknowledged'} "${target.title}" (${target.severity || 'info'}) as ${actor}`);
    },

    acknowledge: (id) => get().setStatus(id, 'acknowledged'),
    escalate: (id) => get().setStatus(id, 'escalated'),

    // Alerts and escalations still needing an operator decision
    getNeedsAttention: () => get().notifications.filter(
      (n) => n.type === 'alert' && n.status !== 'acknowledged'
        && (n.severity === 'critical' || n.severity === 'warning' || n.status === 'escalated'),
    ),

    markAllRead: () => set((s) => save(s.notifications.map((n) => ({ ...n, read: true })))),

    dismiss: (id) => set((s) => save(s.notifications.filter((n) => n.id !== id))),

    clearAll: () => set(() => save([])),

    // Re-read for the account that just signed in.
    reload: () => set(() => save(loadNotifications())),

    // Back to the samples in memory only, so a sign-out does not overwrite
    // anything that account saved.
    reset: () => {
      const seeded = withStatus(SEED_NOTIFICATIONS);
      set(() => ({ notifications: seeded, unreadCount: computeUnread(seeded) }));
    },

    getByType: (type) => get().notifications.filter((n) => n.type === type),

    getUnread: () => get().notifications.filter((n) => !n.read),
  };
});

// Global notify helper (mirrors toast() pattern)
export const notify = (opts) =>
  useNotificationStore.getState().addNotification(opts);

if (import.meta.env.DEV) window.__skydash_notify = notify;

export default useNotificationStore;
