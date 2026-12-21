import { useIntelStore } from '../stores/intelStore';
import { useMissionStore } from '../stores/missionStore';
import { useTelemetryStore } from '../stores/telemetryStore';
import { useActivityStore } from '../stores/activityStore';
import useNotificationStore from '../stores/notificationStore';
import { useAuditStore } from '../stores/auditStore';
import { useMapStore } from '../stores/mapStore';
import { useFeedStore } from '../stores/feedStore';
import { useProvenanceStore } from '../stores/provenanceStore';

// Everything a signed-in session pulls in. Left in memory after a sign-out,
// the next person to sign in on the same tab would see the previous user's
// intel until a refetch landed.
const SESSION_STORES = [
  useIntelStore,
  useMissionStore,
  useTelemetryStore,
  useActivityStore,
  useMapStore,
  // The feed holds the events (and anything held while paused) from this
  // session, and provenance is the trail analysts wrote against its entities.
  useFeedStore,
  useProvenanceStore,
];

/** Put the session stores back to their starting state after a sign-out. */
export function resetSessionData() {
  for (const store of SESSION_STORES) {
    if (typeof store.getInitialState !== 'function') continue;
    store.setState(store.getInitialState(), true);
  }
  // These two keep a saved copy per account, so a sign-out only clears what is
  // in memory and leaves the account's stored trail for its next sign-in.
  useNotificationStore.getState().reset();
  useAuditStore.setState({ entries: [] });
}

export default resetSessionData;
