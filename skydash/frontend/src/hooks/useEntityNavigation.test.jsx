// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { renderHook, cleanup } from '@testing-library/react';

const h = vi.hoisted(() => ({ setActiveView: vi.fn(), selectEntity: vi.fn(), flyTo: vi.fn() }));
vi.mock('../stores/uiStore', () => ({ useUIStore: (sel) => sel({ setActiveView: h.setActiveView }) }));
vi.mock('../stores/intelStore', () => ({ useIntelStore: (sel) => sel({ selectEntity: h.selectEntity }) }));
vi.mock('../stores/mapStore', () => ({ useMapStore: (sel) => sel({ flyTo: h.flyTo }) }));

import { useEntityNavigation } from './useEntityNavigation';

beforeEach(() => Object.values(h).forEach((f) => f.mockReset()));
afterEach(cleanup);
const nav = () => renderHook(() => useEntityNavigation()).result.current;

describe('useEntityNavigation', () => {
  it('flyToEntity selects, zooms to 16 and switches to the map', () => {
    nav().flyToEntity({ id: 'e1', coordinates: [1, 2] });
    expect(h.selectEntity).toHaveBeenCalledWith('e1');
    expect(h.flyTo).toHaveBeenCalledWith([1, 2], 16);
    expect(h.setActiveView).toHaveBeenCalledWith('map');
  });

  it('flyToEntity only selects an entity without coordinates', () => {
    nav().flyToEntity({ id: 'e2' });
    expect(h.selectEntity).toHaveBeenCalledWith('e2');
    expect(h.flyTo).not.toHaveBeenCalled();
    expect(h.setActiveView).not.toHaveBeenCalled();
  });

  it('flyToCoordinates ignores missing coordinates', () => {
    const { flyToCoordinates } = nav();
    flyToCoordinates(null);
    expect(h.flyTo).not.toHaveBeenCalled();
    flyToCoordinates([3, 4]);
    expect(h.flyTo).toHaveBeenCalledWith([3, 4], 16);
    expect(h.setActiveView).toHaveBeenCalledWith('map');
  });

  it('showEntityDetail selects and opens the intel view', () => {
    nav().showEntityDetail('e3');
    expect(h.selectEntity).toHaveBeenCalledWith('e3');
    expect(h.setActiveView).toHaveBeenCalledWith('intel');
  });
});
