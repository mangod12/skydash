// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';

const h = vi.hoisted(() => ({
  toast: vi.fn(), toggleLayer: vi.fn(), startDraw: vi.fn(), stopDraw: vi.fn(),
  setAnno: vi.fn(), setGfOpen: vi.fn(), loadDemo: vi.fn(),
  map: { layers: { entities: true }, dronePosition: null, drawingGeofence: false, annotationMode: null, geofenceManagerOpen: false },
  pb: { active: false },
}));
vi.mock('../common/Toast', () => ({ toast: h.toast }));
vi.mock('framer-motion', async () => {
  const React = await import('react');
  return {
    AnimatePresence: ({ children }) => <>{children}</>,
    motion: { div: React.forwardRef((props, r) => { const { initial: _i, animate: _a, exit: _e, transition: _t, ...p } = props; return <div ref={r} {...p} />; }) },
  };
});
vi.mock('../../stores/mapStore', () => ({
  useMapStore: () => ({
    ...h.map, toggleLayer: h.toggleLayer, startDrawGeofence: h.startDraw, stopDrawGeofence: h.stopDraw,
    setAnnotationMode: h.setAnno, setGeofenceManagerOpen: h.setGfOpen,
  }),
}));
vi.mock('../../stores/playbackStore', () => ({
  usePlaybackStore: (sel) => sel({ active: h.pb.active, loadDemo: h.loadDemo }),
}));

import MapControls from './MapControls';

const btn = (n) => screen.getByRole('button', { name: n });
const mapRef = () => ({ current: { zoomIn: vi.fn(), zoomOut: vi.fn(), flyTo: vi.fn(), getContainer: () => ({ closest: () => null }) } });

beforeEach(() => {
  Object.values(h).forEach((f) => typeof f?.mockReset === 'function' && f.mockReset());
  h.map = { layers: { entities: true }, dronePosition: null, drawingGeofence: false, annotationMode: null, geofenceManagerOpen: false };
  h.pb = { active: false };
});
afterEach(cleanup);

describe('MapControls', () => {
  it('zooms through the map ref', () => {
    const ref = mapRef();
    render(<MapControls mapRef={ref} />);
    fireEvent.click(btn('Zoom In'));
    fireEvent.click(btn('Zoom Out'));
    expect(ref.current.zoomIn).toHaveBeenCalled();
    expect(ref.current.zoomOut).toHaveBeenCalled();
  });

  it('flies to the drone, or warns when there is no live position', () => {
    const ref = mapRef();
    render(<MapControls mapRef={ref} />);
    fireEvent.click(btn('Fly to Drone'));
    expect(h.toast).toHaveBeenCalledWith('No live drone position available', 'warning');
    cleanup();
    h.map.dronePosition = { lat: 1, lng: 2 };
    render(<MapControls mapRef={ref} />);
    fireEvent.click(btn('Fly to Drone'));
    expect(ref.current.flyTo).toHaveBeenCalledWith([1, 2], 17, { duration: 1 });
  });

  it('layer panel opens as a dialog with switches that reflect and toggle state', () => {
    render(<MapControls mapRef={mapRef()} />);
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.click(btn('Layers'));
    expect(screen.getByRole('dialog', { name: 'Map layers' })).toBeTruthy();
    expect(screen.getByRole('switch', { name: 'Entity Markers' }).getAttribute('aria-checked')).toBe('true');
    expect(screen.getByRole('switch', { name: 'Hex Density' }).getAttribute('aria-checked')).toBe('false');
    fireEvent.click(screen.getByRole('switch', { name: 'Threat Zones' }));
    expect(h.toggleLayer).toHaveBeenCalledWith('threatZones');
  });

  it('layer panel closes on Escape and on outside click', () => {
    render(<MapControls mapRef={mapRef()} />);
    fireEvent.click(btn('Layers'));
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.click(btn('Layers'));
    fireEvent.mouseDown(document.body);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('forwards tool toggles and reflects their active state', () => {
    const m = vi.fn(), b = vi.fn(), s = vi.fn();
    render(<MapControls mapRef={mapRef()} onMeasureToggle={m} onBearingToggle={b} onSpatialSearchToggle={s} measuring />);
    fireEvent.click(btn('Measure')); fireEvent.click(btn('Bearing Tool')); fireEvent.click(btn('Spatial Search'));
    expect([m, b, s].every((f) => f.mock.calls.length === 1)).toBe(true);
    expect(btn('Measure').getAttribute('aria-pressed')).toBe('true');
  });

  it('demo playback loads once, then reports already loaded', () => {
    render(<MapControls mapRef={mapRef()} />);
    fireEvent.click(btn('Load Demo Playback'));
    expect(h.loadDemo).toHaveBeenCalled();
    expect(h.toast).toHaveBeenCalledWith('Demo playback loaded', 'success');
    cleanup();
    h.pb.active = true; h.loadDemo.mockReset(); h.toast.mockReset();
    render(<MapControls mapRef={mapRef()} />);
    fireEvent.click(btn('Load Demo Playback'));
    expect(h.loadDemo).not.toHaveBeenCalled();
    expect(h.toast).toHaveBeenCalledWith('Demo playback is already loaded', 'info');
  });

  it('annotation and geofence buttons call the store', () => {
    render(<MapControls mapRef={mapRef()} />);
    fireEvent.click(btn('Text Label')); fireEvent.click(btn('Marker Pin')); fireEvent.click(btn('Arrow'));
    expect(h.setAnno.mock.calls.map((c) => c[0])).toEqual(['text', 'pin', 'arrow']);
    fireEvent.click(btn('Geofence Circle')); fireEvent.click(btn('Geofence Polygon'));
    expect(h.startDraw.mock.calls.map((c) => c[0])).toEqual(['circle', 'polygon']);
    fireEvent.click(btn('Geofence Manager'));
    expect(h.setGfOpen).toHaveBeenCalledWith(true);
  });

  it('geofence buttons stop drawing when already drawing', () => {
    h.map.drawingGeofence = true;
    render(<MapControls mapRef={mapRef()} />);
    fireEvent.click(btn('Geofence Circle'));
    expect(h.stopDraw).toHaveBeenCalled();
    expect(h.startDraw).not.toHaveBeenCalled();
  });

  it('screenshot and fullscreen warn when unavailable', () => {
    render(<MapControls mapRef={mapRef()} />);
    fireEvent.click(btn('Fullscreen'));
    expect(h.toast).toHaveBeenCalledWith('Fullscreen is not available for this map', 'warning');
    const el = { querySelector: () => null };
    const ref = { current: { getContainer: () => ({ closest: () => el }) } };
    cleanup();
    render(<MapControls mapRef={ref} />);
    fireEvent.click(btn('Screenshot'));
    expect(h.toast).toHaveBeenCalledWith('Screenshot requires canvas renderer', 'warning');
  });

  it('fullscreen requests it on the map container when supported', () => {
    const requestFullscreen = vi.fn();
    const ref = { current: { getContainer: () => ({ closest: () => ({ requestFullscreen }) }) } };
    render(<MapControls mapRef={ref} />);
    fireEvent.click(btn('Fullscreen'));
    expect(requestFullscreen).toHaveBeenCalled();
  });
});
