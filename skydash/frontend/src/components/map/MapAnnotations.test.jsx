// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, cleanup, fireEvent } from '@testing-library/react';

const h = vi.hoisted(() => ({ removeAnnotation: vi.fn(), annotations: [] }));

vi.mock('react-leaflet', () => ({
  Marker: ({ position, icon, eventHandlers }) => (
    <div data-testid="marker" data-pos={JSON.stringify(position)} data-html={icon.html}
      onContextMenu={(e) => eventHandlers.contextmenu({ originalEvent: e })} />
  ),
  Polyline: ({ positions, eventHandlers }) => (
    <div data-testid="polyline" data-pos={JSON.stringify(positions)}
      onContextMenu={(e) => eventHandlers?.contextmenu({ originalEvent: e })} />
  ),
  Circle: ({ center, radius, eventHandlers }) => (
    <div data-testid="circle" data-center={JSON.stringify(center)} data-radius={radius}
      onContextMenu={(e) => eventHandlers.contextmenu({ originalEvent: e })} />
  ),
}));
vi.mock('leaflet', () => ({ default: { divIcon: (o) => o } }));
vi.mock('./AnnotationHandler', () => ({ default: () => <div data-testid="handler" /> }));
vi.mock('../../stores/mapStore', () => ({
  useMapStore: (sel) => sel({ annotations: h.annotations, removeAnnotation: h.removeAnnotation }),
}));

import MapAnnotations from './MapAnnotations';

beforeEach(() => { h.removeAnnotation.mockClear(); h.annotations = []; });
afterEach(cleanup);

describe('MapAnnotations', () => {
  it('always renders the handler, even with no annotations', () => {
    const { getByTestId, queryAllByTestId } = render(<MapAnnotations />);
    expect(getByTestId('handler')).toBeTruthy();
    expect(queryAllByTestId('marker')).toHaveLength(0);
  });

  it('renders text and pin markers with labels in the icon html', () => {
    h.annotations = [
      { id: 't', type: 'text', label: 'Hello', positions: [[1, 2]] },
      { id: 'p', type: 'pin', label: 3, positions: [[4, 5]] },
    ];
    const { getAllByTestId } = render(<MapAnnotations />);
    const m = getAllByTestId('marker');
    expect(m).toHaveLength(2);
    expect(m[0].dataset.html).toContain('Hello');
    expect(m[0].dataset.pos).toBe('[1,2]');
    expect(m[1].dataset.html).toContain('>3<');
  });

  it('escapes markup in labels', () => {
    h.annotations = [{ id: 't', type: 'text', label: '<img src=x onerror=alert(1)>', positions: [[0, 0]] }];
    const { getByTestId } = render(<MapAnnotations />);
    expect(getByTestId('marker').dataset.html).not.toContain('<img');
  });

  it('renders an arrow as a line plus a three-point head ending at the tip', () => {
    h.annotations = [{ id: 'a', type: 'arrow', positions: [[0, 0], [1, 1]] }];
    const { getAllByTestId } = render(<MapAnnotations />);
    const lines = getAllByTestId('polyline');
    expect(lines).toHaveLength(2);
    const head = JSON.parse(lines[1].dataset.pos);
    expect(head).toHaveLength(3);
    expect(head[1]).toEqual([1, 1]);
  });

  it('renders a circle with its radius', () => {
    h.annotations = [{ id: 'c', type: 'circle', positions: [[7, 8]], radius: 250 }];
    const { getByTestId } = render(<MapAnnotations />);
    expect(getByTestId('circle').dataset.radius).toBe('250');
    expect(getByTestId('circle').dataset.center).toBe('[7,8]');
  });

  it('skips unknown annotation types', () => {
    h.annotations = [{ id: 'x', type: 'weird', positions: [[0, 0]] }];
    const { queryAllByTestId } = render(<MapAnnotations />);
    expect(queryAllByTestId('marker')).toHaveLength(0);
    expect(queryAllByTestId('circle')).toHaveLength(0);
  });

  it('removes the right annotation on context menu', () => {
    h.annotations = [
      { id: 'one', type: 'pin', label: 1, positions: [[0, 0]] },
      { id: 'two', type: 'circle', positions: [[0, 0]], radius: 5 },
    ];
    const { getAllByTestId, getByTestId } = render(<MapAnnotations />);
    fireEvent.contextMenu(getByTestId('circle'));
    expect(h.removeAnnotation).toHaveBeenCalledWith('two');
    fireEvent.contextMenu(getAllByTestId('marker')[0]);
    expect(h.removeAnnotation).toHaveBeenCalledWith('one');
  });
});
