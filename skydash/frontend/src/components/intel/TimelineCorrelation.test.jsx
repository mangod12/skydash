// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, cleanup, fireEvent } from '@testing-library/react';

const lanes = [];
vi.mock('./CorrelationLane', () => ({
  default: (p) => { lanes.push(p); return <g data-testid={`lane-${p.entity.id}`} />; },
}));
vi.mock('./CorrelationControls', () => ({
  MAX_ENTITIES: 2,
  CorrelationHeader: (p) => (
      <div>
        <span data-testid="corr-count">{p.correlationCount}</span>
        <span data-testid="zoom">{p.zoom}</span>
        <button onClick={() => p.onZoom(1)}>zoom-in</button>
        <button onClick={() => p.onZoom(-1)}>zoom-out</button>
        <button onClick={() => p.toggleEntity('c')}>toggle-c</button>
        <button onClick={() => p.toggleEntity('a')}>toggle-a</button>
      </div>
  ),
  EventTooltip: () => <div data-testid="tip" />,
}));

import TimelineCorrelation from './TimelineCorrelation';
import { useIntelStore } from '../../stores/intelStore';

const T0 = Date.UTC(2026, 0, 1, 12, 0, 0);
const ent = (id) => ({ id, name: id, type: 'person' });
const evt = (id, entityId, min) => ({ id, entityId, time: T0 + min * 60000, type: 'seen' });

beforeEach(() => {
  lanes.length = 0;
  globalThis.ResizeObserver = class { observe() {} disconnect() {} };
  useIntelStore.setState({
    entities: [ent('a'), ent('b'), ent('c')],
    events: [evt('1', 'a', 0), evt('2', 'b', 2), evt('3', 'c', 3)],
  });
});
afterEach(cleanup);

describe('TimelineCorrelation', () => {
  it('shows only the first MAX_ENTITIES entities as lanes', () => {
    const { queryByTestId } = render(<TimelineCorrelation />);
    expect(queryByTestId('lane-a')).not.toBeNull();
    expect(queryByTestId('lane-b')).not.toBeNull();
    expect(queryByTestId('lane-c')).toBeNull();
  });

  it('refuses to select more than the maximum, but allows swapping after a deselect', () => {
    const { getByText, queryByTestId } = render(<TimelineCorrelation />);
    fireEvent.click(getByText('toggle-c'));
    expect(queryByTestId('lane-c')).toBeNull();
    fireEvent.click(getByText('toggle-a'));
    expect(queryByTestId('lane-a')).toBeNull();
    fireEvent.click(getByText('toggle-c'));
    expect(queryByTestId('lane-c')).not.toBeNull();
  });

  it('counts correlations only among selected entities', () => {
    const { getByTestId, getByText } = render(<TimelineCorrelation />);
    const before = Number(getByTestId('corr-count').textContent);
    expect(before).toBeGreaterThanOrEqual(1);
    fireEvent.click(getByText('toggle-a'));
    expect(Number(getByTestId('corr-count').textContent)).toBeLessThan(before);
  });

  it('clamps zoom between 1 and 8', () => {
    const { getByText, getByTestId } = render(<TimelineCorrelation />);
    fireEvent.click(getByText('zoom-out'));
    expect(getByTestId('zoom').textContent).toBe('1');
    for (let i = 0; i < 30; i++) fireEvent.click(getByText('zoom-in'));
    expect(getByTestId('zoom').textContent).toBe('8');
  });

  it('only zooms on wheel with ctrl or meta held', () => {
    const { container, getByTestId } = render(<TimelineCorrelation />);
    const area = container.querySelector('.cursor-grab');
    fireEvent.wheel(area, { deltaY: -100 });
    expect(getByTestId('zoom').textContent).toBe('1');
    fireEvent.wheel(area, { deltaY: -100, ctrlKey: true });
    expect(Number(getByTestId('zoom').textContent)).toBeCloseTo(1.3);
  });

  it('pans the svg while dragging and stops on mouseup', () => {
    const { container } = render(<TimelineCorrelation />);
    const area = container.querySelector('.cursor-grab');
    const svg = container.querySelector('svg');
    fireEvent.mouseDown(area, { button: 0, clientX: 100 });
    fireEvent.mouseMove(window, { clientX: 140 });
    expect(svg.style.transform).toBe('translateX(40px)');
    fireEvent.mouseUp(window);
    fireEvent.mouseMove(window, { clientX: 300 });
    expect(svg.style.transform).toBe('translateX(40px)');
  });

  it('ignores non-primary mouse buttons for panning', () => {
    const { container } = render(<TimelineCorrelation />);
    const area = container.querySelector('.cursor-grab');
    const svg = container.querySelector('svg');
    fireEvent.mouseDown(area, { button: 2, clientX: 100 });
    fireEvent.mouseMove(window, { clientX: 160 });
    expect(svg.style.transform).toBe('translateX(0px)');
  });
});
