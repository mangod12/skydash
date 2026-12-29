// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';

const h = vi.hoisted(() => ({
  s: {}, select: vi.fn(),
}));
vi.mock('framer-motion', () => ({ AnimatePresence: ({ children }) => <>{children}</> }));
vi.mock('./FeedItem', () => ({
  default: ({ item, onEntityClick }) => <button data-testid="item" onClick={() => onEntityClick(item.entityId)}>{item.text}</button>,
}));
vi.mock('../../stores/feedStore', () => ({ useFeedStore: (sel) => sel(h.s) }));
vi.mock('../../stores/intelStore', () => ({ useIntelStore: (sel) => sel({ selectEntity: h.select }) }));

import IntelFeed from './IntelFeed';

const items = [
  { id: 1, severity: 'critical', text: 'crit one', entityId: 'e1' },
  { id: 2, severity: 'info', text: 'info one' },
  { id: 3, severity: 'warning', text: 'warn one' },
];
const mk = (o = {}) => ({
  items, isPaused: false, filter: 'all', simulated: true, pending: [], setFilter: vi.fn(), pause: vi.fn(), resume: vi.fn(),
  clear: vi.fn(), startSimulation: vi.fn(), stopSimulation: vi.fn(), ...o,
});

beforeEach(() => { h.s = mk(); h.select.mockReset(); });
afterEach(cleanup);

describe('IntelFeed', () => {
  it('starts the simulation on mount and stops it on unmount', () => {
    const { unmount } = render(<IntelFeed />);
    expect(h.s.startSimulation).toHaveBeenCalledTimes(1);
    unmount();
    expect(h.s.stopSimulation).toHaveBeenCalledTimes(1);
  });

  it('shows all items with a count and marks the generated feed as simulated', () => {
    render(<IntelFeed />);
    expect(screen.getAllByTestId('item')).toHaveLength(3);
    expect(screen.getByText('(3)')).toBeTruthy();
    expect(screen.getByText('SIM')).toBeTruthy();
    expect(screen.queryByText('LIVE')).toBeNull();
    expect(screen.getByTitle(/Sample events generated in the browser/)).toBeTruthy();
  });

  it('only says LIVE when the feed is not simulated', () => {
    h.s = mk({ simulated: false });
    render(<IntelFeed />);
    expect(screen.getByText('LIVE')).toBeTruthy();
    expect(screen.queryByText('SIM')).toBeNull();
  });

  it('still reports a paused simulated feed as paused', () => {
    h.s = mk({ isPaused: true });
    render(<IntelFeed />);
    expect(screen.getByText('PAUSED')).toBeTruthy();
    expect(screen.queryByText('SIM')).toBeNull();
  });

  it('filters by severity and reports the pressed tab', () => {
    h.s = mk({ filter: 'critical' });
    render(<IntelFeed />);
    expect(screen.getAllByTestId('item').map((n) => n.textContent)).toEqual(['crit one']);
    expect(screen.getByText('(1)')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'CRITICAL' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('button', { name: 'ALL' }).getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(screen.getByRole('button', { name: 'INFO' }));
    expect(h.s.setFilter).toHaveBeenCalledWith('info');
  });

  it('pause and resume toggle with matching labels', () => {
    render(<IntelFeed />);
    fireEvent.click(screen.getByRole('button', { name: 'Pause feed' }));
    expect(h.s.pause).toHaveBeenCalled();
    cleanup();
    h.s = mk({ isPaused: true });
    render(<IntelFeed />);
    expect(screen.getByText('PAUSED')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Resume feed' }));
    expect(h.s.resume).toHaveBeenCalled();
  });

  it('counts the events held while paused', () => {
    h.s = mk({ isPaused: true, pending: [{ id: 9 }, { id: 10 }] });
    render(<IntelFeed />);
    expect(screen.getByText('PAUSED')).toBeTruthy();
    expect(screen.getByText('+2 held')).toBeTruthy();
    cleanup();
    h.s = mk({ isPaused: true, pending: [] });
    render(<IntelFeed />);
    expect(screen.queryByText(/held/)).toBeNull();
  });

  it('asks before clearing and keeps the feed if told to', () => {
    render(<IntelFeed />);
    fireEvent.click(screen.getByRole('button', { name: 'Clear feed' }));
    expect(h.s.clear).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText('KEEP'));
    expect(h.s.clear).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Clear feed' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Clear feed' }));
    fireEvent.click(screen.getByText('CLEAR?'));
    expect(h.s.clear).toHaveBeenCalledTimes(1);
  });

  it('distinguishes an empty feed from an empty filter result', () => {
    h.s = mk({ items: [] });
    render(<IntelFeed />);
    expect(screen.getByText('Awaiting intelligence feed...')).toBeTruthy();
    cleanup();
    h.s = mk({ filter: 'info', items: [items[0]] });
    render(<IntelFeed />);
    expect(screen.getByText('No items match current filter')).toBeTruthy();
  });

  it('clicking an item selects its entity', () => {
    render(<IntelFeed />);
    fireEvent.click(screen.getByText('crit one'));
    expect(h.select).toHaveBeenCalledWith('e1');
  });
});
