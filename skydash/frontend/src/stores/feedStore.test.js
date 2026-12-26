import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { useFeedStore } from './feedStore';
import { useIntelStore } from './intelStore';

const item = (id, severity = 'info') => ({ id, severity });

beforeEach(() => {
  vi.useFakeTimers();
  useFeedStore.getState().stopSimulation();
  useFeedStore.setState({ items: [], pending: [], isPaused: false, filter: 'all' });
  useIntelStore.setState({ entities: [] });
});
afterEach(() => {
  useFeedStore.getState().stopSimulation();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('feedStore', () => {
  it('adds newest first and caps at 100 items', () => {
    const s = useFeedStore.getState();
    for (let i = 0; i < 105; i++) s.addItem(item(`i${i}`));
    const { items } = useFeedStore.getState();
    expect(items).toHaveLength(100);
    expect(items[0].id).toBe('i104');
    expect(items[99].id).toBe('i5');
  });

  it('filters by severity and returns all for "all"', () => {
    const s = useFeedStore.getState();
    s.addItem(item('a', 'critical'));
    s.addItem(item('b', 'info'));
    expect(useFeedStore.getState().getFiltered()).toHaveLength(2);
    s.setFilter('critical');
    expect(useFeedStore.getState().getFiltered().map((i) => i.id)).toEqual(['a']);
  });

  it('clears items', () => {
    useFeedStore.getState().addItem(item('a'));
    useFeedStore.getState().clear();
    expect(useFeedStore.getState().items).toEqual([]);
  });

  it('simulation emits generated items every 3 to 8 seconds', () => {
    useFeedStore.getState().startSimulation();
    vi.advanceTimersByTime(2900);
    expect(useFeedStore.getState().items).toHaveLength(0);
    vi.advanceTimersByTime(60000);
    const { items } = useFeedStore.getState();
    expect(items.length).toBeGreaterThanOrEqual(7);
    expect(items.length).toBeLessThanOrEqual(20);
    expect(items[0]).toEqual(expect.objectContaining({
      id: expect.stringMatching(/^feed-/), category: expect.any(String), title: expect.any(String),
    }));
  });

  it('links items to entities that exist once a real snapshot is loaded', () => {
    useIntelStore.setState({ entities: [{ id: 'api-9', name: 'Loaded Asset' }] });
    vi.spyOn(Math, 'random').mockReturnValue(0.9); // hasEntity, and the only id
    useFeedStore.getState().startSimulation();
    vi.advanceTimersByTime(8100);
    const { items } = useFeedStore.getState();
    expect(items).toHaveLength(1);
    expect(items[0].entityId).toBe('api-9');
  });

  it('falls back to the seeded ids while the store is empty', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.9);
    useFeedStore.getState().startSimulation();
    vi.advanceTimersByTime(8100);
    expect(useFeedStore.getState().items[0].entityId).toBe('ent-008');
  });

  it('does not start a second timer when started twice', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.99); // longest delay (~8s) so only one tick fits
    useFeedStore.getState().startSimulation();
    useFeedStore.getState().startSimulation();
    vi.advanceTimersByTime(8100);
    expect(useFeedStore.getState().items).toHaveLength(1);
  });

  it('stopSimulation stops new items and allows restart', () => {
    useFeedStore.getState().startSimulation();
    useFeedStore.getState().stopSimulation();
    vi.advanceTimersByTime(30000);
    expect(useFeedStore.getState().items).toHaveLength(0);
    useFeedStore.getState().startSimulation();
    vi.advanceTimersByTime(8100);
    expect(useFeedStore.getState().items.length).toBeGreaterThan(0);
  });

  it('holds items that arrive while paused and shows them on resume', () => {
    const s = useFeedStore.getState();
    s.addItem(item('before'));
    s.pause();
    s.addItem(item('held-1'));
    s.addItem(item('held-2'));
    expect(useFeedStore.getState().items.map((i) => i.id)).toEqual(['before']);
    expect(useFeedStore.getState().pending.map((i) => i.id)).toEqual(['held-2', 'held-1']);
    s.resume();
    const after = useFeedStore.getState();
    expect(after.items.map((i) => i.id)).toEqual(['held-2', 'held-1', 'before']);
    expect(after.pending).toEqual([]);
  });

  it('clears held items along with the list', () => {
    const s = useFeedStore.getState();
    s.pause();
    s.addItem(item('held'));
    s.clear();
    expect(useFeedStore.getState().pending).toEqual([]);
    s.resume();
    expect(useFeedStore.getState().items).toEqual([]);
  });

  it('pause stops the simulated feed from growing and resume restarts it', () => {
    useFeedStore.getState().startSimulation();
    useFeedStore.getState().pause();
    vi.advanceTimersByTime(30000);
    expect(useFeedStore.getState().items).toHaveLength(0);
    useFeedStore.getState().resume();
    vi.advanceTimersByTime(8100);
    expect(useFeedStore.getState().items.length).toBeGreaterThan(0);
  });
});
