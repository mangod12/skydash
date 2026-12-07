// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, cleanup, fireEvent } from '@testing-library/react';

const h = vi.hoisted(() => ({ entities: [], selectEntity: vi.fn(), clickHandler: null }));

vi.mock('react-leaflet', () => ({
  useMapEvents: (handlers) => { h.clickHandler = handlers.click; return null; },
  Circle: ({ center, radius }) => <div data-testid="circle" data-center={JSON.stringify(center)} data-radius={radius} />,
  CircleMarker: ({ center }) => <div data-testid="dot" data-center={JSON.stringify(center)} />,
}));
vi.mock('framer-motion', () => ({
  motion: { div: ({ children, className }) => <div className={className}>{children}</div> },
  AnimatePresence: ({ children }) => <>{children}</>,
}));
vi.mock('../../stores/intelStore', () => ({
  useIntelStore: (sel) => sel({ entities: h.entities, selectEntity: h.selectEntity }),
}));

import SpatialSearchPanel, { SpatialSearchMapHandler, SpatialSearchOverlay } from './SpatialSearch';

const center = { lat: 28.6, lng: 77.2 };
// ~111 m per 0.001 deg latitude
const ents = [
  { id: 'far', name: 'Far', coordinates: [28.62, 77.2], threatLevel: 'low' },
  { id: 'near', name: 'Near', coordinates: [28.601, 77.2], threatLevel: 'high' },
  { id: 'nocoord', name: 'NoCoord', threatLevel: 'low' },
];
const props = (o = {}) => ({
  active: true, center, radius: 5000, onRadiusChange: vi.fn(), onClose: vi.fn(), onHighlight: vi.fn(), ...o,
});

beforeEach(() => { h.entities = ents; h.selectEntity.mockClear(); });
afterEach(cleanup);

describe('SpatialSearchMapHandler', () => {
  it('sets the center on click only while active', () => {
    const onSetCenter = vi.fn();
    const { rerender } = render(<SpatialSearchMapHandler active onSetCenter={onSetCenter} />);
    h.clickHandler({ latlng: { lat: 1, lng: 2 } });
    expect(onSetCenter).toHaveBeenCalledWith({ lat: 1, lng: 2 });
    onSetCenter.mockClear();
    rerender(<SpatialSearchMapHandler active={false} onSetCenter={onSetCenter} />);
    h.clickHandler({ latlng: { lat: 1, lng: 2 } });
    expect(onSetCenter).not.toHaveBeenCalled();
  });
});

describe('SpatialSearchOverlay', () => {
  it('renders nothing without a center', () => {
    const { queryByTestId } = render(<SpatialSearchOverlay center={null} radius={100} />);
    expect(queryByTestId('circle')).toBeNull();
  });

  it('renders a circle and a center dot', () => {
    const { getByTestId } = render(<SpatialSearchOverlay center={center} radius={750} />);
    expect(getByTestId('circle').dataset.radius).toBe('750');
    expect(getByTestId('dot').dataset.center).toBe('[28.6,77.2]');
  });
});

describe('SpatialSearchPanel', () => {
  it('renders nothing when inactive', () => {
    const { container } = render(<SpatialSearchPanel {...props({ active: false })} />);
    expect(container.textContent).toBe('');
  });

  it('prompts for a center when none is set', () => {
    const { container } = render(<SpatialSearchPanel {...props({ center: null })} />);
    expect(container.textContent).toContain('CLICK MAP TO SET CENTER');
    expect(container.textContent).not.toContain('FOUND');
  });

  it('lists entities in range sorted by distance and skips ones without coordinates', () => {
    const { getAllByRole, container } = render(<SpatialSearchPanel {...props()} />);
    const rows = getAllByRole('button').filter((b) => !b.getAttribute('aria-label'));
    expect(rows).toHaveLength(2);
    expect(rows[0].textContent).toContain('Near');
    expect(rows[1].textContent).toContain('Far');
    expect(container.textContent).toContain('2 ENTITIES FOUND');
  });

  it('filters by radius and shows the empty state', () => {
    const { container } = render(<SpatialSearchPanel {...props({ radius: 100 })} />);
    expect(container.textContent).toContain('NO ENTITIES IN RANGE');
    expect(container.textContent).toContain('0 ENTITIES FOUND');
  });

  it('uses singular in the footer for one result', () => {
    const { container } = render(<SpatialSearchPanel {...props({ radius: 500 })} />);
    expect(container.textContent).toContain('1 ENTITY FOUND');
  });

  it('formats the radius label in metres and kilometres', () => {
    const a = render(<SpatialSearchPanel {...props({ radius: 500 })} />);
    expect(a.container.textContent).toContain('500m');
    cleanup();
    const b = render(<SpatialSearchPanel {...props({ radius: 2500 })} />);
    expect(b.container.textContent).toContain('2.5km');
  });

  it('selects an entity and reports hover highlights', () => {
    const p = props();
    const { getAllByRole } = render(<SpatialSearchPanel {...p} />);
    const row = getAllByRole('button').find((b) => b.textContent.includes('Near'));
    fireEvent.mouseEnter(row);
    expect(p.onHighlight).toHaveBeenLastCalledWith('near');
    fireEvent.mouseLeave(row);
    expect(p.onHighlight).toHaveBeenLastCalledWith(null);
    fireEvent.click(row);
    expect(h.selectEntity).toHaveBeenCalledWith('near');
  });

  it('wires the radius slider and close button', () => {
    const p = props();
    const { getByLabelText } = render(<SpatialSearchPanel {...p} />);
    fireEvent.change(getByLabelText('Search radius'), { target: { value: '1200' } });
    expect(p.onRadiusChange).toHaveBeenCalledWith(1200);
    fireEvent.click(getByLabelText('Close spatial search'));
    expect(p.onClose).toHaveBeenCalled();
  });
});
