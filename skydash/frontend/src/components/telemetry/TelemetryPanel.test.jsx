// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from 'vitest';
import { render, cleanup } from '@testing-library/react';

const h = vi.hoisted(() => ({ state: {} }));
vi.mock('../../stores/telemetryStore', () => ({ useTelemetryStore: () => h.state }));
vi.mock('./AttitudeIndicator', () => ({ default: () => <div data-testid="att" /> }));
vi.mock('./BatteryGauge', () => ({ default: () => <div data-testid="bat" /> }));
vi.mock('./SignalMeter', () => ({ default: () => <div data-testid="sig" /> }));
vi.mock('./GpsSkyView', () => ({ default: () => <div data-testid="gps" /> }));
vi.mock('./MultiChart', () => ({ default: () => <div data-testid="chart" /> }));

import TelemetryPanel from './TelemetryPanel';

afterEach(cleanup);

describe('TelemetryPanel', () => {
  it('shows LIVE, latency, mode and formatted readings', () => {
    h.state = {
      isConnected: true, latency: 42,
      data: { armed: true, flight_mode: 'LOITER', ground_speed: 12.34, altitude: 100, attitude: { roll: 1.26, pitch: -2, yaw: 359.6 } },
    };
    const { container, getByTestId } = render(<TelemetryPanel />);
    const text = container.textContent;
    expect(text).toContain('LIVE');
    expect(text).toContain('42ms');
    expect(text).toContain('LOITER');
    expect(text).toContain('12.3');
    expect(text).toContain('100.0');
    for (const id of ['att', 'bat', 'sig', 'gps', 'chart']) expect(getByTestId(id)).toBeTruthy();
  });

  it('shows OFFLINE and placeholders without data', () => {
    h.state = { isConnected: false, latency: 0, data: null };
    const { container } = render(<TelemetryPanel />);
    expect(container.textContent).toContain('OFFLINE');
    expect(container.textContent).not.toContain('NaN');
    expect(container.textContent).not.toContain('undefined');
    expect(container.textContent).toContain('--');
  });

  it('ignores a non-string flight mode', () => {
    h.state = { isConnected: true, latency: 1, data: { flight_mode: { x: 1 } } };
    const { container } = render(<TelemetryPanel />);
    expect(container.textContent).toContain('--');
    expect(container.textContent).not.toContain('[object Object]');
  });
});
