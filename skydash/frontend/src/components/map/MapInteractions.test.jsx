// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act, cleanup } from '@testing-library/react';

const h = vi.hoisted(() => ({
  map: { bearingMode: false, setBearingMode: vi.fn() },
  show: vi.fn(), hide: vi.fn(),
  mapMenuArgs: null,
}));

vi.mock('../../stores/mapStore', () => ({ useMapStore: (sel) => sel(h.map) }));
vi.mock('../../hooks/useEntityContextMenu', () => ({ default: () => 'entity-menu-fn' }));
vi.mock('../../hooks/useMapContextMenu', () => ({
  default: (args) => { h.mapMenuArgs = args; return 'map-menu-fn'; },
}));
vi.mock('../common/ContextMenu', () => ({
  useContextMenu: () => ({ menu: null, show: h.show, hide: h.hide }),
}));

import { useMapInteractions } from './MapInteractions';

beforeEach(() => {
  h.map = { bearingMode: false, setBearingMode: vi.fn() };
  h.mapMenuArgs = null;
});
afterEach(cleanup);

const setup = () => renderHook(() => useMapInteractions());

describe('useMapInteractions', () => {
  it('exposes menus and sensible defaults', () => {
    const { result } = setup();
    const r = result.current;
    expect(r.openMapMenu).toBe('map-menu-fn');
    expect(r.entityMenu).toBe('entity-menu-fn');
    expect(r.measuring).toBe(false);
    expect(r.measurePoints).toEqual([]);
    expect(r.spatialSearch).toBe(false);
    expect(r.searchCenter).toBeNull();
    expect(r.searchRadius).toBe(500);
    expect(r.highlightedEntityId).toBeNull();
    expect(h.mapMenuArgs.show).toBe(h.show);
  });

  it('bearing toggle flips the store flag and clears the pending point', () => {
    const { result } = setup();
    act(() => result.current.setBearingPending([1, 2]));
    expect(result.current.bearingPending).toEqual([1, 2]);
    act(() => result.current.handleBearingToggle());
    expect(h.map.setBearingMode).toHaveBeenCalledWith(true);
    expect(result.current.bearingPending).toBeNull();
  });

  it('measure toggle collects points and clears them when turned off', () => {
    const { result } = setup();
    act(() => result.current.handleMeasureToggle());
    expect(result.current.measuring).toBe(true);
    act(() => result.current.handleAddMeasurePoint([1, 1]));
    act(() => result.current.handleAddMeasurePoint([2, 2]));
    expect(result.current.measurePoints).toEqual([[1, 1], [2, 2]]);
    act(() => result.current.handleMeasureToggle());
    expect(result.current.measuring).toBe(false);
    expect(result.current.measurePoints).toEqual([]);
  });

  it('"measure from here" starts measuring with that single point', () => {
    const { result } = setup();
    act(() => h.mapMenuArgs.onMeasureFrom([5, 6]));
    expect(result.current.measuring).toBe(true);
    expect(result.current.measurePoints).toEqual([[5, 6]]);
  });

  it('"search radius here" turns spatial search on at that point', () => {
    const { result } = setup();
    act(() => h.mapMenuArgs.onSearchRadius({ lat: 1, lng: 2 }));
    expect(result.current.spatialSearch).toBe(true);
    expect(result.current.searchCenter).toEqual({ lat: 1, lng: 2 });
  });

  it('turning spatial search off clears center and highlight but keeps the radius', () => {
    const { result } = setup();
    act(() => result.current.handleSpatialSearchToggle());
    act(() => { result.current.setSearchCenter({ lat: 1, lng: 2 }); result.current.setHighlightedEntityId('e1'); result.current.setSearchRadius(900); });
    act(() => result.current.handleSpatialSearchToggle());
    expect(result.current.spatialSearch).toBe(false);
    expect(result.current.searchCenter).toBeNull();
    expect(result.current.highlightedEntityId).toBeNull();
    expect(result.current.searchRadius).toBe(900);
  });

  it('close handler resets spatial search state', () => {
    const { result } = setup();
    act(() => h.mapMenuArgs.onSearchRadius({ lat: 1, lng: 2 }));
    act(() => result.current.setHighlightedEntityId('e1'));
    act(() => result.current.handleSpatialSearchClose());
    expect(result.current.spatialSearch).toBe(false);
    expect(result.current.searchCenter).toBeNull();
    expect(result.current.highlightedEntityId).toBeNull();
  });
});
