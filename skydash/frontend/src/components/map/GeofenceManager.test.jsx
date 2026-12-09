// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent, act } from '@testing-library/react';

const { toast } = vi.hoisted(() => ({ toast: vi.fn() }));
vi.mock('framer-motion', async () => {
  const { forwardRef } = await import('react');
  const el = (Tag) => forwardRef(({ initial, animate, exit, transition, children, ...p }, ref) => <Tag ref={ref} {...p}>{children}</Tag>); // eslint-disable-line no-unused-vars
  return { AnimatePresence: ({ children }) => <>{children}</>, motion: { div: el('div') } };
});
vi.mock('../common/Toast', () => ({ toast }));

import GeofenceManager from './GeofenceManager';
import { useMapStore } from '../../stores/mapStore';

const fences = [
  { id: 'g1', name: 'Gate Zone', type: 'circle', radius: 1500, active: true, alertOnEntry: true, alertOnExit: false, color: '#6366f1' },
  { id: 'g2', name: 'Perimeter', type: 'polygon', points: [[0, 0], [0, 1], [1, 1]], active: false },
];
const A = { setGeofenceManagerOpen: vi.fn(), removeGeofence: vi.fn(), updateGeofence: vi.fn(), toggleGeofence: vi.fn(), startDrawGeofence: vi.fn() };
const set = (over = {}) => useMapStore.setState({ geofences: fences, geofenceManagerOpen: true, ...A, ...over });

beforeEach(() => { vi.useFakeTimers(); Object.values(A).forEach((f) => f.mockClear()); toast.mockClear(); set(); });
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe('GeofenceManager', () => {
  it('renders nothing when closed', () => {
    set({ geofenceManagerOpen: false });
    render(<GeofenceManager />);
    expect(screen.queryByText('GEOFENCE ZONES')).toBeNull();
  });

  it('lists zones with size, status and the footer counts', () => {
    render(<GeofenceManager />);
    expect(screen.getByText(/Circle · 1.5km radius/)).toBeTruthy();
    expect(screen.getByText(/Polygon · 3 vertices/)).toBeTruthy();
    expect(screen.getByText('ACTIVE')).toBeTruthy();
    expect(screen.getByText('INACTIVE')).toBeTruthy();
    expect(screen.getByText(/2 ZONES/).textContent).toContain('1 ACTIVE');
  });

  it('shows the empty state and singular wording', () => {
    set({ geofences: [] });
    const { rerender } = render(<GeofenceManager />);
    expect(screen.getByText('No geofence zones defined')).toBeTruthy();
    expect(screen.getByText(/0 ZONES/)).toBeTruthy();
    set({ geofences: [fences[0]] });
    rerender(<GeofenceManager />);
    expect(screen.getByText(/^1 ZONE ·/)).toBeTruthy();
  });

  it('alert toggles are real switches with names and state', () => {
    render(<GeofenceManager />);
    const entry = screen.getByRole('switch', { name: 'Alert on entry, Gate Zone' });
    const exit = screen.getByRole('switch', { name: 'Alert on exit, Gate Zone' });
    expect(entry.getAttribute('aria-checked')).toBe('true');
    expect(exit.getAttribute('aria-checked')).toBe('false');
    fireEvent.click(entry);
    expect(A.updateGeofence).toHaveBeenCalledWith('g1', { alertOnEntry: false });
    fireEvent.click(exit);
    expect(A.updateGeofence).toHaveBeenCalledWith('g1', { alertOnExit: true });
  });

  it('colour swatches are named, show the current one, and update', () => {
    render(<GeofenceManager />);
    const sw = screen.getAllByLabelText('Zone colour #6366f1')[0];
    expect(sw.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(screen.getAllByLabelText('Zone colour #ef4444')[0]);
    expect(A.updateGeofence).toHaveBeenCalledWith('g1', { color: '#ef4444' });
  });

  it('enable or disable toggles the zone', () => {
    render(<GeofenceManager />);
    fireEvent.click(screen.getByText('DISABLE'));
    expect(A.toggleGeofence).toHaveBeenCalledWith('g1');
    fireEvent.click(screen.getByText('ENABLE'));
    expect(A.toggleGeofence).toHaveBeenCalledWith('g2');
  });

  it('delete needs a second click and resets after 3 seconds', () => {
    render(<GeofenceManager />);
    fireEvent.click(screen.getAllByText('DELETE')[0]);
    expect(A.removeGeofence).not.toHaveBeenCalled();
    act(() => { vi.advanceTimersByTime(3100); });
    expect(screen.getAllByText('DELETE')).toHaveLength(2);
    fireEvent.click(screen.getAllByText('DELETE')[0]);
    fireEvent.click(screen.getByText('CONFIRM'));
    expect(A.removeGeofence).toHaveBeenCalledWith('g1');
    expect(toast).toHaveBeenCalledWith('Gate Zone deleted', 'info');
  });

  it('renames inline via Enter and the save button', () => {
    render(<GeofenceManager />);
    fireEvent.click(screen.getAllByText('EDIT')[0]);
    const input = screen.getByDisplayValue('Gate Zone');
    expect(input.getAttribute('aria-label')).toBe('Geofence name');
    fireEvent.change(input, { target: { value: 'North Gate' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(A.updateGeofence).toHaveBeenCalledWith('g1', { name: 'North Gate' });
    fireEvent.click(screen.getAllByText('EDIT')[0]);
    fireEvent.click(screen.getByLabelText('Save geofence name'));
    expect(A.updateGeofence).toHaveBeenCalledTimes(2);
  });

  it('NEW starts circle drawing with a hint; Escape, outside click and X close', () => {
    render(<GeofenceManager />);
    fireEvent.click(screen.getByText('NEW'));
    expect(A.startDrawGeofence).toHaveBeenCalledWith('circle');
    expect(toast).toHaveBeenCalledWith('Click map to set center, click again for radius', 'info');
    fireEvent.keyDown(document, { key: 'Escape' });
    fireEvent.mouseDown(document.body);
    fireEvent.click(screen.getByLabelText('Close geofence manager'));
    expect(A.setGeofenceManagerOpen).toHaveBeenCalledTimes(3);
    expect(A.setGeofenceManagerOpen).toHaveBeenCalledWith(false);
  });
});
