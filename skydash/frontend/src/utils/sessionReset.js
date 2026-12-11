import { useIntelStore } from '../stores/intelStore';
import { useMissionStore } from '../stores/missionStore';
import { useTelemetryStore } from '../stores/telemetryStore';
import { useActivityStore } from '../stores/activityStore';
import useNotificationStore from '../stores/notificationStore';
import { useMapStore } from '../stores/mapStore';

// Everything a signed-in session pulls in. Left in memory after a sign-out,
// the next person to sign in on the same tab would see the previous user's
// intel until a refetch landed.
const SESSION_STORES = [
  useIntelStore,
  useMissionStore,
  useTelemetryStore,
  useActivityStore,
  useNotificationStore,
  useMapStore,
];

/** Put the session stores back to their starting state after a sign-out. */
export function resetSessionData() {
  for (const store of SESSION_STORES) {
    if (typeof store.getInitialState !== 'function') continue;
    store.setState(store.getInitialState(), true);
  }
}

export default resetSessionData;
