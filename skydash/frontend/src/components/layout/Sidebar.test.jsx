// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, cleanup, fireEvent } from '@testing-library/react';

const h = vi.hoisted(() => ({
  ui: { sidebarOpen: true, toggleSidebar: vi.fn(), activeView: 'dashboard', isTablet: false, setActiveView: vi.fn() },
}));

vi.mock('framer-motion', () => ({
  motion: { aside: ({ children, className, animate }) => <aside className={className} data-width={animate.width}>{children}</aside> },
}));
vi.mock('../../stores/uiStore', () => ({
  useUIStore: (sel) => (sel ? sel(h.ui) : h.ui),
}));

import Sidebar from './Sidebar';
import { BRAND } from '../../brand';

const IDS = ['dashboard', 'scenario', 'map', 'telemetry', 'intel', 'missions', 'entities', 'timeline', 'analytics'];

beforeEach(() => {
  h.ui = { sidebarOpen: true, toggleSidebar: vi.fn(), activeView: 'dashboard', isTablet: false, setActiveView: vi.fn() };
});
afterEach(cleanup);

describe('Sidebar', () => {
  it('renders every view plus settings as buttons', () => {
    const { container } = render(<Sidebar />);
    const tours = [...container.querySelectorAll('button[data-tour]')].map((b) => b.dataset.tour);
    expect(tours).toEqual([...IDS, 'settings']);
  });

  it('marks only the active view with aria-current', () => {
    h.ui.activeView = 'intel';
    const { container } = render(<Sidebar />);
    const current = container.querySelectorAll('[aria-current="page"]');
    expect(current).toHaveLength(1);
    expect(current[0].dataset.tour).toBe('intel');
  });

  it('marks settings as current when active', () => {
    h.ui.activeView = 'settings';
    const { getByLabelText } = render(<Sidebar />);
    expect(getByLabelText('Settings').getAttribute('aria-current')).toBe('page');
  });

  it('navigates when a view is clicked', () => {
    const { getByLabelText } = render(<Sidebar />);
    fireEvent.click(getByLabelText('Telemetry'));
    expect(h.ui.setActiveView).toHaveBeenCalledWith('telemetry');
    fireEvent.click(getByLabelText('Settings'));
    expect(h.ui.setActiveView).toHaveBeenCalledWith('settings');
  });

  it('expanded: 200px wide, shows labels and the wordmark, no title tooltips', () => {
    const { container, getByLabelText } = render(<Sidebar />);
    expect(container.querySelector('aside').dataset.width).toBe('200');
    expect(container.textContent).toContain('Scenario Lab');
    expect(container.textContent).toContain(BRAND.wordmark);
    expect(getByLabelText('Map').getAttribute('title')).toBeNull();
  });

  it('collapsed: 60px wide, short name, labels only as tooltips and titles', () => {
    h.ui.sidebarOpen = false;
    const { container, getByLabelText } = render(<Sidebar />);
    expect(container.querySelector('aside').dataset.width).toBe('60');
    expect(container.textContent).toContain(BRAND.shortName);
    expect(getByLabelText('Map').getAttribute('title')).toBe('Map');
  });

  it('tablet forces the collapsed layout and hides the collapse toggle', () => {
    h.ui.isTablet = true;
    h.ui.sidebarOpen = true;
    const { container, queryByLabelText } = render(<Sidebar />);
    expect(container.querySelector('aside').dataset.width).toBe('60');
    expect(queryByLabelText('Collapse sidebar')).toBeNull();
    expect(queryByLabelText('Expand sidebar')).toBeNull();
  });

  it('toggle button label follows state and calls toggleSidebar', () => {
    const open = render(<Sidebar />);
    fireEvent.click(open.getByLabelText('Collapse sidebar'));
    expect(h.ui.toggleSidebar).toHaveBeenCalledTimes(1);
    cleanup();
    h.ui.sidebarOpen = false;
    const closed = render(<Sidebar />);
    expect(closed.getByLabelText('Expand sidebar')).toBeTruthy();
  });
});
