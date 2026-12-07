// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import AnomalyDetector from './AnomalyDetector';
import { useTelemetryStore } from '../../stores/telemetryStore';

const row = (over = {}) => ({ altitude: 100, speed: 10, battery: 12, signal: 80, ...over });
const flat = (n, over) => Array.from({ length: n }, () => row(over));
const setHistory = (history) => useTelemetryStore.setState({ history });

beforeEach(() => setHistory([]));
afterEach(cleanup);

describe('AnomalyDetector', () => {
  it('reports none with too little history', () => {
    setHistory(flat(9));
    render(<AnomalyDetector />);
    expect(screen.getByText('No anomalies detected')).toBeTruthy();
  });

  it('reports none for steady telemetry', () => {
    setHistory(flat(30));
    render(<AnomalyDetector />);
    expect(screen.getByText('No anomalies detected')).toBeTruthy();
  });

  it('flags a latest value far above the mean', () => {
    setHistory([...flat(20), row({ altitude: 500 })]);
    render(<AnomalyDetector />);
    expect(screen.getByText(/ANOMALIES \(1\)/)).toBeTruthy();
    expect(screen.getByText(/ALTITUDE high — 500/)).toBeTruthy();
  });

  it('flags a latest value far below the mean', () => {
    setHistory([...flat(20), row({ battery: 3 })]);
    render(<AnomalyDetector />);
    expect(screen.getByText(/BATTERY low — 3/)).toBeTruthy();
  });

  it('flags a steady rising trend', () => {
    setHistory(Array.from({ length: 12 }, (_, i) => row({ speed: 10 + i })));
    render(<AnomalyDetector />);
    expect(screen.getByText('SPEED steadily rising')).toBeTruthy();
  });

  it('flags a steady falling trend', () => {
    setHistory(Array.from({ length: 12 }, (_, i) => row({ signal: 90 - i })));
    render(<AnomalyDetector />);
    expect(screen.getByText('SIGNAL steadily falling')).toBeTruthy();
  });

  it('ignores missing and non-finite samples instead of poisoning the mean', () => {
    const h = flat(20);
    h[5] = row({ altitude: NaN });
    h[6] = row({ altitude: undefined });
    h[7] = row({ altitude: Infinity });
    setHistory(h);
    render(<AnomalyDetector />);
    expect(screen.getByText('No anomalies detected')).toBeTruthy();
  });

  it('skips a field with fewer than 10 usable samples', () => {
    setHistory([...flat(12, { altitude: undefined }), row({ altitude: 900 })]);
    render(<AnomalyDetector />);
    expect(screen.queryByText(/ALTITUDE/)).toBeNull();
  });

  it('lists several anomalies without duplicate keys', () => {
    const errors = [];
    const orig = console.error;
    console.error = (...a) => errors.push(a.join(' '));
    setHistory([...flat(20), row({ altitude: 500, speed: 90 })]);
    render(<AnomalyDetector />);
    console.error = orig;
    expect(screen.getByText(/ANOMALIES \(2\)/)).toBeTruthy();
    expect(errors.filter((e) => /same key/.test(e))).toEqual([]);
  });
});
