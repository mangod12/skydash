// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from 'vitest';
import { render, cleanup, fireEvent } from '@testing-library/react';

const h = vi.hoisted(() => ({ state: {} }));
vi.mock('../../stores/telemetryStore', () => ({ useTelemetryStore: () => h.state }));
vi.mock('./AttitudeIndicator', () => ({ default: () => <div data-testid="att" /> }));
vi.mock('./BatteryGauge', () => ({ default: () => <div data-testid="bat" /> }));
vi.mock('./SignalMeter', () => ({ default: () => <div data-testid="sig" /> }));
vi.mock('./GpsSkyView', () => ({ default: () => <div data-testid="gps" /> }));
vi.mock('./MultiChart', () => ({ default: () => <div data-testid="chart" /> }));

import TelemetryPanel from './TelemetryPanel';
import { useUIStore } from '../../stores/uiStore';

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

  it('explains a feed that never connected and offers the recorded-flight path', () => {
    const setActiveView = vi.fn();
    useUIStore.setState({ setActiveView });
    h.state = { isConnected: false, latency: 0, data: null, hasEverConnected: false };
    const { container, getByText } = render(<TelemetryPanel />);
    expect(container.textContent).toContain('No telemetry source connected');
    fireEvent.click(getByText('Open Scenario Lab'));
    expect(setActiveView).toHaveBeenCalledWith('scenario');
  });

  it('says the link was lost when it had connected before', () => {
    h.state = { isConnected: false, latency: 0, data: null, hasEverConnected: true };
    const { container } = render(<TelemetryPanel />);
    expect(container.textContent).toContain('Telemetry link lost');
    expect(container.textContent).not.toContain('No telemetry source connected');
  });

  it('shows no hint while connected', () => {
    h.state = { isConnected: true, latency: 5, data: { flight_mode: 'AUTO' } };
    const { container, queryByText } = render(<TelemetryPanel />);
    expect(container.textContent).not.toContain('No telemetry source connected');
    expect(queryByText('Open Scenario Lab')).toBeNull();
  });

  it('ignores a non-string flight mode', () => {
    h.state = { isConnected: true, latency: 1, data: { flight_mode: { x: 1 } } };
    const { container } = render(<TelemetryPanel />);
    expect(container.textContent).toContain('--');
    expect(container.textContent).not.toContain('[object Object]');
  });
});
