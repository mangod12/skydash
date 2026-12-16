import { create } from 'zustand';
import { logProvenance } from './provenanceStore';
import { apiFetch } from '../utils/api';

import { API_BASE } from '../utils/runtimeConfig';

const API = API_BASE;
let intelRefreshGeneration = 0;
const entityUpdateGenerations = new Map();

function normalizeEpoch(value) {
  if (value == null) return value;
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return value;
  return numeric < 1000000000000 ? numeric * 1000 : numeric;
}

export function normalizeIntelEntity(entity) {
  return {
    threatLevel: 'none',
    confidence: 50,
    tags: [],
    properties: {},
    ...entity,
    firstSeen: normalizeEpoch(entity.firstSeen) ?? Date.now(),
    lastSeen: normalizeEpoch(entity.lastSeen) ?? Date.now(),
  };
}

export function normalizeIntelEvent(event) {
  return {
    severity: 'info',
    ...event,
    time: normalizeEpoch(event.time) ?? Date.now(),
  };
}

async function readJson(path) {
  const res = await apiFetch(`${API}${path}`);
  if (!res.ok) throw new Error(`Request failed: ${path}`);
  const json = await res.json();
  if (!json.success) throw new Error(json.error || `Request failed: ${path}`);
  return json.data;
}

function canPersistIntelChanges() {
  return typeof window !== 'undefined' && import.meta.env.MODE !== 'test';
}

// Demo entities — spread across San Francisco for visual impact
const SEED_ENTITIES = [
  {
    id: 'ent-001', type: 'vehicle', name: 'SUV-Black-4892',
    coordinates: [37.7780, -122.4160],
    properties: { vehicle_id: 'VH-4892', color: 'Black', make: 'Toyota Land Cruiser', speed: '0 km/h' },
    confidence: 82, source: 'ALPHA-1 Camera', firstSeen: Date.now() - 3600000, lastSeen: Date.now() - 120000,
    tags: ['suspicious', 'repeat-visitor'], threatLevel: 'medium',
  },
  {
    id: 'ent-002', type: 'person', name: 'TANGO-7',
    coordinates: [37.7730, -122.4220],
    properties: { description: 'Adult in dark jacket carrying a bag', height: '~182cm', movement: 'purposeful' },
    confidence: 65, source: 'CHARLIE-3 Camera', firstSeen: Date.now() - 1800000, lastSeen: Date.now() - 60000,
    tags: ['poi', 'needs-verification'], threatLevel: 'high',
  },
  {
    id: 'ent-003', type: 'building', name: 'Compound ECHO',
    coordinates: [37.7765, -122.4175],
    properties: { address: '451 Industrial Blvd', floors: 3, status: 'Active — Restricted Access', area: '2,400 sqm' },
    confidence: 95, source: 'GIS + Satellite', firstSeen: Date.now() - 86400000, lastSeen: Date.now(),
    tags: ['high-value-target', 'restricted'], threatLevel: 'critical',
  },
  {
    id: 'ent-004', type: 'device', name: 'RF-ANOMALY-5G',
    coordinates: [37.7758, -122.4168],
    properties: { frequency: '5.8 GHz', type: 'Unknown Transmitter', power: '+23 dBm', modulation: 'OFDM' },
    confidence: 71, source: 'BRAVO-2 SIGINT', firstSeen: Date.now() - 7200000, lastSeen: Date.now() - 300000,
    tags: ['electronic-warfare', 'anomalous'], threatLevel: 'medium',
  },
  {
    id: 'ent-005', type: 'event', name: 'Perimeter Breach — Sector 4',
    coordinates: [37.7795, -122.4140],
    properties: { zone: 'North Perimeter', sensor: 'LIDAR-Array-A3', duration: '14s' },
    confidence: 94, source: 'Perimeter Sensor Grid', firstSeen: Date.now() - 600000, lastSeen: Date.now() - 600000,
    tags: ['alert', 'security-breach', 'active'], threatLevel: 'critical',
  },
  {
    id: 'ent-006', type: 'vehicle', name: 'Sedan-White-7721',
    coordinates: [37.7710, -122.4240],
    properties: { vehicle_id: 'VH-7721', color: 'White', make: 'Honda Civic', occupants: '2' },
    confidence: 77, source: 'CHARLIE-3 Camera', firstSeen: Date.now() - 2400000, lastSeen: Date.now() - 900000,
    tags: ['tracked'], threatLevel: 'low',
  },
  {
    id: 'ent-007', type: 'person', name: 'FOXTROT-3',
    coordinates: [37.7800, -122.4130],
    properties: { description: 'Adult in red coat using a phone', behavior: 'loitering near gate' },
    confidence: 58, source: 'ALPHA-1 Camera', firstSeen: Date.now() - 900000, lastSeen: Date.now() - 180000,
    tags: ['poi'], threatLevel: 'low',
  },
  {
    id: 'ent-008', type: 'building', name: 'Logistics Hub DELTA',
    coordinates: [37.7720, -122.4190],
    properties: { address: '280 Cargo Way', floors: 1, status: 'Operational', vehicles_present: 4 },
    confidence: 88, source: 'GIS + Drone Overwatch', firstSeen: Date.now() - 172800000, lastSeen: Date.now(),
    tags: ['logistics', 'vehicle-depot'], threatLevel: 'medium',
  },
];

const SEED_RELATIONSHIPS = [
  { from: 'ent-001', to: 'ent-003', type: 'located_at', confidence: 88 },
  { from: 'ent-002', to: 'ent-003', type: 'traveled_to', confidence: 72 },
  { from: 'ent-002', to: 'ent-001', type: 'associated_with', confidence: 55 },
  { from: 'ent-004', to: 'ent-003', type: 'located_at', confidence: 80 },
  { from: 'ent-005', to: 'ent-003', type: 'located_at', confidence: 95 },
  { from: 'ent-006', to: 'ent-008', type: 'located_at', confidence: 70 },
  { from: 'ent-007', to: 'ent-005', type: 'associated_with', confidence: 40 },
  { from: 'ent-001', to: 'ent-008', type: 'traveled_to', confidence: 65 },
  { from: 'ent-002', to: 'ent-008', type: 'traveled_to', confidence: 48 },
];

const SEED_EVENTS = [
  { id: 'evt-001', time: Date.now() - 7200000, type: 'detection', description: 'ALPHA-1 deployed — orbit pattern established around Compound ECHO', entityId: 'ent-003', severity: 'info' },
  { id: 'evt-002', time: Date.now() - 5400000, type: 'detection', description: 'BRAVO-2 initiated grid search of northern sector', entityId: null, severity: 'info' },
  { id: 'evt-003', time: Date.now() - 3600000, type: 'detection', description: 'Vehicle SUV-Black-4892 detected entering operational zone', entityId: 'ent-001', severity: 'info' },
  { id: 'evt-004', time: Date.now() - 2700000, type: 'detection', description: 'Vehicle ID VH-4892 matched an internal scenario watchlist', entityId: 'ent-001', severity: 'warning' },
  { id: 'evt-005', time: Date.now() - 1800000, type: 'detection', description: 'Person TANGO-7 observed approaching Compound ECHO on foot', entityId: 'ent-002', severity: 'info' },
  { id: 'evt-006', time: Date.now() - 1200000, type: 'alert', description: 'RF anomaly detected — unknown 5.8GHz transmitter near compound', entityId: 'ent-004', severity: 'warning' },
  { id: 'evt-007', time: Date.now() - 600000, type: 'alert', description: 'CRITICAL: Perimeter breach Sector 4 — LIDAR array triggered', entityId: 'ent-005', severity: 'critical' },
  { id: 'evt-008', time: Date.now() - 480000, type: 'detection', description: 'CHARLIE-3 redirected to breach location for visual confirmation', entityId: 'ent-005', severity: 'info' },
  { id: 'evt-009', time: Date.now() - 300000, type: 'movement', description: 'SUV-Black-4892 repositioned 200m east toward logistics hub', entityId: 'ent-001', severity: 'warning' },
  { id: 'evt-010', time: Date.now() - 180000, type: 'detection', description: 'FOXTROT-3 identified loitering near north gate — low confidence', entityId: 'ent-007', severity: 'info' },
  { id: 'evt-011', time: Date.now() - 60000, type: 'alert', description: 'TANGO-7 entered Compound ECHO restricted zone — elevated threat', entityId: 'ent-002', severity: 'critical' },
];

let eventSeq = 0;

export const useIntelStore = create((set, get) => ({
  entities: SEED_ENTITIES,
  relationships: SEED_RELATIONSHIPS,
  events: SEED_EVENTS,
  selectedEntityId: null,
  comparedEntities: [null, null],
  filterThreat: null,
  filterType: null,
  filterTag: null,
  loading: false,
  lastSyncedAt: null,
  syncError: null,
  // True while the panels are still showing the built-in demo entities.
  showingSampleData: true,

  selectEntity: (id) => set({ selectedEntityId: id }),
  clearSelection: () => set({ selectedEntityId: null }),

  hydrateIntel: ({ entities, relationships, events }) => set((s) => {
    const normalizedEntities = Array.isArray(entities)
      ? entities.map(normalizeIntelEntity)
      : s.entities;
    const normalizedEvents = Array.isArray(events)
      ? events.map(normalizeIntelEvent)
      : s.events;

    return {
      entities: normalizedEntities,
      relationships: Array.isArray(relationships) ? relationships : s.relationships,
      events: normalizedEvents,
      selectedEntityId: normalizedEntities.some((entity) => entity.id === s.selectedEntityId)
        ? s.selectedEntityId
        : null,
      comparedEntities: s.comparedEntities.map((id) =>
        normalizedEntities.some((entity) => entity.id === id) ? id : null,
      ),
      lastSyncedAt: Date.now(),
      syncError: null,
      showingSampleData: false,
    };
  }),

  fetchIntel: async () => {
    const generation = ++intelRefreshGeneration;
    set({ loading: true, syncError: null });
    try {
      const [entitiesResult, graphResult, timelineResult] = await Promise.allSettled([
        readJson('/api/entities'),
        readJson('/api/entities/graph'),
        readJson('/api/timeline?limit=200'),
      ]);

      if (generation !== intelRefreshGeneration) return false;
      const entities = entitiesResult.status === 'fulfilled' && Array.isArray(entitiesResult.value)
        ? entitiesResult.value : null;
      const graphValue = graphResult.status === 'fulfilled' ? graphResult.value : null;
      const graph = Array.isArray(graphValue?.nodes) && Array.isArray(graphValue?.edges)
        ? graphValue : null;
      const events = timelineResult.status === 'fulfilled' && Array.isArray(timelineResult.value)
        ? timelineResult.value : null;

      if (!entities && !graph && !events) {
        throw new Error('Intel API unavailable');
      }

      const previousSync = get().lastSyncedAt;
      get().hydrateIntel({
        entities: graph?.nodes || entities,
        relationships: graph?.edges,
        events,
      });
      // A graph snapshot includes both entities and relationships, so it can
      // replace a failed redundant entity-list request. Timeline is independent.
      if (!graph || !events) {
        set({ syncError: 'Intel sync incomplete', lastSyncedAt: previousSync });
        return false;
      }
      return true;
    } catch (error) {
      if (generation !== intelRefreshGeneration) return false;
      set({ syncError: error.message || 'Intel sync failed' });
      return false;
    } finally {
      if (generation === intelRefreshGeneration) set({ loading: false });
    }
  },

  setComparedEntity: (slot, id) => set((s) => {
    const next = [...s.comparedEntities];
    next[slot] = id;
    return { comparedEntities: next };
  }),
  clearComparison: () => set({ comparedEntities: [null, null] }),

  setFilterThreat: (level) => set({ filterThreat: level }),
  setFilterType: (type) => set({ filterType: type }),
  setFilterTag: (tag) => set({ filterTag: tag }),

  getSelectedEntity: () => {
    const state = get();
    return state.entities.find((e) => e.id === state.selectedEntityId) ?? null;
  },

  getFilteredEntities: () => {
    const { entities, filterThreat, filterType } = get();
    return entities.filter((e) => {
      if (filterThreat && e.threatLevel !== filterThreat) return false;
      if (filterType && e.type !== filterType) return false;
      return true;
    });
  },

  getEntityRelationships: (entityId) => {
    const { relationships } = get();
    return relationships.filter((r) => r.from === entityId || r.to === entityId);
  },

  getEntityEvents: (entityId) => {
    const { events } = get();
    return events.filter((e) => e.entityId === entityId).sort((a, b) => b.time - a.time);
  },

  updateEntity: (id, updates) => {
    const generation = Symbol();
    entityUpdateGenerations.set(id, generation);
    const current = () => entityUpdateGenerations.get(id) === generation;
    const detail = Object.keys(updates).map((k) => `${k} changed`).join(', ');
    logProvenance(id, 'updated', detail, 'analyst');
    set((s) => ({
      entities: s.entities.map((e) => (e.id === id ? { ...e, ...updates } : e)),
    }));
    if (!canPersistIntelChanges()) {
      entityUpdateGenerations.delete(id);
      return;
    }
    return apiFetch(`${API}/api/entities/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updates),
    })
      .then((res) => {
        if (!res.ok) throw new Error(`Entity update failed (HTTP ${res.status})`);
        return res.json();
      })
      .then((json) => {
        if (!current()) return;
        const saved = json?.data;
        if (json?.success !== true || !saved || typeof saved !== 'object'
            || Array.isArray(saved) || saved.id !== id) {
          throw new Error('Entity update was not saved');
        }
        set((s) => ({
          entities: s.entities.map((e) =>
            e.id === id ? normalizeIntelEntity(json.data) : e,
          ),
          syncError: null,
        }));
      })
      .catch((error) => {
        if (current()) set({ syncError: error.message || 'Entity update failed' });
      })
      .finally(() => {
        if (current()) entityUpdateGenerations.delete(id);
      });
  },

  deleteEntity: (id) => {
    entityUpdateGenerations.delete(id);
    set((s) => ({
      entities: s.entities.filter((e) => e.id !== id),
      relationships: s.relationships.filter((r) => r.from !== id && r.to !== id),
      events: s.events.filter((e) => e.entityId !== id),
      selectedEntityId: s.selectedEntityId === id ? null : s.selectedEntityId,
    }));
    if (!canPersistIntelChanges()) return;
    apiFetch(`${API}/api/entities/${id}`, { method: 'DELETE' })
      .then((res) => {
        if (!res.ok && res.status !== 404) throw new Error('Entity delete failed');
      })
      .catch((error) => set({ syncError: error.message || 'Entity delete failed' }));
  },

  addEntity: (entity) => {
    const newId = entity.id || `ent-${Date.now()}`;
    const newEntity = normalizeIntelEntity({ ...entity, id: newId });
    logProvenance(newId, 'created', `Entity ${newEntity.name || newId} created`, 'analyst');
    set((s) => ({
      entities: [...s.entities.filter((e) => e.id !== newId), newEntity],
    }));
    return newEntity;
  },

  addRelationship: (rel) => set((s) => ({
    relationships: [...s.relationships, rel],
  })),

  addEvent: (event) => set((s) => ({
    events: [...s.events, normalizeIntelEvent({ ...event, id: `evt-${Date.now()}-${++eventSeq}`, time: Date.now() })],
  })),
}));
