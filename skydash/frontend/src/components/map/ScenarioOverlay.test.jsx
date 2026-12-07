// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, cleanup } from '@testing-library/react';

const circles = [];
const lines = [];
const dots = [];
vi.mock('react-leaflet', () => ({
  Circle: (p) => { circles.push(p); return null; },
  Polyline: (p) => { lines.push(p); return null; },
  CircleMarker: (p) => { dots.push(p); return <div>{p.children}</div>; },
  Tooltip: ({ children }) => <span>{children}</span>,
}));

import ScenarioOverlay from './ScenarioOverlay';
import { useScenarioStore } from '../../stores/scenarioStore';

beforeEach(() => {
  circles.length = 0; lines.length = 0; dots.length = 0;
  useScenarioStore.getState().resetLab();
});
afterEach(cleanup);

const frame = (over = {}) => ({
  scenario: { center: [10, 20], radiusM: 500, accent: '#0ff' },
  fleet: [{
    drone_id: 'D1', gps: { latitude: 10.1, longitude: 20.1 }, sensorRadiusM: 80,
    color: '#f00', profileName: 'Scout', battery_percentage: 77, signal_strength: 91, payload: 'EO/IR',
  }],
  paths: [{ droneId: 'D1', points: [[10, 20], [10.1, 20.1]], color: '#f00' }],
  events: [
    { id: 'e1', coordinates: [10.2, 20.2], severity: 'critical', label: 'Link lost', type: 'link_loss', time: 7, injected: true },
    { id: 'e2', coordinates: [10.3, 20.3], severity: 'bogus', label: 'Odd', type: 'misc', time: 12 },
  ],
  ...over,
});

describe('ScenarioOverlay', () => {
  it('renders nothing while idle unless showIdle is set', () => {
    const { container } = render(<ScenarioOverlay frame={frame()} />);
    expect(container.innerHTML).toBe('');
    expect(circles).toHaveLength(0);
  });

  it('draws area, sensor circle, path, drone and events when running', () => {
    useScenarioStore.setState({ status: 'running' });
    render(<ScenarioOverlay frame={frame()} />);
    expect(circles.map((c) => c.radius)).toEqual([500, 80]);
    expect(lines).toHaveLength(1);
    expect(dots).toHaveLength(3);
  });

  it('draws when idle if showIdle is set', () => {
    render(<ScenarioOverlay frame={frame()} showIdle />);
    expect(circles).toHaveLength(2);
  });

  it('shows drone readout in the tooltip', () => {
    const { container } = render(<ScenarioOverlay frame={frame()} showIdle />);
    expect(container.textContent).toContain('D1');
    expect(container.textContent).toContain('77% BAT | 91% SIG');
    expect(container.textContent).toContain('EO/IR');
  });

  it('pads event time and flags injected events', () => {
    const { container } = render(<ScenarioOverlay frame={frame()} showIdle />);
    expect(container.textContent).toContain('T+007s | INJECTED');
    expect(container.textContent).toContain('T+012s');
    expect(container.textContent).not.toContain('T+012s | INJECTED');
  });

  it('falls back to info styling for an unknown severity', () => {
    render(<ScenarioOverlay frame={frame()} showIdle />);
    const odd = dots.find((d) => d.center[0] === 10.3);
    expect(odd.pathOptions.color).toBe('#22d3ee');
    const crit = dots.find((d) => d.center[0] === 10.2);
    expect(crit.pathOptions.color).toBe('#ef4444');
    expect(crit.pathOptions.weight).toBe(3);
  });

  it('uses thinner strokes and smaller markers in compact mode', () => {
    render(<ScenarioOverlay frame={frame()} showIdle compact />);
    expect(circles[0].pathOptions.weight).toBe(1);
    expect(lines[0].pathOptions.weight).toBe(2);
    const drone = dots.find((d) => d.center[0] === 10.1);
    expect(drone.radius).toBe(6);
  });

  it('builds its own frame from the store when none is provided', () => {
    useScenarioStore.setState({ status: 'running' });
    render(<ScenarioOverlay />);
    expect(circles.length).toBeGreaterThan(0);
    expect(circles[0].radius).toBeGreaterThan(0);
  });
});
