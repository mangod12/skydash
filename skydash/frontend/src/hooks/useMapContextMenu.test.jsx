// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { renderHook, cleanup } from '@testing-library/react';

const h = vi.hoisted(() => ({ addAnnotation: vi.fn(), addEntity: vi.fn(), annotations: [] }));
vi.mock('../stores/mapStore', () => ({
  useMapStore: (sel) => sel({ addAnnotation: h.addAnnotation, annotations: h.annotations }),
}));
vi.mock('../stores/intelStore', () => ({
  useIntelStore: (sel) => sel({ addEntity: h.addEntity }),
}));

import useMapContextMenu from './useMapContextMenu';

const open = (opts = {}) => {
  const show = vi.fn();
  const { result } = renderHook(() => useMapContextMenu({ show, ...opts }));
  const preventDefault = vi.fn();
  result.current({ latlng: { lat: 10.5, lng: 20.25 }, originalEvent: { clientX: 7, clientY: 9, preventDefault } });
  const [x, y, items] = show.mock.calls[0];
  return { x, y, items, preventDefault };
};
const find = (items, label) => items.find((i) => i.label === label);

beforeEach(() => {
  h.addAnnotation.mockReset();
  h.addEntity.mockReset();
  h.annotations = [];
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe('useMapContextMenu', () => {
  it('shows the menu at the click position and prevents the native menu', () => {
    const { x, y, items, preventDefault } = open();
    expect([x, y]).toEqual([7, 9]);
    expect(preventDefault).toHaveBeenCalled();
    expect(items.filter((i) => !i.separator).map((i) => i.label)).toEqual([
      'Drop Pin Here', 'Add Text Label', 'Measure From Here', 'Search Radius (500m)',
      'Copy Coordinates', 'Create Entity Here',
    ]);
    expect(items.some((i) => i.separator)).toBe(true);
  });

  it('numbers the dropped pin after existing pins only', () => {
    h.annotations = [{ type: 'pin' }, { type: 'text' }, { type: 'pin' }];
    find(open().items, 'Drop Pin Here').action();
    expect(h.addAnnotation).toHaveBeenCalledWith({ type: 'pin', positions: [[10.5, 20.25]], label: '3' });
  });

  it('adds a text label, and ignores a cancelled or empty prompt', () => {
    const prompt = vi.spyOn(window, 'prompt');
    const { items } = open();
    prompt.mockReturnValueOnce(null);
    find(items, 'Add Text Label').action();
    prompt.mockReturnValueOnce('');
    find(items, 'Add Text Label').action();
    expect(h.addAnnotation).not.toHaveBeenCalled();
    prompt.mockReturnValueOnce('Checkpoint');
    find(items, 'Add Text Label').action();
    expect(h.addAnnotation).toHaveBeenCalledWith({ type: 'text', positions: [[10.5, 20.25]], label: 'Checkpoint' });
  });

  it('passes coordinates to measure and search callbacks, and tolerates their absence', () => {
    const onMeasureFrom = vi.fn();
    const onSearchRadius = vi.fn();
    const { items } = open({ onMeasureFrom, onSearchRadius });
    find(items, 'Measure From Here').action();
    find(items, 'Search Radius (500m)').action();
    expect(onMeasureFrom).toHaveBeenCalledWith({ lat: 10.5, lng: 20.25 });
    expect(onSearchRadius).toHaveBeenCalledWith({ lat: 10.5, lng: 20.25 });
    const bare = open().items;
    expect(() => find(bare, 'Measure From Here').action()).not.toThrow();
  });

  it('copies coordinates to the clipboard', () => {
    const writeText = vi.fn();
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    find(open().items, 'Copy Coordinates').action();
    expect(writeText).toHaveBeenCalledTimes(1);
    expect(writeText.mock.calls[0][0]).toContain('10.5');
  });

  it('creates an entity only when a name is given', () => {
    const prompt = vi.spyOn(window, 'prompt');
    const { items } = open();
    prompt.mockReturnValueOnce(null);
    find(items, 'Create Entity Here').action();
    expect(h.addEntity).not.toHaveBeenCalled();
    prompt.mockReturnValueOnce('Contact');
    find(items, 'Create Entity Here').action();
    expect(h.addEntity).toHaveBeenCalledWith(expect.objectContaining({
      type: 'event', name: 'Contact', coordinates: [10.5, 20.25], source: 'Manual Pin', tags: ['user-created'],
    }));
  });

  it('falls back to 0,0 and event client coords without latlng', () => {
    const show = vi.fn();
    const { result } = renderHook(() => useMapContextMenu({ show }));
    result.current({ clientX: 3, clientY: 4 });
    expect(show.mock.calls[0].slice(0, 2)).toEqual([3, 4]);
    find(show.mock.calls[0][2], 'Drop Pin Here').action();
    expect(h.addAnnotation.mock.calls[0][0].positions).toEqual([[0, 0]]);
  });
});
