// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, cleanup, screen, waitFor } from '@testing-library/react';

const h = vi.hoisted(() => ({
  ui: { activeView: 'dashboard' },
  boom: false,
  reset: vi.fn(),
  bookmarks: { reload: vi.fn() },
  widgets: { reload: vi.fn() },
  audit: { reload: vi.fn() },
  alertRules: { reload: vi.fn() },
  notifications: { reload: vi.fn() },
  auth: { token: null, authEnabled: false, checkAuth: vi.fn() },
  intel: { fetchIntel: vi.fn() },
}));
vi.mock('./stores/uiStore', () => ({ useUIStore: (sel) => sel(h.ui) }));
vi.mock('./stores/authStore', () => ({ useAuthStore: (sel) => sel(h.auth) }));
vi.mock('./stores/intelStore', () => ({ useIntelStore: (sel) => sel(h.intel) }));
vi.mock('./utils/sessionReset', () => ({ resetSessionData: () => h.reset() }));
vi.mock('./stores/bookmarkStore', () => ({ useBookmarkStore: { getState: () => h.bookmarks } }));
vi.mock('./stores/widgetStore', () => ({ useWidgetStore: { getState: () => h.widgets } }));
vi.mock('./stores/auditStore', () => ({ useAuditStore: { getState: () => h.audit } }));
vi.mock('./stores/alertRulesStore', () => ({ useAlertRulesStore: { getState: () => h.alertRules } }));
vi.mock('./stores/notificationStore', () => ({ default: { getState: () => h.notifications } }));
vi.mock('./components/layout/Shell', () => ({ default: ({ children }) => <div data-testid="shell">{children}</div> }));
vi.mock('./components/common/LoginScreen', () => ({ default: () => <div data-testid="login" /> }));
vi.mock('./components/common/IdleGuard', () => ({ default: () => <div data-testid="idle" /> }));
vi.mock('./components/views/DashboardView', () => ({ default: () => <div data-testid="v-dashboard" /> }));
vi.mock('./components/views/FullMapView', () => ({ default: () => <div data-testid="v-map" /> }));
vi.mock('./components/views/IntelView', () => ({ default: () => <div data-testid="v-intel" /> }));
vi.mock('./components/views/TelemetryView', () => ({ default: () => <div data-testid="v-telemetry" /> }));
vi.mock('./components/views/AnalyticsView', () => ({
  default: () => {
    if (h.boom) throw new Error('analytics blew up');
    return <div data-testid="v-analytics" />;
  },
}));
vi.mock('./components/views/MissionView', () => ({ default: () => <div data-testid="v-missions" /> }));
vi.mock('./components/views/ScenarioLabView', () => ({ default: () => <div data-testid="v-scenario" /> }));
vi.mock('./components/views/SettingsView', () => ({ default: () => <div data-testid="v-settings" /> }));

import App from './App';

beforeEach(() => {
  h.ui.activeView = 'dashboard';
  h.boom = false;
  h.reset.mockReset();
  h.bookmarks.reload.mockReset();
  h.widgets.reload.mockReset();
  h.audit.reload.mockReset();
  h.alertRules.reload.mockReset();
  h.notifications.reload.mockReset();
  h.auth.token = null;
  h.auth.authEnabled = false;
  h.auth.checkAuth.mockReset();
  h.intel.fetchIntel.mockReset();
});
afterEach(cleanup);

describe('App', () => {
  it.each([
    ['dashboard', 'v-dashboard'], ['unknown-view', 'v-dashboard'], ['map', 'v-map'],
    ['telemetry', 'v-telemetry'], ['intel', 'v-intel'], ['entities', 'v-intel'], ['timeline', 'v-intel'],
    ['analytics', 'v-analytics'], ['missions', 'v-missions'], ['scenario', 'v-scenario'], ['settings', 'v-settings'],
  ])('routes %s to %s', async (view, id) => {
    h.ui.activeView = view;
    const { findByTestId } = render(<App />);
    expect(await findByTestId(id)).toBeTruthy();
  });

  it('checks auth on mount and loads intel when auth is off', async () => {
    render(<App />);
    expect(h.auth.checkAuth).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(h.intel.fetchIntel).toHaveBeenCalled());
  });

  it('shows the login screen and skips intel when auth is on without a token', () => {
    h.auth.authEnabled = true;
    const { queryByTestId } = render(<App />);
    expect(queryByTestId('login')).toBeTruthy();
    expect(queryByTestId('shell')).toBeNull();
    expect(h.intel.fetchIntel).not.toHaveBeenCalled();
  });

  it('shows the app and idle guard once signed in', () => {
    h.auth.authEnabled = true;
    h.auth.token = 'tok';
    const { queryByTestId } = render(<App />);
    expect(queryByTestId('shell')).toBeTruthy();
    expect(queryByTestId('idle')).toBeTruthy();
    expect(h.intel.fetchIntel).toHaveBeenCalled();
  });

  it('does not fetch intel while auth status is still unknown', () => {
    h.auth.authEnabled = null;
    render(<App />);
    expect(h.intel.fetchIntel).not.toHaveBeenCalled();
  });

  it('keeps the shell usable when a view crashes', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    h.boom = true;
    h.ui.activeView = 'analytics';
    const { rerender } = render(<App />);
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('ANALYTICS FAILED TO LOAD');
    expect(screen.getByTestId('shell')).toBeTruthy();
    h.boom = false;
    h.ui.activeView = 'dashboard';
    rerender(<App />);
    expect(await screen.findByTestId('v-dashboard')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
    console.error.mockRestore();
  });

  it('clears the session data when the user signs out', () => {
    h.auth.authEnabled = true;
    h.auth.token = 'tok';
    const { rerender } = render(<App />);
    expect(h.reset).not.toHaveBeenCalled();
    h.auth.token = null;
    rerender(<App />);
    expect(h.reset).toHaveBeenCalledTimes(1);
    rerender(<App />);
    expect(h.reset).toHaveBeenCalledTimes(1);
  });

  it('re-reads saved views and layout for the account that signs in', () => {
    h.auth.authEnabled = true;
    h.auth.token = null;
    const { rerender } = render(<App />);
    expect(h.bookmarks.reload).not.toHaveBeenCalled();
    expect(h.widgets.reload).not.toHaveBeenCalled();
    h.auth.token = 'tok';
    rerender(<App />);
    expect(h.bookmarks.reload).toHaveBeenCalledTimes(1);
    expect(h.widgets.reload).toHaveBeenCalledTimes(1);
    expect(h.audit.reload).toHaveBeenCalledTimes(1);
    expect(h.alertRules.reload).toHaveBeenCalledTimes(1);
    expect(h.notifications.reload).toHaveBeenCalledTimes(1);
  });
});
