// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, cleanup, fireEvent, act } from '@testing-library/react';

const h = vi.hoisted(() => ({
  ui: { activeView: 'dashboard', isMobile: false, toggleCommandPalette: vi.fn() },
  unread: 0,
}));

vi.mock('../../stores/uiStore', () => ({ useUIStore: (sel) => sel(h.ui) }));
vi.mock('../../stores/telemetryStore', () => ({ useTelemetryStore: (sel) => sel({ alerts: [] }) }));
vi.mock('../../stores/notificationStore', () => ({ default: (sel) => sel({ unreadCount: h.unread }) }));
vi.mock('./WorkspaceSwitcher', () => ({ default: () => <div data-testid="ws" /> }));
vi.mock('./AccountChip', () => ({ default: () => <div data-testid="account" /> }));

import TopBar from './TopBar';

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-03-04T05:06:07Z'));
  h.ui = { activeView: 'dashboard', isMobile: false, toggleCommandPalette: vi.fn() };
  h.unread = 0;
});
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe('TopBar', () => {
  it('shows the active view as the page heading', () => {
    h.ui.activeView = 'intel';
    const { getByRole } = render(<TopBar />);
    expect(getByRole('heading', { level: 1 }).textContent).toBe('intel');
  });

  it('shows a UTC clock that ticks each second', () => {
    const { container } = render(<TopBar />);
    expect(container.textContent).toContain('05:06:07Z');
    act(() => { vi.advanceTimersByTime(1000); });
    expect(container.textContent).toContain('05:06:08Z');
  });

  it('stops the clock interval on unmount', () => {
    const { unmount } = render(<TopBar />);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('desktop shows the workspace switcher and the search button opens the palette', () => {
    const { getByTestId, getByLabelText } = render(<TopBar />);
    expect(getByTestId('ws')).toBeTruthy();
    fireEvent.click(getByLabelText(/open command palette/));
    expect(h.ui.toggleCommandPalette).toHaveBeenCalledTimes(1);
  });

  it('mobile hides the switcher and uses the compact search button', () => {
    h.ui.isMobile = true;
    const { queryByTestId, getByLabelText } = render(<TopBar />);
    expect(queryByTestId('ws')).toBeNull();
    fireEvent.click(getByLabelText('Open command palette'));
    expect(h.ui.toggleCommandPalette).toHaveBeenCalledTimes(1);
  });

  it('wires the guide and notification buttons', () => {
    const onInfoOpen = vi.fn();
    const onNotificationToggle = vi.fn();
    const { getByLabelText } = render(<TopBar onInfoOpen={onInfoOpen} onNotificationToggle={onNotificationToggle} />);
    fireEvent.click(getByLabelText('Open platform guide'));
    fireEvent.click(getByLabelText('Notifications'));
    expect(onInfoOpen).toHaveBeenCalledTimes(1);
    expect(onNotificationToggle).toHaveBeenCalledTimes(1);
  });

  it('labels and badges unread notifications', () => {
    h.unread = 3;
    const { getByLabelText } = render(<TopBar />);
    expect(getByLabelText('3 unread notifications').textContent).toContain('3');
  });

  it('caps the unread badge at 99+', () => {
    h.unread = 250;
    const { getByLabelText } = render(<TopBar />);
    const btn = getByLabelText('250 unread notifications');
    expect(btn.textContent).toBe('99+');
  });

  it('shows no badge when nothing is unread', () => {
    const { getByLabelText } = render(<TopBar />);
    expect(getByLabelText('Notifications').textContent).toBe('');
  });
});
