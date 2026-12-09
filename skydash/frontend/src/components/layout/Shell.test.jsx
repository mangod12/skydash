// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup, act, fireEvent } from '@testing-library/react';

const h = vi.hoisted(() => ({ toast: vi.fn(), keyboard: null, boot: null, runtime: { BACKEND_CONFIGURED: false } }));

const stub = vi.hoisted(() => (name) => ({ default: () => <div data-testid={name} /> }));
vi.mock('./Sidebar', () => stub('sidebar'));
vi.mock('./TopBar', () => stub('topbar'));
vi.mock('./StatusBar', () => stub('statusbar'));
vi.mock('./BottomNav', () => stub('bottomnav'));
vi.mock('./ThreatBar', () => stub('threatbar'));
vi.mock('../common/CommandPalette', () => stub('palette'));
vi.mock('../common/ScanLine', () => stub('scanline'));
vi.mock('../common/NoiseOverlay', () => stub('noise'));
vi.mock('../common/InfoPanel', () => stub('info'));
vi.mock('../common/ConnectionLost', () => stub('connlost'));
vi.mock('../common/OnboardingTour', () => stub('tour'));
vi.mock('../common/NotificationCenter', () => stub('notifications'));
vi.mock('../common/MiniConsole', () => stub('console'));
vi.mock('../common/QuickActions', () => stub('quick'));
vi.mock('../common/BootSequence', () => ({
  default: ({ onComplete }) => { h.boot = onComplete; return <div data-testid="boot" />; },
}));
vi.mock('../common/KeyboardHelp', () => ({
  default: ({ open }) => <div data-testid="help">{String(open)}</div>,
}));
vi.mock('../common/Toast', () => ({
  default: ({ recordedReview }) => <div data-testid="toasts">{String(!!recordedReview)}</div>,
  toast: (...a) => h.toast(...a),
}));
vi.mock('../../hooks/useTelemetry', () => ({ useTelemetry: vi.fn() }));
vi.mock('../../hooks/useAlertEngine', () => ({ useAlertEngine: vi.fn() }));
vi.mock('../../hooks/useLinkAlerts', () => ({ useLinkAlerts: vi.fn() }));
vi.mock('../../hooks/useAuditIntegration', () => ({ default: vi.fn() }));
vi.mock('../../hooks/useKeyboard', () => ({ useKeyboard: (o) => { h.keyboard = o; } }));
vi.mock('../../utils/runtimeConfig', () => ({
  get BACKEND_CONFIGURED() { return h.runtime.BACKEND_CONFIGURED; },
}));

import Shell from './Shell';
import { useUIStore } from '../../stores/uiStore';
import { useTelemetryStore } from '../../stores/telemetryStore';

const setWidth = (w) => { Object.defineProperty(window, 'innerWidth', { value: w, configurable: true, writable: true }); };

beforeEach(() => {
  vi.useFakeTimers();
  h.toast.mockClear();
  h.runtime.BACKEND_CONFIGURED = false;
  setWidth(1280);
  useTelemetryStore.setState({ alerts: [] });
  useUIStore.setState({ theme: 'dark', workspace: 'ops', activeView: 'dashboard', recordedReviewOpen: false });
});
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe('Shell', () => {
  it('renders children and desktop chrome on a wide screen', () => {
    render(<Shell><p>page</p></Shell>);
    expect(screen.getByText('page')).toBeTruthy();
    expect(screen.getByTestId('sidebar')).toBeTruthy();
    expect(screen.getByTestId('statusbar')).toBeTruthy();
    expect(screen.queryByTestId('bottomnav')).toBeNull();
  });

  it('offers a skip link that moves focus to the main content', () => {
    render(<Shell><p>page</p></Shell>);
    const main = screen.getByRole('main');
    expect(main.id).toBe('main-content');
    fireEvent.click(screen.getByText('Skip to main content'));
    expect(document.activeElement).toBe(main);
  });

  it('uses mobile chrome on a narrow screen', () => {
    setWidth(500);
    render(<Shell><p>page</p></Shell>);
    expect(screen.queryByTestId('sidebar')).toBeNull();
    expect(screen.queryByTestId('statusbar')).toBeNull();
    expect(screen.getByTestId('bottomnav')).toBeTruthy();
  });

  it('debounces resize and switches layout', () => {
    render(<Shell><p>page</p></Shell>);
    setWidth(400);
    act(() => { window.dispatchEvent(new Event('resize')); });
    expect(screen.getByTestId('sidebar')).toBeTruthy();
    act(() => { vi.advanceTimersByTime(160); });
    expect(screen.queryByTestId('sidebar')).toBeNull();
  });

  it('stops listening for resize after unmount', () => {
    const { unmount } = render(<Shell><p>page</p></Shell>);
    unmount();
    const spy = vi.spyOn(useUIStore.getState(), 'setResponsive');
    setWidth(300);
    window.dispatchEvent(new Event('resize'));
    vi.advanceTimersByTime(500);
    expect(useUIStore.getState().isMobile).toBe(false);
    spy.mockRestore();
  });

  it('applies the theme attribute and updates it', () => {
    render(<Shell><p>x</p></Shell>);
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    act(() => useUIStore.setState({ theme: 'light' }));
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
  });

  it('toasts on workspace change but not on first render', () => {
    render(<Shell><p>x</p></Shell>);
    expect(h.toast).not.toHaveBeenCalled();
    act(() => useUIStore.setState({ workspace: 'training' }));
    expect(h.toast).toHaveBeenCalledWith('Workspace: TRAINING mode active', 'success');
  });

  it('boot-complete toast depends on whether a backend is configured', () => {
    render(<Shell><p>x</p></Shell>);
    h.boot();
    expect(h.toast).toHaveBeenLastCalledWith('Static demo ready - no backend connected', 'success');
    cleanup();
    h.runtime.BACKEND_CONFIGURED = true;
    render(<Shell><p>x</p></Shell>);
    h.boot();
    expect(h.toast).toHaveBeenLastCalledWith('System online - telemetry streaming', 'success');
  });

  it('toasts a new alert with severity-mapped type', () => {
    render(<Shell><p>x</p></Shell>);
    act(() => useTelemetryStore.setState({ alerts: [{ message: 'Low battery', severity: 'warning' }] }));
    expect(h.toast).toHaveBeenLastCalledWith('Low battery', 'warning');
    act(() => useTelemetryStore.setState({ alerts: [{ message: 'Low battery', severity: 'warning' }, { message: 'Lost link', severity: 'critical' }] }));
    expect(h.toast).toHaveBeenLastCalledWith('Lost link', 'error');
  });

  it('does not re-toast when alerts shrink or stay the same', () => {
    useTelemetryStore.setState({ alerts: [{ message: 'a', severity: 'warning' }] });
    render(<Shell><p>x</p></Shell>);
    h.toast.mockClear();
    act(() => useTelemetryStore.setState({ alerts: [] }));
    expect(h.toast).not.toHaveBeenCalled();
  });

  it('shows the recorded-review banner only for the scenario view with review open', () => {
    const { rerender } = render(<Shell><p>x</p></Shell>);
    expect(screen.queryByLabelText('Recorded review context')).toBeNull();
    act(() => useUIStore.setState({ activeView: 'scenario', recordedReviewOpen: true }));
    rerender(<Shell><p>x</p></Shell>);
    expect(screen.getByLabelText('Recorded review context')).toBeTruthy();
    expect(screen.getByTestId('toasts').textContent).toBe('true');
    act(() => useUIStore.setState({ activeView: 'map' }));
    expect(screen.queryByLabelText('Recorded review context')).toBeNull();
  });

  it('toggles keyboard help through the keyboard hook', () => {
    render(<Shell><p>x</p></Shell>);
    expect(screen.getByTestId('help').textContent).toBe('false');
    act(() => h.keyboard.onHelp());
    expect(screen.getByTestId('help').textContent).toBe('true');
    act(() => h.keyboard.onHelp());
    expect(screen.getByTestId('help').textContent).toBe('false');
  });
});
