// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import React from 'react';

const h = vi.hoisted(() => ({ fly: vi.fn(), select: vi.fn(), det: {}, calls: 0 }));
vi.mock('framer-motion', () => ({
  AnimatePresence: ({ children }) => <>{children}</>,
  motion: { div: React.forwardRef(({ initial: _i, animate: _a, exit: _e, transition: _t, ...p }, r) => <div ref={r} {...p} />) },
}));
vi.mock('../../hooks/useEntityNavigation', () => ({ useEntityNavigation: () => ({ flyToCoordinates: h.fly }) }));
vi.mock('../../utils/patternDetector', () => ({
  detectSpatialClusters: () => { h.calls++; return h.det.clusters; },
  detectTemporalBursts: () => h.det.bursts,
  detectCorridors: () => h.det.corridors,
  detectHubs: () => h.det.hubs,
  detectIsolated: () => h.det.isolated,
  detectThreatEscalation: () => h.det.threats,
}));

import PatternPanel from './PatternPanel';
import { useIntelStore } from '../../stores/intelStore';

const A = { id: 'a', name: 'Alpha', coordinates: [1, 2], type: 'vehicle', confidence: 70, threatLevel: 'high' };
const B = { id: 'b', name: 'Bravo', type: 'person', confidence: 55 };

beforeEach(() => {
  h.fly.mockReset(); h.select.mockReset(); h.calls = 0;
  h.det = {
    clusters: [{ entities: [A, B], radius: 120, centroid: [1, 2] }],
    hubs: [{ entity: A, degree: 4, connections: ['Bravo', 'Charlie'] }],
    bursts: [], corridors: [{ name: 'Route 9', path: ['a', 'b', 'c'] }],
    isolated: [B], threats: [{ entity: A, risk: 'high', recentEvents: [1, 2] }],
  };
  useIntelStore.setState({ entities: [A, B], relationships: [], events: [], selectEntity: h.select });
});
afterEach(cleanup);

describe('PatternPanel', () => {
  it('shows a count per section and expanded state defaults', () => {
    render(<PatternPanel />);
    const clusters = screen.getByRole('button', { name: /SPATIAL CLUSTERS/ });
    expect(clusters.getAttribute('aria-expanded')).toBe('true');
    expect(clusters.textContent).toContain('1 found');
    expect(screen.getByRole('button', { name: /TEMPORAL BURSTS/ }).getAttribute('aria-expanded')).toBe('false');
    expect(screen.getByRole('button', { name: /TEMPORAL BURSTS/ }).textContent).toContain('0 found');
  });

  it('renders cluster and hub details', () => {
    render(<PatternPanel />);
    expect(screen.getByText('Cluster A: 2 entities')).toBeTruthy();
    expect(screen.getByText('Radius: 120m')).toBeTruthy();
    expect(screen.getByText('Alpha (4 connections)')).toBeTruthy();
    expect(screen.getByText('Alpha \u2014 HIGH')).toBeTruthy();
  });

  it('sections toggle open and closed', () => {
    render(<PatternPanel />);
    const iso = screen.getByRole('button', { name: /ISOLATED ENTITIES/ });
    expect(screen.queryByText(/no relationships detected/)).toBeNull();
    fireEvent.click(iso);
    expect(iso.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByText(/person \u2014 no relationships detected/)).toBeTruthy();
    fireEvent.click(iso);
    expect(screen.queryByText(/no relationships detected/)).toBeNull();
  });

  it('view on map flies to coordinates; investigate selects the first entity', () => {
    render(<PatternPanel />);
    fireEvent.click(screen.getAllByText('VIEW ON MAP')[0]);
    expect(h.fly).toHaveBeenCalledWith([1, 2]);
    fireEvent.click(screen.getAllByText('INVESTIGATE')[0]);
    expect(h.select).toHaveBeenCalledWith('a');
  });

  it('entities without coordinates do not fly', () => {
    h.det = { ...h.det, clusters: [], hubs: [], threats: [], isolated: [B] };
    render(<PatternPanel />);
    fireEvent.click(screen.getByRole('button', { name: /ISOLATED ENTITIES/ }));
    fireEvent.click(screen.getByText('VIEW ON MAP'));
    expect(h.fly).not.toHaveBeenCalled();
  });

  it('corridor investigate uses the first waypoint', () => {
    render(<PatternPanel />);
    fireEvent.click(screen.getByRole('button', { name: /CORRIDORS/ }));
    expect(screen.getByText('3 waypoints')).toBeTruthy();
    const cards = screen.getByText('Corridor 1').closest('div');
    fireEvent.click(cards.querySelector('button'));
    expect(h.select).toHaveBeenCalledWith('a');
  });

  it('refresh re-runs detection', () => {
    render(<PatternPanel />);
    const before = h.calls;
    fireEvent.click(screen.getByRole('button', { name: 'Refresh patterns' }));
    expect(h.calls).toBeGreaterThan(before);
  });
});
