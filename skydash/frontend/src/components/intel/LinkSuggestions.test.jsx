// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import React from 'react';

vi.mock('framer-motion', () => ({
  AnimatePresence: ({ children }) => <>{children}</>,
  motion: { div: React.forwardRef(({ layout: _l, initial: _i, animate: _a, exit: _e, transition: _t, ...p }, r) => <div ref={r} {...p} />) },
}));

import LinkSuggestions from './LinkSuggestions';
import { useIntelStore } from '../../stores/intelStore';

const add = vi.fn();
const ents = [
  { id: 'a', name: 'Alpha', type: 'person' },
  { id: 'b', name: 'Bravo', type: 'vehicle' },
  { id: 'c', name: 'Castle', type: 'building' },
];
beforeEach(() => { add.mockReset(); useIntelStore.setState({ entities: ents, relationships: [], addRelationship: add }); });
afterEach(cleanup);

describe('LinkSuggestions', () => {
  it('lists pending suggestions with a count and reasons', () => {
    render(<LinkSuggestions />);
    expect(screen.getByText('3 pending')).toBeTruthy();
    expect(screen.getAllByText('Type affinity').length).toBeGreaterThan(0);
  });

  it('accept adds the relationship and removes only that suggestion', () => {
    render(<LinkSuggestions />);
    fireEvent.click(screen.getByRole('button', { name: 'Accept link Alpha to Bravo' }));
    expect(add).toHaveBeenCalledWith({ from: 'a', to: 'b', type: 'associated_with', confidence: 20 });
    expect(screen.getByText('2 pending')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Accept link Alpha to Bravo' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Accept link Alpha to Castle' })).toBeTruthy();
  });

  it('accepting does not hide a different suggestion once relationships update', () => {
    const { rerender } = render(<LinkSuggestions />);
    fireEvent.click(screen.getByRole('button', { name: 'Accept link Alpha to Bravo' }));
    useIntelStore.setState({ relationships: [{ from: 'a', to: 'b', type: 'associated_with' }] });
    rerender(<LinkSuggestions />);
    expect(screen.getByRole('button', { name: 'Accept link Alpha to Castle' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Accept link Bravo to Castle' })).toBeTruthy();
  });

  it('dismiss hides without adding; refresh restores', () => {
    render(<LinkSuggestions />);
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss link Alpha to Bravo' }));
    expect(add).not.toHaveBeenCalled();
    expect(screen.getByText('2 pending')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Refresh suggestions' }));
    expect(screen.getByText('3 pending')).toBeTruthy();
  });

  it('shows an empty state', () => {
    useIntelStore.setState({ entities: [] });
    render(<LinkSuggestions />);
    expect(screen.getByText('NO PENDING SUGGESTIONS')).toBeTruthy();
  });
});
