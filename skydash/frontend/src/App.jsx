import { Suspense, useEffect, useRef } from 'react';
import Shell from './components/layout/Shell';
import DashboardView from './components/views/DashboardView';
import FullMapView from './components/views/FullMapView';
import IntelView from './components/views/IntelView';
import LoginScreen from './components/common/LoginScreen';
import IdleGuard from './components/common/IdleGuard';
import { ViewBoundary } from './components/common/ErrorBoundary';
import { lazyWithRetry } from './utils/lazyWithRetry';
import { useUIStore } from './stores/uiStore';
import { useAuthStore } from './stores/authStore';
import { useIntelStore } from './stores/intelStore';
import { useBookmarkStore } from './stores/bookmarkStore';
import { useWidgetStore } from './stores/widgetStore';
import { useAuditStore } from './stores/auditStore';
import { useAlertRulesStore } from './stores/alertRulesStore';
import useNotificationStore from './stores/notificationStore';
import { resetSessionData } from './utils/sessionReset';

const TelemetryView = lazyWithRetry(() => import('./components/views/TelemetryView'));
const AnalyticsView = lazyWithRetry(() => import('./components/views/AnalyticsView'));
const MissionView = lazyWithRetry(() => import('./components/views/MissionView'));
const ScenarioLabView = lazyWithRetry(() => import('./components/views/ScenarioLabView'));
const SettingsView = lazyWithRetry(() => import('./components/views/SettingsView'));

function ViewLoader() {
  return (
    <div className="h-full flex items-center justify-center">
      <div className="text-center space-y-2">
        <div className="w-6 h-6 border-2 border-indigo-500/30 border-t-indigo-500 rounded-full animate-spin mx-auto" />
        <span className="text-[10px] text-zinc-600 tracking-wider">LOADING MODULE</span>
      </div>
    </div>
  );
}

// intel, entities and timeline share one view, so they share one boundary key
// and switching between them keeps its state.
function viewGroup(activeView) {
  switch (activeView) {
    case 'intel':
    case 'entities':
    case 'timeline':
      return 'intel';
    case 'map':
    case 'telemetry':
    case 'analytics':
    case 'missions':
    case 'scenario':
    case 'settings':
      return activeView;
    default:
      return 'dashboard';
  }
}

function renderView(activeView) {
  switch (activeView) {
    case 'map': return <FullMapView />;
    case 'telemetry': return <TelemetryView />;
    case 'intel':
    case 'entities':
    case 'timeline':
      return <IntelView />;
    case 'analytics': return <AnalyticsView />;
    case 'missions': return <MissionView />;
    case 'scenario': return <ScenarioLabView />;
    case 'settings': return <SettingsView />;
    case 'dashboard':
    default:
      return <DashboardView />;
  }
}

function ViewRouter() {
  const activeView = useUIStore((s) => s.activeView);

  return (
    <Suspense fallback={<ViewLoader />}>
      <ViewBoundary key={viewGroup(activeView)} name={activeView}>
        {renderView(activeView)}
      </ViewBoundary>
    </Suspense>
  );
}

export default function App() {
  const token = useAuthStore((s) => s.token);
  const authEnabled = useAuthStore((s) => s.authEnabled);
  const checkAuth = useAuthStore((s) => s.checkAuth);
  const fetchIntel = useIntelStore((s) => s.fetchIntel);
  const wasSignedIn = useRef(Boolean(token));

  useEffect(() => {
    // Signing out (or an idle timeout) must not leave the session's intel behind.
    if (wasSignedIn.current && !token) resetSessionData();
    wasSignedIn.current = Boolean(token);
  }, [token]);

  useEffect(() => {
    // Saved views and layout are stored per account, so a sign-in re-reads them.
    if (!token) return;
    useBookmarkStore.getState().reload();
    useWidgetStore.getState().reload();
    useAuditStore.getState().reload();
    useAlertRulesStore.getState().reload();
    useNotificationStore.getState().reload();
  }, [token]);

  useEffect(() => { checkAuth(); }, [checkAuth]);
  useEffect(() => {
    if (authEnabled === false || token) fetchIntel();
  }, [authEnabled, fetchIntel, token]);

  if (authEnabled && !token) return <LoginScreen />;

  return (
    <>
      <Shell>
        <ViewRouter />
      </Shell>
      <IdleGuard />
    </>
  );
}
