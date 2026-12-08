// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, cleanup, fireEvent, act } from '@testing-library/react';

const h = vi.hoisted(() => ({ cmp: null }));

vi.mock('framer-motion', () => {
  const strip = ({ children, className }) => <div className={className}>{children}</div>;
  return { motion: { div: strip } };
});
vi.mock('./MapView', () => ({
  default: () => <div className="leaflet-container" data-testid="live-map" />,
}));
vi.mock('./ComparisonMap', async () => {
  const { forwardRef } = await import('react');
  return {
    default: forwardRef(function ComparisonMap(props, ref) {
      h.cmp = props;
      return <div data-testid="cmp" ref={ref} />;
    }),
  };
});

import SplitMapView from './SplitMapView';

function fakeMap(lat, lng, zoom) {
  const handlers = {};
  return {
    state: { lat, lng, zoom },
    on: (evt, fn) => { handlers[evt] = fn; },
    fire: (evt) => handlers[evt]?.(),
    getCenter() { return { lat: this.state.lat, lng: this.state.lng }; },
    getZoom() { return this.state.zoom; },
  };
}

beforeEach(() => { vi.useFakeTimers(); h.cmp = null; });
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe('SplitMapView', () => {
  it('renders live and comparison panes with sync on by default', () => {
    const { getByTestId, getByText } = render(<SplitMapView onClose={() => {}} />);
    expect(getByTestId('live-map')).toBeTruthy();
    expect(getByTestId('cmp')).toBeTruthy();
    expect(getByText('LIVE VIEW')).toBeTruthy();
    expect(getByText('COMPARISON')).toBeTruthy();
    expect(h.cmp.syncEnabled).toBe(true);
    expect(h.cmp.syncCenter).toBeNull();
  });

  it('close button calls onClose', () => {
    const onClose = vi.fn();
    const { getByTitle } = render(<SplitMapView onClose={onClose} />);
    fireEvent.click(getByTitle('Close split view'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('picks up the left map by polling and follows its moveend events', () => {
    const { getByTestId } = render(<SplitMapView onClose={() => {}} />);
    const map = fakeMap(10, 20, 5);
    // the polling selector looks for .split-left-map .leaflet-container
    getByTestId('live-map')._leaflet_map = map;
    act(() => { vi.advanceTimersByTime(250); });
    expect(h.cmp.syncCenter).toEqual({ lat: 10, lng: 20 });
    expect(h.cmp.syncZoom).toBe(5);
    map.state = { lat: 11, lng: 21, zoom: 7 };
    act(() => map.fire('moveend'));
    expect(h.cmp.syncCenter).toEqual({ lat: 11, lng: 21 });
    expect(h.cmp.syncZoom).toBe(7);
  });

  it('registers the moveend listener only once', () => {
    const { getByTestId } = render(<SplitMapView onClose={() => {}} />);
    const map = fakeMap(1, 2, 3);
    const on = vi.spyOn(map, 'on');
    getByTestId('live-map')._leaflet_map = map;
    act(() => { vi.advanceTimersByTime(1000); });
    expect(on).toHaveBeenCalledTimes(1);
  });

  it('toggling sync off disables it, and back on re-reads the left map', () => {
    const { getByTestId, getByTitle } = render(<SplitMapView onClose={() => {}} />);
    const map = fakeMap(1, 2, 3);
    getByTestId('live-map')._leaflet_map = map;
    act(() => { vi.advanceTimersByTime(250); });
    fireEvent.click(getByTitle('Disable sync'));
    expect(h.cmp.syncEnabled).toBe(false);
    map.state = { lat: 8, lng: 9, zoom: 4 };
    fireEvent.click(getByTitle('Enable sync'));
    expect(h.cmp.syncEnabled).toBe(true);
    expect(h.cmp.syncCenter).toEqual({ lat: 8, lng: 9 });
    expect(h.cmp.syncZoom).toBe(4);
  });

  it('stops polling on unmount', () => {
    const { unmount } = render(<SplitMapView onClose={() => {}} />);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});
