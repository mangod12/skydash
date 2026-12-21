// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { resetSessionData } from './sessionReset';
import { useIntelStore } from '../stores/intelStore';
import { useMissionStore } from '../stores/missionStore';
import { useTelemetryStore } from '../stores/telemetryStore';
import { useActivityStore } from '../stores/activityStore';
import useNotificationStore from '../stores/notificationStore';
import { useMapStore } from '../stores/mapStore';
import { useFeedStore } from '../stores/feedStore';
import { useProvenanceStore } from '../stores/provenanceStore';

beforeEach(() => {
  for (const store of [useIntelStore, useMissionStore, useTelemetryStore, useActivityStore, useNotificationStore, useMapStore, useFeedStore, useProvenanceStore]) {
    store.setState(store.getInitialState(), true);
  }
});

describe('resetSessionData', () => {
  it('clears what a signed-in session loaded', () => {
    useIntelStore.setState({
      entities: [{ id: 'secret-1', name: 'Asset One' }],
      events: [{ id: 'ev-1', description: 'Movement at gate' }],
      selectedEntityId: 'secret-1',
    });
    useMissionStore.setState({ missions: [{ id: 'm-1', name: 'Border sweep' }], activeMissionId: 'm-1' });
    useTelemetryStore.setState({ fleet: [{ id: 'drone-1' }], data: { battery: 40 }, isConnected: true });
    useActivityStore.setState({ activities: [{ id: 'a-1', text: 'Entity added' }] });
    useNotificationStore.setState({ notifications: [{ id: 'n-1', title: 'Alert' }], unreadCount: 1 });
    useMapStore.setState({ annotations: [{ id: 'ann-1', type: 'pin' }] });

    resetSessionData();

    expect(useIntelStore.getState().entities.some((e) => e.id === 'secret-1')).toBe(false);
    expect(useIntelStore.getState().events.some((e) => e.id === 'ev-1')).toBe(false);
    expect(useIntelStore.getState().selectedEntityId).toBeNull();
    expect(useMissionStore.getState().missions).toEqual([]);
    expect(useMissionStore.getState().activeMissionId).toBeNull();
    expect(useTelemetryStore.getState().fleet).toEqual([]);
    expect(useTelemetryStore.getState().data).toBeNull();
    expect(useTelemetryStore.getState().isConnected).toBe(false);
    expect(useActivityStore.getState().activities).toEqual([]);
    expect(useNotificationStore.getState().notifications.some((n) => n.id === 'n-1')).toBe(false);
    expect(useMapStore.getState().annotations).toEqual([]);
  });

  it('clears the feed and the provenance trail the session built', () => {
    useFeedStore.setState({
      items: [{ id: 'feed-1', title: 'Perimeter contact' }],
      pending: [{ id: 'feed-2', title: 'Held while paused' }],
      isPaused: true,
    });
    useProvenanceStore.setState((state) => ({
      entries: [...state.entries, { id: 'prov-user-1', entityId: 'secret-1', action: 'created', actor: 'analyst' }],
    }));
    expect(useProvenanceStore.getState().entries.some((e) => e.id === 'prov-user-1')).toBe(true);

    resetSessionData();

    expect(useFeedStore.getState().items).toEqual([]);
    expect(useFeedStore.getState().pending).toEqual([]);
    expect(useFeedStore.getState().isPaused).toBe(false);
    expect(useProvenanceStore.getState().entries.some((e) => e.id === 'prov-user-1')).toBe(false);
  });

  it('keeps the store actions usable after a reset', () => {
    resetSessionData();
    expect(typeof useIntelStore.getState().fetchIntel).toBe('function');
    expect(typeof useMissionStore.getState().fetchMissions).toBe('function');
    useActivityStore.getState().addActivity({ type: 'system', text: 'Signed out' });
    expect(useActivityStore.getState().activities).toHaveLength(1);
  });
});
