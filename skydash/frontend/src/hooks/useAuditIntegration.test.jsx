// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { renderHook, cleanup, act } from '@testing-library/react';
import useAuditIntegration from './useAuditIntegration';
import { useIntelStore } from '../stores/intelStore';
import { useMapStore } from '../stores/mapStore';
import { useMissionStore } from '../stores/missionStore';
import { useAuditStore } from '../stores/auditStore';

const entries = () => useAuditStore.getState().entries;

beforeEach(() => {
  useAuditStore.getState().clear();
  useIntelStore.setState({ entities: [{ id: 'e0', name: 'Old' }] });
  useMapStore.setState({ annotations: [] });
  useMissionStore.setState({ missions: [{ id: 'm1', name: 'Op One', entityIds: ['e0'] }] });
});
afterEach(cleanup);

describe('useAuditIntegration', () => {
  it('logs nothing on mount', () => {
    renderHook(() => useAuditIntegration());
    expect(entries()).toEqual([]);
  });

  it('logs the very first entity created after mount', () => {
    renderHook(() => useAuditIntegration());
    act(() => useIntelStore.setState({ entities: [...useIntelStore.getState().entities, { id: 'e1', name: 'New' }] }));
    expect(entries()).toHaveLength(1);
    expect(entries()[0]).toMatchObject({ action: 'create', category: 'entity', entityId: 'e1', detail: 'Created "New"' });
  });

  it('logs annotation placement and removal', () => {
    renderHook(() => useAuditIntegration());
    act(() => useMapStore.setState({ annotations: [{ id: 'ann-1', type: 'pin', label: '3' }] }));
    expect(entries()[0]).toMatchObject({ action: 'annotate', category: 'map', detail: 'Placed pin #3' });
    act(() => useMapStore.setState({ annotations: [] }));
    expect(entries()[0]).toMatchObject({ action: 'delete', category: 'map', detail: 'Removed 1 annotation(s)' });
  });

  it('does not crash on an annotation without a string id or label', () => {
    renderHook(() => useAuditIntegration());
    expect(() => act(() => useMapStore.setState({ annotations: [{ type: 'circle' }] }))).not.toThrow();
    expect(entries()[0].action).toBe('annotate');
  });

  it('logs mission creation and deletion', () => {
    renderHook(() => useAuditIntegration());
    act(() => useMissionStore.setState({ missions: [...useMissionStore.getState().missions, { id: 'm2', name: 'Op Two', entityIds: [] }] }));
    expect(entries()[0]).toMatchObject({ action: 'create', category: 'mission', missionId: 'm2' });
    act(() => useMissionStore.setState({ missions: useMissionStore.getState().missions.filter((m) => m.id !== 'm1') }));
    expect(entries()[0]).toMatchObject({ action: 'delete', category: 'mission', missionId: 'm1' });
  });

  it('logs entity link and unlink inside a mission, including the first one', () => {
    renderHook(() => useAuditIntegration());
    act(() => useMissionStore.setState({ missions: [{ id: 'm1', name: 'Op One', entityIds: ['e0', 'e9'] }] }));
    expect(entries()[0]).toMatchObject({ action: 'link', missionId: 'm1', entityId: 'e9' });
    act(() => useMissionStore.setState({ missions: [{ id: 'm1', name: 'Op One', entityIds: ['e9'] }] }));
    expect(entries()[0]).toMatchObject({ action: 'unlink', missionId: 'm1', entityId: 'e0' });
  });

  it('stops logging after unmount', () => {
    const { unmount } = renderHook(() => useAuditIntegration());
    unmount();
    act(() => useIntelStore.setState({ entities: [{ id: 'z', name: 'Z' }] }));
    expect(entries()).toEqual([]);
  });
});
