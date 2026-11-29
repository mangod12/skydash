// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, cleanup, screen } from '@testing-library/react';

const { stub } = vi.hoisted(() => ({ stub: (name) => () => <div data-testid={name} /> }));
vi.mock('react-leaflet', () => ({
  Polyline: ({ positions }) => <div data-testid="polyline" data-n={positions.length} />,
  CircleMarker: ({ center }) => <div data-testid="head" data-center={center.join(',')} />,
  ScaleControl: stub('scale'),
}));
vi.mock('./DroneMarker', () => ({ default: stub('drone') }));
vi.mock('./GeofenceOverlay', () => ({ default: stub('geofences') }));
vi.mock('./ClusterMarkers', () => ({ default: stub('entities') }));
vi.mock('./FleetMarkers', () => ({ default: stub('fleet') }));
vi.mock('./AdsbLayer', () => ({ default: stub('adsb') }));
vi.mock('./HeatmapLayer', () => ({ default: ({ visible }) => <div data-testid="heatmap" data-visible={String(visible)} /> }));
vi.mock('./GeofenceDraw', () => ({ default: ({ active, mode }) => <div data-testid="draw" data-active={String(active)} data-mode={mode} /> }));
vi.mock('./MeasureTool', () => ({ default: ({ active }) => <div data-testid="measure" data-active={String(active)} /> }));
vi.mock('./BearingTool', () => ({ default: ({ active }) => <div data-testid="bearing" data-active={String(active)} /> }));
vi.mock('./MapAnnotations', () => ({ default: stub('annotations') }));
vi.mock('./PlaybackMarkers', () => ({ default: stub('playback') }));
vi.mock('./ThreatZones', () => ({ default: stub('threatZones') }));
vi.mock('./DroneFootprint', () => ({ default: stub('droneFootprint') }));
vi.mock('./DroneRangeRings', () => ({ default: stub('rangeRings') }));
vi.mock('./TacticalLabels', () => ({ default: stub('tacticalLabels') }));
vi.mock('./SectorGrid', () => ({ default: stub('sectors') }));
vi.mock('./ScenarioOverlay', () => ({ default: stub('scenario') }));
vi.mock('./SpatialSearch', () => ({
  SpatialSearchMapHandler: ({ active }) => <div data-testid="searchHandler" data-active={String(active)} />,
  SpatialSearchOverlay: ({ radius }) => <div data-testid="searchOverlay" data-radius={radius} />,
}));

import MapOverlays, { FlightPath } from './MapOverlays';

const OFF = { geofences: false, entities: false, fleet: false, heatmap: false, threatZones: false, droneFootprint: false, rangeRings: false, tacticalLabels: false, sectors: false };
const props = (layers = OFF, over = {}) => ({ layers, pathPoints: [], drawingGeofence: false, geofenceMode: 'circle', measuring: false, bearingMode: false, spatialSearch: false, searchRadius: 500, ...over });

afterEach(cleanup);

describe('FlightPath', () => {
  it('draws nothing for zero or one point', () => {
    const { container, rerender } = render(<FlightPath pathPoints={[]} />);
    expect(container.firstChild).toBeNull();
    rerender(<FlightPath pathPoints={[[1, 1]]} />);
    expect(container.firstChild).toBeNull();
  });

  it('draws the glow and dashed lines for two points but no head marker', () => {
    render(<FlightPath pathPoints={[[1, 1], [2, 2]]} />);
    expect(screen.getAllByTestId('polyline')).toHaveLength(2);
    expect(screen.queryByTestId('head')).toBeNull();
  });

  it('adds a head marker at the last point once there are three', () => {
    render(<FlightPath pathPoints={[[1, 1], [2, 2], [3, 4]]} />);
    expect(screen.getByTestId('head').dataset.center).toBe('3,4');
  });
});

describe('MapOverlays', () => {
  it('always renders the base layers even with every optional layer off', () => {
    render(<MapOverlays {...props()} />);
    ['scale', 'drone', 'scenario', 'adsb', 'annotations', 'playback', 'draw', 'measure', 'bearing', 'searchHandler', 'searchOverlay']
      .forEach((id) => expect(screen.getByTestId(id)).toBeTruthy());
  });

  it('hides each optional layer until its flag is on', () => {
    const gated = ['geofences', 'entities', 'fleet', 'threatZones', 'droneFootprint', 'rangeRings', 'tacticalLabels', 'sectors'];
    const { rerender } = render(<MapOverlays {...props()} />);
    gated.forEach((id) => expect(screen.queryByTestId(id)).toBeNull());
    gated.forEach((id) => {
      rerender(<MapOverlays {...props({ ...OFF, [id]: true })} />);
      expect(screen.getByTestId(id)).toBeTruthy();
      gated.filter((o) => o !== id).forEach((o) => expect(screen.queryByTestId(o)).toBeNull());
    });
  });

  it('heatmap is always mounted but only visible when its layer is on', () => {
    const { rerender } = render(<MapOverlays {...props()} />);
    expect(screen.getByTestId('heatmap').dataset.visible).toBe('false');
    rerender(<MapOverlays {...props({ ...OFF, heatmap: true })} />);
    expect(screen.getByTestId('heatmap').dataset.visible).toBe('true');
  });

  it('passes tool state through to the tools', () => {
    render(<MapOverlays {...props(OFF, { drawingGeofence: true, geofenceMode: 'polygon', measuring: true, bearingMode: true, spatialSearch: true, searchRadius: 750 })} />);
    expect(screen.getByTestId('draw').dataset).toMatchObject({ active: 'true', mode: 'polygon' });
    expect(screen.getByTestId('measure').dataset.active).toBe('true');
    expect(screen.getByTestId('bearing').dataset.active).toBe('true');
    expect(screen.getByTestId('searchHandler').dataset.active).toBe('true');
    expect(screen.getByTestId('searchOverlay').dataset.radius).toBe('750');
  });
});
