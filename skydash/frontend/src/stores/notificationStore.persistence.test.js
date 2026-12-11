// @vitest-environment jsdom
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

const stored = (id, extra = {}) => ({
  id, type: 'alert', title: 'Rule ' + id, message: 'm', severity: 'warning',
  timestamp: '2026-03-01T10:00:00.000Z', read: false, status: 'new', ...extra,
});

describe('notification persistence', () => {
  it('keeps an acknowledgement across a reload', async () => {
    const first = (await import('./notificationStore')).default;
    first.getState().acknowledge(3);
    expect(first.getState().notifications.find((n) => n.id === 3).status).toBe('acknowledged');
    vi.resetModules();
    const second = (await import('./notificationStore')).default;
    const reloaded = second.getState().notifications.find((n) => n.id === 3);
    expect(reloaded.status).toBe('acknowledged');
    expect(reloaded.read).toBe(true);
    expect(reloaded.timestamp instanceof Date).toBe(true);
  });

  it('keeps a runtime alert and a dismissal', async () => {
    const first = (await import('./notificationStore')).default;
    first.getState().addNotification({ type: 'alert', title: 'Gate breach', message: 'LIDAR tripped', severity: 'critical' });
    const added = first.getState().notifications[0];
    first.getState().dismiss(1);
    vi.resetModules();
    const second = (await import('./notificationStore')).default;
    const titles = second.getState().notifications.map((n) => n.title);
    expect(titles).toContain('Gate breach');
    expect(titles).not.toContain('New entities detected');
    expect(second.getState().notifications.some((n) => n.id === added.id)).toBe(true);
  });

  it('falls back to the samples when the payload is unusable', async () => {
    store['skydash_notifications'] = JSON.stringify({ version: 1, notifications: [{ id: 9, title: '' }, null, stored('ok', { status: 'bogus' })] });
    const { default: useNotificationStore } = await import('./notificationStore');
    expect(useNotificationStore.getState().notifications.map((n) => n.title)).toContain('Geofence breach');
  });

  it('reads only the signed-in account alerts', async () => {
    store['skydash_user'] = JSON.stringify({ username: 'anshaj' });
    store['skydash_notifications::anshaj'] = JSON.stringify({ version: 1, notifications: [stored('mine', { title: 'Mine' })] });
    store['skydash_notifications'] = JSON.stringify({ version: 1, notifications: [stored('theirs', { title: 'Theirs' })] });
    const { default: useNotificationStore } = await import('./notificationStore');
    const titles = useNotificationStore.getState().notifications.map((n) => n.title);
    expect(titles).toEqual(['Mine']);
  });
});
