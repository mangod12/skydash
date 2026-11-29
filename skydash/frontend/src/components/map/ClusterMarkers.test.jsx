// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';

const h = vi.hoisted(() => ({
  clusters: [], select: vi.fn(), detail: vi.fn(), flyTo: vi.fn(), events: {}, selected: null,
  entities: [],
}));
vi.mock('react-leaflet', () => ({
  CircleMarker: ({ children, eventHandlers, center, radius }) => (
    <div data-testid="marker" data-center={center.join(',')} data-radius={radius}
      onClick={() => eventHandlers?.click?.()}
      onContextMenu={(ev) => eventHandlers?.contextmenu?.({ originalEvent: ev })}>{children}</div>
  ),
  Circle: ({ className }) => <i data-testid="ring" data-class={className || 'halo'} />,
  Tooltip: ({ children }) => <div>{children}</div>,
  Popup: ({ children }) => <div>{children}</div>,
  useMap: () => ({ flyTo: h.flyTo, getZoom: () => 16 }),
  useMapEvents: (ev) => { h.events = ev; },
}));
vi.mock('../../stores/intelStore', () => ({
  useIntelStore: (sel) => sel({ entities: h.entities, selectedEntityId: h.selected, selectEntity: h.select }),
}));
vi.mock('../../hooks/useEntityNavigation', () => ({ useEntityNavigation: () => ({ showEntityDetail: h.detail }) }));
vi.mock('../../utils/clustering', () => ({ clusterEntities: (e, z) => { h.lastZoom = z; return h.clusters; } }));

import ClusterMarkers from './ClusterMarkers';

const ent = (o = {}) => ({ id: 'e1', name: 'Alpha', type: 'vehicle', threatLevel: 'high', confidence: 80, source: 'SIGINT', _lat: 1, _lng: 2, coordinates: [1, 2], ...o });
const single = (e) => ({ count: 1, entities: [e], lat: 1, lng: 2, types: [e.type], maxThreat: e.threatLevel });

beforeEach(() => {
  Object.assign(h, { clusters: [], selected: null, entities: [ent()] });
  h.select.mockReset(); h.detail.mockReset(); h.flyTo.mockReset();
});
afterEach(cleanup);

describe('ClusterMarkers', () => {
  it('renders a single entity with a threat halo and tooltip details', () => {
    h.clusters = [single(ent())];
    render(<ClusterMarkers />);
    expect(screen.getByTestId('marker').getAttribute('data-radius')).toBe('9');
    expect(screen.getAllByTestId('ring')).toHaveLength(1);
    expect(screen.getByText(/VEHICLE \| HIGH \| 80%/)).toBeTruthy();
    expect(screen.getByText('SIGINT')).toBeTruthy();
  });

  it('low-threat entity has no halo; selected adds a selection ring', () => {
    h.clusters = [single(ent({ threatLevel: 'low' }))];
    h.selected = 'e1';
    render(<ClusterMarkers />);
    const rings = screen.getAllByTestId('ring');
    expect(rings).toHaveLength(1);
    expect(rings[0].getAttribute('data-class')).toBe('entity-pulse-ring');
  });

  it('click selects the entity and VIEW DETAIL opens it', () => {
    h.clusters = [single(ent())];
    render(<ClusterMarkers />);
    fireEvent.click(screen.getByTestId('marker'));
    expect(h.select).toHaveBeenCalledWith('e1');
    fireEvent.click(screen.getByText('VIEW DETAIL'));
    expect(h.detail).toHaveBeenCalledWith('e1');
  });

  it('context menu passes coordinates and the entity', () => {
    const cb = vi.fn();
    h.clusters = [single(ent())];
    render(<ClusterMarkers onEntityContextMenu={cb} />);
    fireEvent.contextMenu(screen.getByTestId('marker'), { clientX: 30, clientY: 40 });
    expect(cb).toHaveBeenCalledWith(30, 40, expect.objectContaining({ id: 'e1' }));
  });

  it('cluster badge summarises members and flies in on click', () => {
    const es = ['A', 'B', 'C', 'D', 'E', 'F'].map((n, i) => ent({ id: `x${i}`, name: n }));
    h.clusters = [{ count: 6, entities: es, lat: 5, lng: 6, types: ['vehicle', 'person'], maxThreat: 'medium' }];
    render(<ClusterMarkers />);
    expect(screen.getAllByText('6 ENTITIES').length).toBeGreaterThan(0);
    expect(screen.getByText('2 TYPES | THREAT: MEDIUM')).toBeTruthy();
    expect(screen.getByText('A, B, C, D +2 more')).toBeTruthy();
    fireEvent.click(screen.getByTestId('marker'));
    expect(h.flyTo).toHaveBeenCalledWith([5, 6], 18, { duration: 0.6 });
  });

  it('a single-type cluster names the type', () => {
    h.clusters = [{ count: 2, entities: [ent(), ent({ id: 'e2' })], lat: 1, lng: 1, types: ['building'], maxThreat: 'none' }];
    render(<ClusterMarkers />);
    expect(screen.getByText('FACILITY | THREAT: NONE')).toBeTruthy();
  });

  it('re-clusters with the map zoom', () => {
    render(<ClusterMarkers />);
    expect(h.lastZoom).toBe(14);
    h.events.zoomend({ target: { getZoom: () => 9 } });
  });
});
