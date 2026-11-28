import { describe, it, expect, vi, beforeEach } from 'vitest';

const { downloadFile } = vi.hoisted(() => ({ downloadFile: vi.fn() }));
vi.mock('../utils/exportGenerators', () => ({
  generateGeoJSON: () => 'geo', generateCSV: () => 'csv', generateKML: () => 'kml', downloadFile,
}));

import {
  COMMANDS, COMMAND_NAMES, findEntity, handleHelp, handleStatus, handleEntity, handleFly,
  handleAlert, handleExport, handleTheme, handleDrone, handleEntities, handleMissions, handleGoto,
} from './consoleHandlers';
import { useIntelStore } from '../stores/intelStore';
import { useTelemetryStore } from '../stores/telemetryStore';
import { useMapStore } from '../stores/mapStore';
import { useUIStore } from '../stores/uiStore';
import { useMissionStore } from '../stores/missionStore';

const flyTo = vi.fn();
const setActiveView = vi.fn();
const setTheme = vi.fn();
const selectEntity = vi.fn();
const addNotification = vi.fn();
vi.mock('../stores/notificationStore', () => ({
  default: Object.assign(() => ({}), { getState: () => ({ unreadCount: 3, addNotification }) }),
}));

const alpha = { id: 'ent-1', name: 'Alpha Truck', type: 'vehicle', threatLevel: 'high', confidence: 80, source: 'SIGINT', tags: ['red'], coordinates: [12.9, 77.6], properties: { colour: 'blue' } };
const bravo = { id: 'ent-2', name: 'Bravo', type: 'person', threatLevel: 'weird', confidence: 40, source: 'HUMINT' };

beforeEach(() => {
  [flyTo, setActiveView, setTheme, selectEntity, addNotification, downloadFile].forEach((f) => f.mockClear());
  useIntelStore.setState({
    entities: [alpha, bravo], relationships: [{ from: 'ent-1', to: 'ent-2', type: 'seen_with' }],
    selectEntity, getEntityRelationships: (id) => [{ from: 'ent-1', to: 'ent-2', type: 'seen_with' }].filter((r) => r.from === id || r.to === id),
  });
  useTelemetryStore.setState({ isConnected: true, fleet: [], data: null, latency: 42 });
  useMapStore.setState({ flyTo });
  useUIStore.setState({ setActiveView, setTheme, theme: 'midnight' });
  useMissionStore.setState({ missions: [] });
});

describe('console handlers', () => {
  it('command table and names stay in sync, and help lists every command', () => {
    expect(COMMAND_NAMES).toEqual(COMMANDS.map((c) => c.name));
    const help = handleHelp().join('\n');
    COMMANDS.forEach((c) => expect(help).toContain(c.desc));
  });

  it('findEntity prefers exact name or id over a partial match', () => {
    const list = [{ id: 'a1', name: 'Alpha Truck' }, { id: 'a2', name: 'Alpha' }];
    expect(findEntity(list, ' alpha ').id).toBe('a2');
    expect(findEntity(list, 'A1').id).toBe('a1');
    expect(findEntity(list, 'truck').id).toBe('a1');
    expect(findEntity(list, 'zzz')).toBeUndefined();
  });

  it('status reports connection, counts and N/A with no telemetry', () => {
    const s = handleStatus().join('\n');
    expect(s).toContain('ONLINE');
    expect(s).toContain('42ms');
    expect(s).toContain('0 active');
    expect(s).toContain('Active Drone: N/A');
    expect(s).toContain('2 tracked');
    expect(s).toContain('3 unread');
    expect(s).toContain('MIDNIGHT');
  });

  it('status uses live telemetry when present', () => {
    useTelemetryStore.setState({ data: { drone_id: 'D1', altitude: 55.55, battery_voltage: 11.1 } });
    const s = handleStatus().join('\n');
    expect(s).toContain('1 active');
    expect(s).toContain('D1');
    expect(s).toContain('55.5m');
  });

  it('entity prints details, properties and relationship direction', () => {
    const out = handleEntity('alpha').join('\n');
    expect(out).toContain('ENTITY: Alpha Truck');
    expect(out).toContain('Threat:     HIGH');
    expect(out).toContain('12.900000, 77.600000');
    expect(out).toContain('colour');
    expect(out).toContain('--> SEEN_WITH Bravo');
    expect(handleEntity('bravo').join('\n')).toContain('<-- SEEN_WITH Alpha Truck');
    expect(handleEntity('bravo').join('\n')).toContain('Threat:     NONE');
  });

  it('entity validates input', () => {
    expect(handleEntity('  ')[0]).toContain('Usage');
    expect(handleEntity('nobody')[0]).toContain('Entity not found: "nobody"');
  });

  it('fly navigates the map, switches view and selects the entity', () => {
    expect(handleFly('alpha')[0]).toContain('Flying to Alpha Truck [12.9000, 77.6000]');
    expect(flyTo).toHaveBeenCalledWith([12.9, 77.6], 17);
    expect(setActiveView).toHaveBeenCalledWith('map');
    expect(selectEntity).toHaveBeenCalledWith('ent-1');
  });

  it('fly refuses entities without coordinates and unknown names', () => {
    expect(handleFly('bravo')[0]).toContain('has no coordinates');
    expect(handleFly('')[0]).toContain('Usage');
    expect(handleFly('zzz')[0]).toContain('not found');
    expect(flyTo).not.toHaveBeenCalled();
  });

  it('alert creates a trimmed warning notification', () => {
    expect(handleAlert('  gate open ')[0]).toBe('  Alert created: gate open');
    expect(addNotification).toHaveBeenCalledWith(expect.objectContaining({ message: 'gate open', severity: 'warning' }));
    expect(handleAlert('')[0]).toContain('Usage');
  });

  it('export downloads in each format and rejects others', () => {
    expect(handleExport('CSV')[0]).toBe('  Exported 2 entities as CSV');
    expect(downloadFile).toHaveBeenLastCalledWith('csv', expect.stringMatching(/^skydash-\d{8}-\d{4}\.csv$/), 'text/csv');
    handleExport('geojson');
    expect(downloadFile).toHaveBeenLastCalledWith('geo', expect.stringMatching(/\.geojson$/), 'application/geo+json');
    handleExport('kml');
    expect(downloadFile).toHaveBeenLastCalledWith('kml', expect.stringMatching(/\.kml$/), expect.any(String));
    downloadFile.mockClear();
    expect(handleExport('pdf')[0]).toContain('Usage: export <geojson|csv|kml>');
    expect(downloadFile).not.toHaveBeenCalled();
  });

  it('theme switches only to known themes', () => {
    expect(handleTheme('Arctic')[0]).toBe('  Theme switched to ARCTIC');
    expect(setTheme).toHaveBeenCalledWith('arctic');
    setTheme.mockClear();
    expect(handleTheme('neon')).toEqual(['  Usage: theme <midnight|tactical|arctic>', '  Current: midnight']);
    expect(setTheme).not.toHaveBeenCalled();
  });

  it('drone validates arguments and acknowledges the simulated command', () => {
    expect(handleDrone('d1')[0]).toContain('Usage');
    expect(handleDrone('d1 dance')[0]).toContain('Unknown drone command');
    const out = handleDrone('d1 RTL');
    expect(out[0]).toBe('  CMD >> D1: RTL');
    expect(out[2]).toContain('[SIM]');
  });

  it('entities and missions list rows or an empty message', () => {
    expect(handleEntities().join('\n')).toContain('TRACKED ENTITIES (2)');
    useIntelStore.setState({ entities: [] });
    expect(handleEntities()).toEqual(['  No entities tracked']);
    expect(handleMissions()).toEqual(['  No missions loaded']);
    useMissionStore.setState({ missions: [{ id: 7, name: 'Op', status: 'active' }, { id: 8 }] });
    const m = handleMissions().join('\n');
    expect(m).toContain('ACTIVE');
    expect(m).toContain('Unnamed');
    expect(m).toContain('DRAFT');
  });

  it('goto navigates only to known views', () => {
    expect(handleGoto('Intel')[0]).toBe('  Navigated to INTEL');
    expect(setActiveView).toHaveBeenCalledWith('intel');
    setActiveView.mockClear();
    expect(handleGoto('nope')[0]).toContain('Usage: goto');
    expect(setActiveView).not.toHaveBeenCalled();
  });
});
