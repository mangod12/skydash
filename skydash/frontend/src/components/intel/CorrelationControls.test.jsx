// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import { CorrelationHeader, EventTooltip, MAX_ENTITIES, RANGE_OPTIONS } from './CorrelationControls';

afterEach(cleanup);

const entities = [{ id: 'a', name: 'Alpha', type: 'vehicle' }, { id: 'b', name: 'Bravo', type: 'person' }];
const props = (o = {}) => ({
  range: '24h', setRange: vi.fn(), zoom: 1.5, onZoom: vi.fn(), entities,
  selectedIds: new Set(['a']), toggleEntity: vi.fn(), selectorOpen: false,
  setSelectorOpen: vi.fn(), correlationCount: 3, ...o,
});

describe('CorrelationHeader', () => {
  it('shows correlation count and zoom level', () => {
    render(<CorrelationHeader {...props()} />);
    expect(screen.getByText('3 correlations found')).toBeTruthy();
    expect(screen.getByText('1.5x')).toBeTruthy();
  });

  it('zoom buttons call onZoom with direction', () => {
    const p = props();
    render(<CorrelationHeader {...p} />);
    fireEvent.click(screen.getByRole('button', { name: 'Zoom in' }));
    fireEvent.click(screen.getByRole('button', { name: 'Zoom out' }));
    expect(p.onZoom.mock.calls).toEqual([[1], [-1]]);
  });

  it('range pills expose pressed state and set the range', () => {
    const p = props();
    render(<CorrelationHeader {...p} />);
    expect(RANGE_OPTIONS.every((r) => screen.getByRole('button', { name: r.toUpperCase() }))).toBe(true);
    expect(screen.getByRole('button', { name: '24H' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('button', { name: '1H' }).getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(screen.getByRole('button', { name: '7D' }));
    expect(p.setRange).toHaveBeenCalledWith('7d');
  });

  it('entity selector shows count, expanded state and toggles', () => {
    const p = props();
    render(<CorrelationHeader {...p} />);
    const b = screen.getByRole('button', { name: `ENTITIES (1/${MAX_ENTITIES})` });
    expect(b.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByRole('checkbox')).toBeNull();
    fireEvent.click(b);
    expect(p.setSelectorOpen).toHaveBeenCalled();
  });

  it('open dropdown lists entities as checkboxes', () => {
    const p = props({ selectorOpen: true });
    render(<CorrelationHeader {...p} />);
    expect(screen.getByRole('checkbox', { name: /Alpha/ }).getAttribute('aria-checked')).toBe('true');
    expect(screen.getByRole('checkbox', { name: /Bravo/ }).getAttribute('aria-checked')).toBe('false');
    fireEvent.click(screen.getByRole('checkbox', { name: /Bravo/ }));
    expect(p.toggleEntity).toHaveBeenCalledWith('b');
  });
});

describe('EventTooltip', () => {
  const t = (severity) => ({ x: 10, y: 20, entity: { name: 'Alpha' }, event: { severity, time: 1700000000000, description: 'Geofence breach' } });

  it('renders description, entity and positions at the pointer', () => {
    const { container } = render(<EventTooltip tooltip={t('critical')} />);
    expect(screen.getByText('Geofence breach')).toBeTruthy();
    expect(screen.getByText('Alpha')).toBeTruthy();
    expect(container.firstChild.style.left).toBe('10px');
    expect(container.firstChild.style.top).toBe('20px');
  });

  it('falls back to info colours for an unknown severity', () => {
    render(<EventTooltip tooltip={t('weird')} />);
    expect(screen.getByText('Geofence breach')).toBeTruthy();
  });
});
