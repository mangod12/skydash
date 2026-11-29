// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';

const h = vi.hoisted(() => ({ handlers: {} }));
vi.mock('react-leaflet', () => ({
  useMapEvents: (ev) => { h.handlers = ev; },
  Polyline: ({ eventHandlers, positions }) => (
    <div data-testid="polyline" data-n={positions.length} onContextMenu={(e) => eventHandlers?.contextmenu?.({ originalEvent: e })} />
  ),
  CircleMarker: ({ children }) => <div data-testid="marker">{children}</div>,
  Tooltip: ({ children }) => <span>{children}</span>,
}));

import BearingTool from './BearingTool';
import { useMapStore } from '../../stores/mapStore';

const add = vi.fn(), remove = vi.fn();
const line = { id: 'l1', start: { lat: 10, lng: 20 }, end: { lat: 11, lng: 20 } };
const setStore = (bearingLines = []) => useMapStore.setState({ bearingLines, addBearingLine: add, removeBearingLine: remove });

beforeEach(() => { add.mockReset(); remove.mockReset(); setStore(); });
afterEach(cleanup);

const click = (lat, lng) => h.handlers.click({ latlng: { lat, lng } });

describe('BearingTool', () => {
  it('renders nothing when inactive with no lines', () => {
    const { container } = render(<BearingTool active={false} pendingPoint={null} onSetPending={() => {}} />);
    expect(container.firstChild).toBeNull();
  });

  it('first click sets the pending point, second adds a line and clears it', () => {
    const onSet = vi.fn();
    const { rerender } = render(<BearingTool active pendingPoint={null} onSetPending={onSet} />);
    click(1, 2);
    expect(onSet).toHaveBeenCalledWith({ lat: 1, lng: 2 });
    expect(add).not.toHaveBeenCalled();
    rerender(<BearingTool active pendingPoint={{ lat: 1, lng: 2 }} onSetPending={onSet} />);
    click(3, 4);
    expect(add).toHaveBeenCalledWith({ start: { lat: 1, lng: 2 }, end: { lat: 3, lng: 4 } });
    expect(onSet).toHaveBeenLastCalledWith(null);
  });

  it('ignores clicks when inactive', () => {
    const onSet = vi.fn();
    render(<BearingTool active={false} pendingPoint={null} onSetPending={onSet} />);
    click(1, 2);
    expect(onSet).not.toHaveBeenCalled();
  });

  it('does not add a sixth line', () => {
    setStore(Array.from({ length: 5 }, (_, i) => ({ ...line, id: `l${i}` })));
    render(<BearingTool active pendingPoint={{ lat: 1, lng: 2 }} onSetPending={() => {}} />);
    click(3, 4);
    expect(add).not.toHaveBeenCalled();
  });

  it('shows a START marker for the pending point', () => {
    render(<BearingTool active pendingPoint={{ lat: 1, lng: 2 }} onSetPending={() => {}} />);
    expect(screen.getByText('START')).toBeTruthy();
  });

  it('draws existing lines with coordinates, bearing and distance, even when inactive', () => {
    setStore([line]);
    render(<BearingTool active={false} pendingPoint={null} onSetPending={() => {}} />);
    expect(screen.getByText('10.0000, 20.0000')).toBeTruthy();
    expect(screen.getByText('11.0000, 20.0000')).toBeTruthy();
    expect(screen.getByText(/^0\.0\u00B0 \| 11\d(\.\d+)? ?km$/i)).toBeTruthy();
    expect(screen.getAllByTestId('polyline')).toHaveLength(2);
  });

  it('right-clicking a line removes it', () => {
    setStore([line]);
    render(<BearingTool active pendingPoint={null} onSetPending={() => {}} />);
    fireEvent.contextMenu(screen.getAllByTestId('polyline')[0]);
    expect(remove).toHaveBeenCalledWith('l1');
  });
});
