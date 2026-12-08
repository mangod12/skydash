// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, cleanup, fireEvent } from '@testing-library/react';
import { useEffect, useRef } from 'react';
import useGraphSimulation from './useGraphSimulation';

afterEach(cleanup);

const entities = [
  { id: 'a', name: 'Alpha', type: 'person' },
  { id: 'b', name: 'A very long entity name', type: 'vehicle' },
  { id: 'c', name: 'Gamma', type: 'mystery' },
];
const edges = [
  { source: 'a', target: 'b', type: 'owns', confidence: 90 },
  { source: 'b', target: 'c', type: 'weird', confidence: 20 },
  { source: 'a', target: 'ghost', type: 'owns', confidence: 50 },
];

function baseProps(over = {}) {
  return {
    entities, edges,
    degree: new Map([['a', 1], ['b', 2]]),
    betweenness: new Map([['b', 0.9]]),
    communities: new Map([['a', 0], ['b', 1], ['c', 7]]),
    hoveredId: null,
    highlightedEdges: new Set(),
    pathSelection: [],
    layout: 'force',
    onHover: vi.fn(), onHoverEnd: vi.fn(), onClick: vi.fn(), onDblClick: vi.fn(),
    ...over,
  };
}

const holder = { simRef: null };
function Harness(props) {
  const svgRef = useRef(null);
  const simRef = useGraphSimulation({ svgRef, ...props });
  useEffect(() => { holder.simRef = simRef; });
  return <svg ref={svgRef} data-testid="svg" />;
}

const mount = (over) => {
  const props = baseProps(over);
  const r = render(<Harness {...props} />);
  return { props, svg: r.container.querySelector('svg'), ...r };
};

describe('useGraphSimulation', () => {
  it('draws one node group per entity and drops edges to unknown nodes', () => {
    const { svg } = mount();
    expect(svg.querySelectorAll('.node-group')).toHaveLength(3);
    expect(svg.querySelectorAll('.link-path')).toHaveLength(2);
  });

  it('labels nodes with the type letter and truncated names', () => {
    const { svg } = mount();
    const icons = [...svg.querySelectorAll('.icon-letter')].map((n) => n.textContent);
    expect(icons).toEqual(['P', 'V', '?']);
    const labels = [...svg.querySelectorAll('.node-label')].map((n) => n.textContent);
    expect(labels).toContain('Alpha');
    expect(labels).toContain('A very long ...');
  });

  it('sizes nodes by degree', () => {
    const { svg } = mount();
    const r = [...svg.querySelectorAll('.main-circle')].map((c) => Number(c.getAttribute('r')));
    expect(r).toEqual([20, 30, 10]);
  });

  it('styles edges by type, confidence and dash for low confidence', () => {
    const { svg } = mount();
    const [e1, e2] = svg.querySelectorAll('.link-path');
    expect(e1.getAttribute('stroke')).toBe('#10b981');
    expect(e1.getAttribute('stroke-dasharray')).toBe('none');
    expect(e2.getAttribute('stroke')).toBe('#3f3f46');
    expect(e2.getAttribute('stroke-dasharray')).toBe('4 4');
  });

  it('highlights chosen edges and path nodes', () => {
    const { svg } = mount({ highlightedEdges: new Set(['a-b']), pathSelection: ['a'] });
    const [e1] = svg.querySelectorAll('.link-path');
    expect(e1.getAttribute('stroke')).toBe('#22d3ee');
    expect(e1.getAttribute('stroke-width')).toBe('3.5');
    const rings = svg.querySelectorAll('.glow-ring');
    expect(rings[0].getAttribute('stroke')).toBe('#22d3ee');
    expect(rings[1].getAttribute('stroke')).toBe('transparent');
  });

  it('fades unrelated nodes while hovering', () => {
    const { svg } = mount({ hoveredId: 'a' });
    const op = [...svg.querySelectorAll('.main-circle')].map((c) => c.getAttribute('fill-opacity'));
    // a hovered, b connected, c unrelated
    expect(op).toEqual(['0.3', '0.3', '0.08']);
  });

  it('falls back to grey when communities are not computed', () => {
    const { svg } = mount({ communities: null });
    expect(svg.querySelector('.main-circle').getAttribute('fill')).toBe('#71717a');
  });

  it('wires hover, click and double-click handlers with the node id', () => {
    const { svg, props } = mount();
    const node = svg.querySelectorAll('.node-group')[1];
    fireEvent.mouseEnter(node);
    expect(props.onHover).toHaveBeenCalledWith('b');
    fireEvent.mouseLeave(node);
    expect(props.onHoverEnd).toHaveBeenCalled();
    fireEvent.click(node);
    expect(props.onClick.mock.calls[0][1]).toBe('b');
    fireEvent.doubleClick(node);
    expect(props.onDblClick.mock.calls[0][1]).toBe('b');
  });

  it('does not mutate the caller\'s edges, so a re-render keeps every edge', () => {
    const props = baseProps();
    const { rerender, container } = render(<Harness {...props} />);
    expect(props.edges[0].source).toBe('a');
    rerender(<Harness {...props} hoveredId="a" />);
    expect(container.querySelectorAll('.link-path')).toHaveLength(2);
    expect(props.edges[0].source).toBe('a');
  });

  it('clears the svg when there are no entities', () => {
    const { svg } = mount({ entities: [] });
    expect(svg.children).toHaveLength(0);
  });

  it('exposes the simulation and stops it on unmount', () => {
    const { unmount } = mount();
    const sim = holder.simRef.current;
    expect(sim.nodes()).toHaveLength(3);
    const stop = vi.spyOn(sim, 'stop');
    unmount();
    expect(stop).toHaveBeenCalled();
  });

  it('adds a radial force only for the radial layout', () => {
    mount({ layout: 'radial' });
    expect(holder.simRef.current.force('radial')).toBeTruthy();
    cleanup();
    mount({ layout: 'force' });
    expect(holder.simRef.current.force('radial')).toBeUndefined();
  });

  it('rebuilds without duplicating nodes when entities change', () => {
    const props = baseProps();
    const { rerender, container } = render(<Harness {...props} />);
    rerender(<Harness {...props} entities={entities.slice(0, 2)} />);
    expect(container.querySelectorAll('.node-group')).toHaveLength(2);
    expect(container.querySelectorAll('.graph-root')).toHaveLength(1);
  });
});
