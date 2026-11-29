// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';

const h = vi.hoisted(() => ({ areaKey: null }));
vi.mock('recharts', () => {
  const Null = () => null;
  return {
    ResponsiveContainer: ({ children }) => <div data-testid="chart">{children}</div>,
    AreaChart: ({ children }) => <div>{children}</div>,
    Area: ({ dataKey }) => { h.areaKey = dataKey; return null; },
    XAxis: Null, YAxis: Null, CartesianGrid: Null, Tooltip: Null,
  };
});

import MultiChart from './MultiChart';
import { useTelemetryStore } from '../../stores/telemetryStore';

const hist = [{ time: 1, altitude: 10, speed: 2, battery: 15.5, signal: 90 }, { time: 2, altitude: 12.34, speed: 3, battery: 15.4, signal: 88 }];
beforeEach(() => { h.areaKey = null; useTelemetryStore.setState({ history: hist }); });
afterEach(cleanup);

describe('MultiChart', () => {
  it('shows a waiting state with fewer than two points', () => {
    useTelemetryStore.setState({ history: [hist[0]] });
    render(<MultiChart />);
    expect(screen.getByText('AWAITING DATA...')).toBeTruthy();
    expect(screen.getByRole('img', { name: 'altitude history, awaiting data' })).toBeTruthy();
    expect(screen.queryByTestId('chart')).toBeNull();
  });

  it('describes the chart with point count and latest value', () => {
    render(<MultiChart />);
    expect(screen.getByText('2 pts')).toBeTruthy();
    expect(screen.getByRole('img', { name: 'altitude history, 2 points, latest 12.3m' })).toBeTruthy();
    expect(h.areaKey).toBe('altitude');
  });

  it('tabs switch metric and report pressed state', () => {
    render(<MultiChart />);
    expect(screen.getByRole('button', { name: 'ALT' }).getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'SIG' }));
    expect(screen.getByRole('button', { name: 'SIG' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('button', { name: 'ALT' }).getAttribute('aria-pressed')).toBe('false');
    expect(h.areaKey).toBe('signal');
    expect(screen.getByRole('img', { name: 'signal history, 2 points, latest 88.0%' })).toBeTruthy();
  });

  it('omits the latest value when it is not a finite number', () => {
    useTelemetryStore.setState({ history: [hist[0], { time: 2 }] });
    render(<MultiChart />);
    expect(screen.getByRole('img', { name: 'altitude history, 2 points' })).toBeTruthy();
  });
});
