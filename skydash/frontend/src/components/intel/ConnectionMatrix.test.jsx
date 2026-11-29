// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import ConnectionMatrix from './ConnectionMatrix';
import { useIntelStore } from '../../stores/intelStore';

const sel = vi.fn(), cmp = vi.fn();
const ents = [
  { id: 'a', name: 'Alpha', type: 'vehicle', threatLevel: 'low' },
  { id: 'b', name: 'Bravo', type: 'person', threatLevel: 'critical' },
  { id: 'c', name: 'Charlie', type: 'building', threatLevel: 'medium' },
];
const rels = [
  { from: 'a', to: 'b', type: 'owns' },
  { from: 'a', to: 'b', type: 'associated_with' },
  { from: 'b', to: 'c', type: 'owns' },
];

beforeEach(() => {
  sel.mockReset(); cmp.mockReset();
  useIntelStore.setState({ entities: ents, relationships: rels, selectEntity: sel, setComparedEntity: cmp });
});
afterEach(cleanup);

describe('ConnectionMatrix', () => {
  it('shows the matrix size', () => {
    render(<ConnectionMatrix />);
    expect(screen.getByText('3x3')).toBeTruthy();
  });

  it('every cell has an accessible name with its link count (symmetric)', () => {
    render(<ConnectionMatrix />);
    expect(screen.getByRole('button', { name: 'Alpha and Bravo: 2 links' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Bravo and Alpha: 2 links' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Bravo and Charlie: 1 link' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Alpha and Charlie: no links' })).toBeTruthy();
  });

  it('diagonal cells are labelled and not buttons', () => {
    render(<ConnectionMatrix />);
    expect(screen.getByRole('img', { name: 'Alpha (self)' })).toBeTruthy();
  });

  it('clicking an off-diagonal cell compares the two entities', () => {
    render(<ConnectionMatrix />);
    fireEvent.click(screen.getByRole('button', { name: 'Alpha and Bravo: 2 links' }));
    expect(cmp).toHaveBeenCalledWith(0, expect.any(String));
    expect(cmp).toHaveBeenCalledWith(1, expect.any(String));
    const ids = cmp.mock.calls.map((c) => c[1]).sort();
    expect(ids).toEqual(['a', 'b']);
  });

  it('focusing a linked cell shows the tooltip, blur hides it', () => {
    render(<ConnectionMatrix />);
    const cell = screen.getByRole('button', { name: 'Alpha and Bravo: 2 links' });
    fireEvent.focus(cell);
    expect(screen.getByText('2 links')).toBeTruthy();
    expect(screen.getByText('OWNS, ASSOCIATED_WITH')).toBeTruthy();
    fireEvent.blur(cell);
    expect(screen.queryByText('2 links')).toBeNull();
  });

  it('empty cells show no tooltip', () => {
    render(<ConnectionMatrix />);
    fireEvent.focus(screen.getByRole('button', { name: 'Alpha and Charlie: no links' }));
    expect(screen.queryByText(/\blinks?\b/)).toBeNull();
  });

  it('sort tabs report pressed state and reorder rows', () => {
    render(<ConnectionMatrix />);
    expect(screen.getByRole('button', { name: 'CONNECTIONS' }).getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'NAME' }));
    expect(screen.getByRole('button', { name: 'NAME' }).getAttribute('aria-pressed')).toBe('true');
    const first = () => screen.getAllByRole('img', { name: /\(self\)/ }).map((n) => n.getAttribute('aria-label'));
    expect(first()).toEqual(['Alpha (self)', 'Bravo (self)', 'Charlie (self)']);
    fireEvent.click(screen.getByRole('button', { name: 'THREAT' }));
    expect(first()[0]).toBe('Bravo (self)');
  });

  it('copes with no entities', () => {
    useIntelStore.setState({ entities: [], relationships: [] });
    render(<ConnectionMatrix />);
    expect(screen.getByText('0x0')).toBeTruthy();
  });
});
