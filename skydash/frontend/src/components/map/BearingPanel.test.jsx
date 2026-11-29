// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent, within } from '@testing-library/react';
import React from 'react';

vi.mock('framer-motion', () => ({
  AnimatePresence: ({ children }) => <>{children}</>,
  motion: { div: React.forwardRef(({ initial: _i, animate: _a, exit: _e, transition: _t, ...p }, r) => <div ref={r} {...p} />) },
}));

import BearingPanel from './BearingPanel';
import { useMapStore } from '../../stores/mapStore';

const remove = vi.fn(), clear = vi.fn();
// 1 degree of latitude due north is ~111 km, true bearing 0.
const north = { id: 'l1', start: { lat: 10, lng: 20 }, end: { lat: 11, lng: 20 } };
const east = { id: 'l2', start: { lat: 0, lng: 20 }, end: { lat: 0, lng: 21 } };

const setLines = (bearingLines) => useMapStore.setState({ bearingLines, removeBearingLine: remove, clearBearingLines: clear });
beforeEach(() => { remove.mockReset(); clear.mockReset(); setLines([north, east]); });
afterEach(cleanup);

describe('BearingPanel', () => {
  it('renders nothing when inactive or with no lines', () => {
    const a = render(<BearingPanel active={false} />);
    expect(a.container.firstChild).toBeNull();
    cleanup();
    setLines([]);
    const b = render(<BearingPanel active />);
    expect(b.container.firstChild).toBeNull();
  });

  it('lists lines with letters and the 5-line cap', () => {
    render(<BearingPanel active />);
    expect(screen.getByText('LINE A')).toBeTruthy();
    expect(screen.getByText('LINE B')).toBeTruthy();
    expect(screen.getByText('2/5')).toBeTruthy();
  });

  it('computes distance in km and a true bearing', () => {
    render(<BearingPanel active />);
    const row = screen.getByText('LINE A').closest('.group');
    expect(within(row).getByText(/^11[01](\.\d+)? ?km$/i)).toBeTruthy();
    expect(within(row).getAllByText('0.0\u00B0').length).toBeGreaterThan(0);
    const rowB = screen.getByText('LINE B').closest('.group');
    expect(within(rowB).getAllByText('90.0\u00B0').length).toBeGreaterThan(0);
  });

  it('unit buttons show pressed state and change the distance unit', () => {
    render(<BearingPanel active />);
    expect(screen.getByRole('button', { name: 'KM' }).getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'NM' }));
    expect(screen.getByRole('button', { name: 'NM' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('button', { name: 'KM' }).getAttribute('aria-pressed')).toBe('false');
    const row = screen.getByText('LINE A').closest('.group');
    expect(within(row).getByText(/nm/i)).toBeTruthy();
  });

  it('speed selector is labelled and changes the ETA', () => {
    render(<BearingPanel active />);
    const sel = screen.getByRole('combobox', { name: 'Travel speed' });
    const row = () => screen.getByText('LINE A').closest('.group');
    const before = row().textContent;
    fireEvent.change(sel, { target: { value: '800' } });
    expect(sel.value).toBe('800');
    expect(row().textContent).not.toBe(before);
  });

  it('remove and clear call the store with the right ids', () => {
    render(<BearingPanel active />);
    fireEvent.click(screen.getByRole('button', { name: 'Remove bearing line B' }));
    expect(remove).toHaveBeenCalledWith('l2');
    fireEvent.click(screen.getByRole('button', { name: 'Clear all bearing lines' }));
    expect(clear).toHaveBeenCalled();
  });
});
