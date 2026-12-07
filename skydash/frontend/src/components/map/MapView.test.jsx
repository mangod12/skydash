// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup, act } from '@testing-library/react';

const h = vi.hoisted(() => ({
  map: { flyTo: vi.fn() },
  tile: null,
  interactions: {
    openMapMenu: vi.fn(), entityMenu: null, measuring: false, measurePoints: [], handleAddMeasurePoint: vi.fn(),
    bearingMode: false, bearingPending: null, setBearingPending: vi.fn(), spatialSearch: false, setSearchCenter: vi.fn(),
    searchCenter: null, searchRadius: 500, highlightedEntityId: null, handleMeasureToggle: vi.fn(),
    handleSpatialSearchToggle: vi.fn(), handleBearingToggle: vi.fn(), setSearchRadius: vi.fn(),
    handleSpatialSearchClose: vi.fn(), setHighlightedEntityId: vi.fn(), menu: null, hide: vi.fn(),
  },
  overlays: null,
  stub: (name) => ({ default: () => <div data-testid={name} /> }),
}));

vi.mock('leaflet/dist/leaflet.css', () => ({}));
vi.mock('react-leaflet', () => ({
  MapContainer: ({ children, center, zoom }) => <div data-testid="container" data-center={center.join(',')} data-zoom={zoom}>{children}</div>,
  TileLayer: (p) => { h.tile = p; return <div data-testid="tile" data-url={p.url} />; },
  useMap: () => h.map,
  useMapEvents: () => null,
}));
vi.mock('./MapHUD', () => ({ default: ({ compact }) => <div data-testid="hud" data-compact={String(!!compact)} /> }));
vi.mock('./MapControls', () => h.stub('controls'));
vi.mock('./CompassRose', () => h.stub('compass'));
vi.mock('./CoordinateDisplay', () => ({ default: ({ lat, lng }) => <div data-testid="coords">{`${lat}|${lng}`}</div> }));
vi.mock('./MeasureTool', () => ({ MeasureOverlay: () => <div data-testid="measure" /> }));
vi.mock('./GeofenceManager', () => h.stub('geofence'));
vi.mock('./TimelineSlider', () => h.stub('timeline'));
vi.mock('./PlaybackController', () => h.stub('playback'));
vi.mock('./SpatialSearch', () => h.stub('spatial'));
vi.mock('./BearingPanel', () => h.stub('bearing'));
vi.mock('../common/ContextMenu', () => ({ default: ({ x, y }) => <div data-testid="ctx">{`${x},${y}`}</div> }));
vi.mock('./MapOverlays', () => ({ default: (p) => { h.overlays = p; return <div data-testid="overlays" />; } }));
vi.mock('./DeckGlOverlay', () => h.stub('deck'));
vi.mock('./ProximityWarning', () => h.stub('proximity'));
vi.mock('./deckLayers', () => ({ useDeckLayers: () => [] }));
vi.mock('./MapInteractions', () => ({ useMapInteractions: () => h.interactions }));

import MapView, { TILE_LAYERS } from './MapView';
import { useMapStore } from '../../stores/mapStore';
import { useScenarioStore } from '../../stores/scenarioStore';

const baseLayers = { grid: false, satellite: false, flightPath: true };

beforeEach(() => {
  h.map.flyTo.mockClear();
  h.interactions.menu = null;
  useScenarioStore.getState().resetLab();
  useMapStore.setState({
    center: [10, 20], zoom: 5, layers: { ...baseLayers },
    flightPath: [{ lat: 1, lng: 2 }, { lat: 3, lng: 4 }],
    dronePosition: null, flyToTarget: null,
  });
});
afterEach(cleanup);

describe('MapView', () => {
  it('starts at the store center and zoom', () => {
    render(<MapView />);
    const c = screen.getByTestId('container');
    expect(c.getAttribute('data-center')).toBe('10,20');
    expect(c.getAttribute('data-zoom')).toBe('5');
  });

  it('uses the dark basemap by default and satellite when the layer is on', () => {
    const { unmount } = render(<MapView />);
    expect(h.tile.url).toBe(TILE_LAYERS.dark.url);
    unmount();
    useMapStore.setState({ layers: { ...baseLayers, satellite: true } });
    render(<MapView />);
    expect(h.tile.url).toBe(TILE_LAYERS.satellite.url);
  });

  it('passes flight path points to overlays only when the layer is on', () => {
    const { unmount } = render(<MapView />);
    expect(h.overlays.pathPoints).toEqual([[1, 2], [3, 4]]);
    unmount();
    useMapStore.setState({ layers: { ...baseLayers, flightPath: false } });
    render(<MapView />);
    expect(h.overlays.pathPoints).toEqual([]);
  });

  it('shows the grid overlay only when enabled', () => {
    const { container, unmount } = render(<MapView />);
    expect(container.querySelector('.z-\\[5\\]')).toBeNull();
    unmount();
    useMapStore.setState({ layers: { ...baseLayers, grid: true } });
    const r = render(<MapView />);
    expect(r.container.querySelector('.z-\\[5\\]')).not.toBeNull();
  });

  it('hides timeline, playback and scenario badge in the telemetry variant', () => {
    useScenarioStore.setState({ status: 'running' });
    const { unmount } = render(<MapView />);
    expect(screen.getByTestId('timeline')).toBeTruthy();
    expect(screen.getByTestId('playback')).toBeTruthy();
    expect(screen.getByText('SCENARIO SIMULATION')).toBeTruthy();
    expect(screen.getByTestId('hud').getAttribute('data-compact')).toBe('false');
    unmount();
    render(<MapView variant="telemetry" />);
    expect(screen.queryByTestId('timeline')).toBeNull();
    expect(screen.queryByTestId('playback')).toBeNull();
    expect(screen.queryByText('SCENARIO SIMULATION')).toBeNull();
    expect(screen.getByTestId('hud').getAttribute('data-compact')).toBe('true');
  });

  it('shows no scenario badge while the scenario is idle', () => {
    render(<MapView />);
    expect(screen.queryByText('SCENARIO SIMULATION')).toBeNull();
  });

  it('shows the scenario status and score line while running', () => {
    useScenarioStore.setState({ status: 'paused' });
    render(<MapView />);
    expect(screen.getByText('PAUSED')).toBeTruthy();
    expect(screen.getByText(/COV \|/)).toBeTruthy();
  });

  it('flies to the target set in the store', () => {
    render(<MapView />);
    act(() => useMapStore.setState({ flyToTarget: { center: [5, 6], zoom: 9 } }));
    expect(h.map.flyTo).toHaveBeenCalledWith([5, 6], 9, { duration: 1.2 });
  });

  it('flies to the drone once, on the first position only', () => {
    render(<MapView />);
    expect(h.map.flyTo).not.toHaveBeenCalled();
    act(() => useMapStore.setState({ dronePosition: { lat: 1, lng: 2, heading: 0 } }));
    expect(h.map.flyTo).toHaveBeenCalledTimes(1);
    expect(h.map.flyTo.mock.calls[0][1]).toBe(14);
    act(() => useMapStore.setState({ dronePosition: { lat: 3, lng: 4, heading: 0 } }));
    expect(h.map.flyTo).toHaveBeenCalledTimes(1);
  });

  it('passes the drone position to the coordinate display', () => {
    useMapStore.setState({ dronePosition: { lat: 7, lng: 8, heading: 0 } });
    render(<MapView />);
    expect(screen.getByTestId('coords').textContent).toBe('7|8');
  });

  it('reports the basemap offline only after three tile errors in a row', () => {
    render(<MapView />);
    const err = h.tile.eventHandlers.tileerror;
    act(() => { err(); err(); });
    expect(screen.queryByRole('status')).toBeNull();
    act(() => err());
    expect(screen.getByRole('status').textContent).toContain('BASEMAP OFFLINE');
  });

  it('clears the offline notice when a tile loads again', () => {
    render(<MapView />);
    const { tileerror, tileload } = h.tile.eventHandlers;
    act(() => { tileerror(); tileerror(); tileerror(); });
    expect(screen.getByRole('status')).toBeTruthy();
    act(() => tileload());
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('a successful tile resets the error streak', () => {
    render(<MapView />);
    const { tileerror, tileload } = h.tile.eventHandlers;
    act(() => { tileerror(); tileerror(); tileload(); tileerror(); tileerror(); });
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('renders the context menu only when one is open', () => {
    const { unmount } = render(<MapView />);
    expect(screen.queryByTestId('ctx')).toBeNull();
    unmount();
    h.interactions.menu = { x: 12, y: 34, items: [] };
    render(<MapView />);
    expect(screen.getByTestId('ctx').textContent).toBe('12,34');
  });
});
