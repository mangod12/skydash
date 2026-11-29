// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import GpsSkyView from './GpsSkyView';
import { useTelemetryStore } from '../../stores/telemetryStore';

const set = (data, isConnected = true) => useTelemetryStore.setState({ data, isConnected });
beforeEach(() => set({ drone_id: 'D1', gps: { satellites: 12 } }));
afterEach(cleanup);

describe('GpsSkyView', () => {
  it('is a labelled region showing the reported count and source', () => {
    render(<GpsSkyView />);
    expect(screen.getByRole('region', { name: 'Reported GPS satellite count' })).toBeTruthy();
    expect(screen.getByText('12 SATS')).toBeTruthy();
    expect(screen.getByText(/Source: D1\./)).toBeTruthy();
  });

  it('never claims fix quality from a count', () => {
    render(<GpsSkyView />);
    expect(screen.getByText(/does not verify fix quality/)).toBeTruthy();
    expect(screen.getByText(/no sky plot is shown/)).toBeTruthy();
  });

  it('shows placeholders when the count or source is missing', () => {
    set({ gps: {} });
    render(<GpsSkyView />);
    expect(screen.getByText('-- SATS')).toBeTruthy();
    expect(screen.getByText(/No selected source\./)).toBeTruthy();
  });

  it('rejects non-numeric or negative counts', () => {
    set({ drone_id: 'D1', gps: { satellites: -3 } });
    render(<GpsSkyView />);
    expect(screen.getByText('-- SATS')).toBeTruthy();
  });

  it('warns that a retained count is not current when disconnected', () => {
    set({ drone_id: 'D1', gps: { satellites: 9 } }, false);
    render(<GpsSkyView />);
    expect(screen.getByText(/Retained count is not current telemetry/)).toBeTruthy();
  });

  it('survives missing data entirely', () => {
    set(null);
    render(<GpsSkyView />);
    expect(screen.getByText('-- SATS')).toBeTruthy();
  });
});
