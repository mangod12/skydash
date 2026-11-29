// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import React from 'react';

vi.mock('framer-motion', () => ({
  motion: { button: React.forwardRef(({ initial: _i, animate: _a, ...p }, r) => <button ref={r} {...p} />) },
}));

import EntityCard from './EntityCard';
import { useIntelStore } from '../../stores/intelStore';

const base = { id: 'e1', name: 'Alpha Truck', type: 'vehicle', threatLevel: 'high', confidence: 82 };

beforeEach(() => useIntelStore.setState({ events: [] }));
afterEach(cleanup);

describe('EntityCard', () => {
  it('shows name, type, confidence and a labelled threat dot', () => {
    render(<EntityCard entity={base} />);
    expect(screen.getByText('Alpha Truck')).toBeTruthy();
    expect(screen.getByText(/VEHICLE/)).toBeTruthy();
    expect(screen.getByText(/82% conf/)).toBeTruthy();
    expect(screen.getByRole('img', { name: 'Threat: high' })).toBeTruthy();
  });

  it('falls back safely for unknown type and missing threat', () => {
    render(<EntityCard entity={{ id: 'z', name: 'Odd', type: 'mystery', confidence: 10 }} />);
    expect(screen.getByRole('img', { name: 'Threat: none' }).className).toContain('bg-zinc-700');
  });

  it('click and context menu call through with coordinates', () => {
    const onClick = vi.fn(), onContextMenu = vi.fn();
    render(<EntityCard entity={base} onClick={onClick} onContextMenu={onContextMenu} />);
    const b = screen.getByRole('button');
    fireEvent.click(b);
    fireEvent.contextMenu(b, { clientX: 5, clientY: 6 });
    expect(onClick).toHaveBeenCalled();
    expect(onContextMenu).toHaveBeenCalledWith(5, 6, base);
  });

  it('marks the selected card as current', () => {
    render(<EntityCard entity={base} selected />);
    expect(screen.getByRole('button').getAttribute('aria-current')).toBe('true');
  });

  it('selectable mode exposes checked state as pressed', () => {
    const { rerender } = render(<EntityCard entity={base} selectable checked={false} />);
    expect(screen.getByRole('button').getAttribute('aria-pressed')).toBe('false');
    rerender(<EntityCard entity={base} selectable checked />);
    expect(screen.getByRole('button').getAttribute('aria-pressed')).toBe('true');
  });

  it('non-selectable cards are not toggle buttons', () => {
    render(<EntityCard entity={base} />);
    expect(screen.getByRole('button').getAttribute('aria-pressed')).toBeNull();
  });

  it('renders at most three tags', () => {
    render(<EntityCard entity={{ ...base, tags: ['a', 'b', 'c', 'd'] }} />);
    expect(screen.queryByText('d')).toBeNull();
    expect(screen.getByText('c')).toBeTruthy();
  });

  it('sparkline reflects recent activity for this entity only', () => {
    useIntelStore.setState({ events: [{ entityId: 'e1', time: Date.now() - 1000 }, { entityId: 'other', time: Date.now() }] });
    const { container } = render(<EntityCard entity={base} />);
    expect(screen.getByRole('img', { name: 'Activity sparkline' })).toBeTruthy();
    const lit = [...container.querySelectorAll('rect')].filter((r) => r.getAttribute('opacity') === '0.4');
    expect(lit).toHaveLength(12);
  });

  it('sparkline says so when there is no recent activity', () => {
    render(<EntityCard entity={base} />);
    expect(screen.getByRole('img', { name: 'Activity sparkline, no recent activity' })).toBeTruthy();
  });
});
