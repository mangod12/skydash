// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent, act } from '@testing-library/react';

const sim = vi.hoisted(() => ({ props: null, restart: vi.fn(), alpha: vi.fn() }));
vi.mock('../../hooks/useGraphSimulation', () => ({
  default: (props) => {
    sim.props = props;
    return { current: { alpha: (a) => { sim.alpha(a); return { restart: sim.restart }; } } };
  },
}));

import LinkGraph from './LinkGraph';
import { useIntelStore } from '../../stores/intelStore';

const ent = (id, over = {}) => ({ id, name: `N-${id}`, type: 'person', coordinates: [0, 0], ...over });
const clickEvt = (shiftKey = false) => ({ shiftKey });

const setStore = (entities, relationships, selectEntity = vi.fn()) => {
  useIntelStore.setState({ entities, relationships, selectEntity });
  return selectEntity;
};

beforeEach(() => { sim.props = null; sim.restart.mockClear(); sim.alpha.mockClear(); });
afterEach(cleanup);

describe('LinkGraph', () => {
  it('normalises relationship field variants into edges', () => {
    setStore([ent('a'), ent('b'), ent('c')], [
      { from: 'a', to: 'b', type: 'owns', confidence: 80 },
      { source: 'b', target: 'c', type: 'owns' },
      { from_entity: 'a', to_entity: 'c', type: 'owns', confidence: 0 },
    ]);
    render(<LinkGraph />);
    expect(sim.props.edges).toEqual([
      { source: 'a', target: 'b', type: 'owns', confidence: 80 },
      { source: 'b', target: 'c', type: 'owns', confidence: 50 },
      { source: 'a', target: 'c', type: 'owns', confidence: 0 },
    ]);
  });

  it('drops relationships that point at unknown entities', () => {
    setStore([ent('a'), ent('b')], [
      { from: 'a', to: 'b', type: 'owns' },
      { from: 'a', to: 'ghost', type: 'owns' },
    ]);
    render(<LinkGraph />);
    expect(sim.props.edges).toHaveLength(1);
  });

  it('derives nearby fallback links to high-threat hubs when no relationship is valid', () => {
    setStore([
      ent('hub', { threatLevel: 'critical', coordinates: [0, 0] }),
      ent('near', { coordinates: [0, 1], type: 'vehicle' }),
      ent('far', { coordinates: [0, 50] }),
    ], []);
    render(<LinkGraph />);
    const edges = sim.props.edges;
    expect(edges.length).toBe(2);
    expect(edges.every((e) => e.target === 'hub')).toBe(true);
    expect(edges.find((e) => e.source === 'near').type).toBe('traveled_to');
    expect(edges.find((e) => e.source === 'far').type).toBe('associated_with');
    expect(edges.every((e) => e.confidence >= 45 && e.confidence <= 90)).toBe(true);
  });

  it('has no fallback edges without a high-threat hub', () => {
    setStore([ent('a'), ent('b')], []);
    render(<LinkGraph />);
    expect(sim.props.edges).toEqual([]);
  });

  it('plain click selects the entity and clears any path selection', () => {
    const select = setStore([ent('a'), ent('b')], [{ from: 'a', to: 'b', type: 'owns' }]);
    render(<LinkGraph />);
    act(() => sim.props.onClick(clickEvt(true), 'a'));
    expect(sim.props.pathSelection).toEqual(['a']);
    act(() => sim.props.onClick(clickEvt(false), 'b'));
    expect(select).toHaveBeenCalledWith('b');
    expect(sim.props.pathSelection).toEqual([]);
  });

  it('shift-clicking two nodes highlights the path edges in both directions', () => {
    setStore([ent('a'), ent('b'), ent('c')], [
      { from: 'a', to: 'b', type: 'owns' }, { from: 'b', to: 'c', type: 'owns' },
    ]);
    render(<LinkGraph />);
    act(() => sim.props.onClick(clickEvt(true), 'a'));
    act(() => sim.props.onClick(clickEvt(true), 'c'));
    const he = sim.props.highlightedEdges;
    ['a-b', 'b-a', 'b-c', 'c-b'].forEach((k) => expect(he.has(k)).toBe(true));
    expect(he.has('a-c')).toBe(false);
  });

  it('a third shift-click starts a new path selection', () => {
    setStore([ent('a'), ent('b'), ent('c')], [{ from: 'a', to: 'b', type: 'owns' }]);
    render(<LinkGraph />);
    ['a', 'b', 'c'].forEach((id) => act(() => sim.props.onClick(clickEvt(true), id)));
    expect(sim.props.pathSelection).toEqual(['c']);
    expect(sim.props.highlightedEdges.size).toBe(0);
  });

  it('double-click focuses a 2-hop neighbourhood and toggles back', () => {
    setStore(
      [ent('a'), ent('b'), ent('c'), ent('d'), ent('z')],
      [{ from: 'a', to: 'b', type: 'owns' }, { from: 'b', to: 'c', type: 'owns' }, { from: 'c', to: 'd', type: 'owns' }],
    );
    render(<LinkGraph />);
    act(() => sim.props.onDblClick(null, 'a'));
    expect(sim.props.entities.map((e) => e.id).sort()).toEqual(['a', 'b', 'c']);
    expect(screen.queryByText(/Dbl-click: 2-hop focus/)).toBeNull();
    act(() => sim.props.onDblClick(null, 'a'));
    expect(sim.props.entities).toHaveLength(5);
    expect(screen.getByText(/Dbl-click: 2-hop focus/)).toBeTruthy();
  });

  it('Escape clears focus and path selection', () => {
    setStore([ent('a'), ent('b'), ent('z')], [{ from: 'a', to: 'b', type: 'owns' }]);
    render(<LinkGraph />);
    act(() => sim.props.onDblClick(null, 'a'));
    act(() => sim.props.onClick(clickEvt(true), 'a'));
    expect(sim.props.entities.length).toBe(2);
    act(() => { fireEvent.keyDown(window, { key: 'Escape' }); });
    expect(sim.props.entities.length).toBe(3);
    expect(sim.props.pathSelection).toEqual([]);
  });

  it('tracks hover and clears it', () => {
    setStore([ent('a')], []);
    render(<LinkGraph />);
    act(() => sim.props.onHover('a'));
    expect(sim.props.hoveredId).toBe('a');
    act(() => sim.props.onHoverEnd());
    expect(sim.props.hoveredId).toBeNull();
  });

  it('only computes communities when toggled on', () => {
    setStore([ent('a'), ent('b')], [{ from: 'a', to: 'b', type: 'owns' }]);
    render(<LinkGraph />);
    expect(sim.props.communities).toBeNull();
    const toggle = screen.getAllByRole('button').find((b) => /communit/i.test(b.textContent + (b.title || '') + (b.getAttribute('aria-label') || '')));
    fireEvent.click(toggle);
    expect(sim.props.communities).not.toBeNull();
  });

  it('switches layout from the toolbar', () => {
    setStore([ent('a')], []);
    render(<LinkGraph />);
    expect(sim.props.layout).toBe('force');
    fireEvent.click(screen.getByTitle('RADIAL'));
    expect(sim.props.layout).toBe('radial');
  });

  it('renders the relationship legend', () => {
    setStore([ent('a')], []);
    render(<LinkGraph />);
    expect(screen.getByText('LINK ANALYSIS')).toBeTruthy();
    expect(screen.getByText('communicates with')).toBeTruthy();
  });
});
