// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, cleanup } from '@testing-library/react';

const h = vi.hoisted(() => ({
  canEdit: true,
  selectEntity: vi.fn(), deleteEntity: vi.fn(), setComparedEntity: vi.fn(),
  flyTo: vi.fn(), setActiveView: vi.fn(), addEntityToMission: vi.fn(), getActiveMission: vi.fn(),
}));

vi.mock('../stores/intelStore', () => ({ useIntelStore: (sel) => sel(h) }));
vi.mock('../stores/mapStore', () => ({ useMapStore: (sel) => sel(h) }));
vi.mock('../stores/uiStore', () => ({ useUIStore: (sel) => sel(h) }));
vi.mock('../stores/missionStore', () => ({ useMissionStore: (sel) => sel(h) }));
vi.mock('./useCan', () => ({ useCan: () => h.canEdit }));

import useEntityContextMenu from './useEntityContextMenu';

const entity = {
  id: 'e1', name: 'Blue Van', type: 'vehicle', threatLevel: 'high', confidence: 80,
  source: 'sensor', coordinates: [37.5, -122.25], properties: { plate: 'ABC' },
};

function open(ent = entity) {
  const show = vi.fn();
  const { result } = renderHook(() => useEntityContextMenu(show));
  result.current(10, 20, ent);
  const [x, y, items] = show.mock.calls[0];
  return { x, y, items, byLabel: (l) => items.find((i) => i.label === l) };
}

beforeEach(() => {
  h.canEdit = true;
  Object.values(h).forEach((v) => typeof v === 'function' && v.mockReset?.());
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe('useEntityContextMenu', () => {
  it('shows the menu at the given position with all actions', () => {
    const { x, y, items } = open();
    expect([x, y]).toEqual([10, 20]);
    expect(items.filter((i) => i.label).map((i) => i.label)).toEqual([
      'View Detail', 'Fly to Map', 'Add to Mission', 'Create Relationship',
      'Compare with...', 'Copy Coordinates', 'Export Dossier', 'Delete Entity',
    ]);
    expect(items.filter((i) => i.separator)).toHaveLength(2);
  });

  it('View Detail selects the entity and opens intel', () => {
    open().byLabel('View Detail').action();
    expect(h.selectEntity).toHaveBeenCalledWith('e1');
    expect(h.setActiveView).toHaveBeenCalledWith('intel');
  });

  it('Fly to Map flies to coordinates; without coordinates it only switches view', () => {
    open().byLabel('Fly to Map').action();
    expect(h.flyTo).toHaveBeenCalledWith([37.5, -122.25], 17);
    expect(h.setActiveView).toHaveBeenCalledWith('map');
    h.flyTo.mockClear();
    open({ ...entity, coordinates: null }).byLabel('Fly to Map').action();
    expect(h.flyTo).not.toHaveBeenCalled();
  });

  it('Add to Mission uses the active mission, or alerts when there is none', () => {
    h.getActiveMission.mockReturnValue({ id: 'm1' });
    open().byLabel('Add to Mission').action();
    expect(h.addEntityToMission).toHaveBeenCalledWith('m1', 'e1');
    const alert = vi.spyOn(window, 'alert').mockImplementation(() => {});
    h.getActiveMission.mockReturnValue(null);
    h.addEntityToMission.mockClear();
    open().byLabel('Add to Mission').action();
    expect(h.addEntityToMission).not.toHaveBeenCalled();
    expect(alert).toHaveBeenCalled();
  });

  it('Compare sets slot 0 and opens intel', () => {
    open().byLabel('Compare with...').action();
    expect(h.setComparedEntity).toHaveBeenCalledWith(0, 'e1');
    expect(h.setActiveView).toHaveBeenCalledWith('intel');
  });

  it('Copy Coordinates writes decimal coordinates and is disabled without them', () => {
    const writeText = vi.fn();
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    const item = open().byLabel('Copy Coordinates');
    expect(item.disabled).toBe(false);
    item.action();
    expect(writeText).toHaveBeenCalledTimes(1);
    expect(writeText.mock.calls[0][0]).toContain('37.5');
    expect(open({ ...entity, coordinates: null }).byLabel('Copy Coordinates').disabled).toBe(true);
  });

  it('Export Dossier downloads a text file named after the entity', async () => {
    let blob;
    URL.createObjectURL = vi.fn((b) => { blob = b; return 'blob:x'; });
    URL.revokeObjectURL = vi.fn();
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function () {
      expect(this.download).toBe('Blue_Van_dossier.txt');
    });
    open().byLabel('Export Dossier').action();
    expect(click).toHaveBeenCalledTimes(1);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:x');
    const text = await new Promise((resolve) => {
      const r = new FileReader();
      r.onload = () => resolve(r.result);
      r.readAsText(blob);
    });
    expect(text).toContain('ENTITY DOSSIER: Blue Van');
    expect(text).toContain('Confidence: 80%');
    expect(text).toContain('plate: ABC');
  });

  it('Delete Entity only deletes after confirmation', () => {
    const confirm = vi.spyOn(window, 'confirm');
    confirm.mockReturnValueOnce(false);
    open().byLabel('Delete Entity').action();
    expect(h.deleteEntity).not.toHaveBeenCalled();
    confirm.mockReturnValueOnce(true);
    open().byLabel('Delete Entity').action();
    expect(h.deleteEntity).toHaveBeenCalledWith('e1');
  });

  it('disables Add to Mission and Delete Entity below the analyst role', () => {
    h.canEdit = false;
    const m = open();
    expect(m.byLabel('Add to Mission').disabled).toBe(true);
    expect(m.byLabel('Delete Entity').disabled).toBe(true);
    expect(m.byLabel('View Detail').disabled).toBeFalsy();
  });

  it('leaves them enabled for analysts', () => {
    const m = open();
    expect(m.byLabel('Add to Mission').disabled).toBe(false);
    expect(m.byLabel('Delete Entity').disabled).toBe(false);
  });
});
