// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook } from '@testing-library/react';

vi.mock('@deck.gl/layers', () => {
  const mk = (kind) => class { constructor(props) { this.kind = kind; this.props = props; } };
  return { ScatterplotLayer: mk('scatter'), ArcLayer: mk('arc'), PathLayer: mk('path') };
});
vi.mock('@deck.gl/aggregation-layers', () => ({ HexagonLayer: class { constructor(props) { this.kind = 'hex'; this.props = props; } } }));

import { useDeckLayers } from './deckLayers';
import { useIntelStore } from '../../stores/intelStore';
import { useTelemetryStore } from '../../stores/telemetryStore';
import { useMapStore } from '../../stores/mapStore';

const ON = { deckScatter: true, deckArcs: true, deckTrails: true, deckHex: true };
const ents = [
  { id: 'a', coordinates: [12.9, 77.6], threatLevel: 'critical' },
  { id: 'b', coordinates: [13.0, 77.7], threatLevel: 'low' },
  { id: 'nocoord', threatLevel: 'high' },
];
const rels = [
  { from: 'a', to: 'b', type: 'owns', confidence: 100 },
  { from: 'a', to: 'nocoord', type: 'owns', confidence: 50 },
  { from: 'a', to: 'ghost', type: 'owns', confidence: 50 },
];

const setup = (layers = ON, over = {}) => {
  useMapStore.setState({ layers: { ...useMapStore.getState().layers, ...layers }, flightPath: [{ lat: 1, lng: 2 }, { lat: 3, lng: 4 }] });
  useIntelStore.setState({ entities: ents, relationships: rels, events: [{ entityId: 'a' }, { entityId: 'a' }, {}] });
  useTelemetryStore.setState({ fleet: [], activeDroneId: 'D1', ...over });
};
const by = (layers, kind) => layers.find((l) => l.kind === kind);

beforeEach(() => setup());

describe('useDeckLayers', () => {
  it('returns nothing when every deck layer is off', () => {
    setup({ deckScatter: false, deckArcs: false, deckTrails: false, deckHex: false });
    const { result } = renderHook(() => useDeckLayers());
    expect(result.current).toEqual([]);
  });

  it('builds all four layers when enabled', () => {
    const { result } = renderHook(() => useDeckLayers());
    expect(result.current.map((l) => l.kind).sort()).toEqual(['arc', 'hex', 'path', 'scatter']);
  });

  it('scatter keeps only entities with coordinates and flips to [lng, lat]', () => {
    const { result } = renderHook(() => useDeckLayers());
    const p = by(result.current, 'scatter').props;
    expect(p.data.map((d) => d.id)).toEqual(['a', 'b']);
    expect(p.getPosition(p.data[0])).toEqual([77.6, 12.9]);
    expect(p.getRadius({ threatLevel: 'critical' })).toBe(160);
    expect(p.getRadius({ threatLevel: 'weird' })).toBe(60);
    expect(p.getFillColor({ threatLevel: 'weird' })).toEqual(p.getFillColor({ threatLevel: 'none' }));
    expect(p.getLineColor({ threatLevel: 'high' })[3]).toBe(255);
  });

  it('arcs only join entities that both have coordinates, with width from confidence', () => {
    const { result } = renderHook(() => useDeckLayers());
    const p = by(result.current, 'arc').props;
    expect(p.data).toHaveLength(1);
    expect(p.getSourcePosition(p.data[0])).toEqual([77.6, 12.9]);
    expect(p.getTargetPosition(p.data[0])).toEqual([77.7, 13.0]);
    expect(p.getWidth({ confidence: 100 })).toBe(5);
    expect(p.getWidth({ confidence: 0 })).toBe(1);
    expect(p.getSourceColor({ type: 'unknown' })).toEqual(p.getSourceColor({ type: 'associated_with' }));
  });

  it('trail needs two flight points and adds secondary drones but not the active one', () => {
    setup(ON, { fleet: [{ drone_id: 'D1', gps: { latitude: 1, longitude: 1 } }, { drone_id: 'D2', gps: { latitude: 5, longitude: 6 } }, { drone_id: 'D3' }] });
    const { result } = renderHook(() => useDeckLayers());
    const p = by(result.current, 'path').props;
    expect(p.data.map((d) => d.id)).toEqual(['primary', 'D2']);
    expect(p.data[0].path).toEqual([[2, 1], [4, 3]]);
    expect(p.data[1].path[1]).toEqual([6, 5]);

    useMapStore.setState({ flightPath: [{ lat: 1, lng: 2 }] });
    const again = renderHook(() => useDeckLayers());
    expect(by(again.result.current, 'path')).toBeUndefined();
  });

  it('hex layer is deterministic and weights points by threat plus capped events', () => {
    const one = by(renderHook(() => useDeckLayers()).result.current, 'hex').props.data;
    const two = by(renderHook(() => useDeckLayers()).result.current, 'hex').props.data;
    expect(two).toEqual(one);
    expect(one[0]).toEqual({ position: [77.6, 12.9], weight: 5 + 2 });
    // entity a: 1 core + (5*2+2) scatter, entity b: 1 core + (2*2+0) scatter
    expect(one).toHaveLength(1 + 12 + 1 + 4);
    expect(one.every((d) => Number.isFinite(d.position[0]) && Number.isFinite(d.position[1]))).toBe(true);
  });

  it('turns each layer on and off independently', () => {
    setup({ deckScatter: true, deckArcs: false, deckTrails: false, deckHex: false });
    const { result } = renderHook(() => useDeckLayers());
    expect(result.current.map((l) => l.kind)).toEqual(['scatter']);
  });
});
