// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from 'vitest';

const KEY = 'skydash_widgets';

async function load() {
  vi.resetModules();
  return (await import('./widgetStore')).useWidgetStore;
}

beforeEach(() => { localStorage.clear(); });

describe('widgetStore', () => {
  it('starts with the default layout', async () => {
    const store = await load();
    const { widgets, editMode } = store.getState();
    expect(widgets).toHaveLength(11);
    expect(editMode).toBe(false);
    expect(new Set(widgets.map((w) => w.id)).size).toBe(widgets.length);
  });

  it('toggles edit mode', async () => {
    const store = await load();
    store.getState().toggleEditMode();
    expect(store.getState().editMode).toBe(true);
  });

  it('adds a widget below the lowest one and persists it', async () => {
    const store = await load();
    const maxY = Math.max(...store.getState().widgets.map((w) => w.y + w.h));
    store.getState().addWidget('clock', { tz: 'UTC' });
    const added = store.getState().widgets.at(-1);
    expect(added).toMatchObject({ type: 'clock', x: 1, y: maxY + 1, w: 4, h: 3, config: { tz: 'UTC' } });
    expect(JSON.parse(localStorage.getItem(KEY)).widgets.at(-1).id).toBe(added.id);
  });

  it('gives every added widget a unique id', async () => {
    const store = await load();
    store.getState().addWidget('feed');
    store.getState().addWidget('feed');
    const ids = store.getState().widgets.map((w) => w.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('removes and moves widgets', async () => {
    const store = await load();
    store.getState().moveWidget('w-map-1', 5, 9);
    expect(store.getState().widgets.find((w) => w.id === 'w-map-1')).toMatchObject({ x: 5, y: 9 });
    store.getState().removeWidget('w-map-1');
    expect(store.getState().widgets.find((w) => w.id === 'w-map-1')).toBeUndefined();
    expect(JSON.parse(localStorage.getItem(KEY)).widgets.some((w) => w.id === 'w-map-1')).toBe(false);
  });

  it('clamps resize to 2..12 wide and 2..8 high', async () => {
    const store = await load();
    const get = () => store.getState().widgets.find((w) => w.id === 'w-map-1');
    store.getState().resizeWidget('w-map-1', 99, 99);
    expect(get()).toMatchObject({ w: 12, h: 8 });
    store.getState().resizeWidget('w-map-1', 0, -3);
    expect(get()).toMatchObject({ w: 2, h: 2 });
  });

  it('ignores non-finite resize values instead of storing NaN', async () => {
    const store = await load();
    store.getState().resizeWidget('w-map-1', 5, 5);
    store.getState().resizeWidget('w-map-1', NaN, undefined);
    expect(store.getState().widgets.find((w) => w.id === 'w-map-1')).toMatchObject({ w: 5, h: 5 });
  });

  it('resets to the default layout', async () => {
    const store = await load();
    store.getState().removeWidget('w-map-1');
    store.getState().resetLayout();
    expect(store.getState().widgets).toHaveLength(11);
    expect(JSON.parse(localStorage.getItem(KEY)).widgets).toHaveLength(11);
  });

  it('restores a saved layout of the current version', async () => {
    const saved = [{ id: 'w-x', type: 'clock', x: 1, y: 1, w: 2, h: 2, config: {} }];
    localStorage.setItem(KEY, JSON.stringify({ version: 1, widgets: saved }));
    const store = await load();
    expect(store.getState().widgets).toEqual(saved);
  });

  it.each([
    ['corrupt json', '{nope'],
    ['wrong version', JSON.stringify({ version: 0, widgets: [] })],
    ['widgets not an array', JSON.stringify({ version: 1, widgets: { a: 1 } })],
    ['malformed widget', JSON.stringify({ version: 1, widgets: [{ id: 'x' }] })],
    ['null payload', 'null'],
    ['duplicate ids', JSON.stringify({ version: 1, widgets: [
      { id: 'd', type: 'clock', x: 1, y: 1, w: 2, h: 2, config: {} }, { id: 'd', type: 'feed', x: 3, y: 1, w: 2, h: 2, config: {} }] })],
    ['non-object config', JSON.stringify({ version: 1, widgets: [{ id: 'c', type: 'clock', x: 1, y: 1, w: 2, h: 2, config: 'bad' }] })],
  ])('falls back to defaults for %s', async (_n, raw) => {
    localStorage.setItem(KEY, raw);
    const store = await load();
    expect(store.getState().widgets).toHaveLength(11);
    expect(() => store.getState().addWidget('clock')).not.toThrow();
  });
});
