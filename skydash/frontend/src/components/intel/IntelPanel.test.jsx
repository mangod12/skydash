// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';

const { stub } = vi.hoisted(() => ({ stub: (name) => () => <div data-testid={name} /> }));
vi.mock('framer-motion', () => ({ AnimatePresence: ({ children }) => <>{children}</> }));
vi.mock('./EntityCard', () => ({
  default: ({ entity, selected, selectable, checked, onClick }) => (
    <button data-testid={`card-${entity.id}`} data-selected={String(selected)} data-selectable={String(selectable)} data-checked={String(checked)} onClick={onClick}>{entity.name}</button>
  ),
}));
vi.mock('./EntityCreateForm', () => ({ default: ({ open }) => <div data-testid="create" data-open={String(open)} /> }));
vi.mock('./ThreatMatrix', () => ({ default: stub('matrix') }));
vi.mock('./EntityFilterBar', () => ({
  default: stub('filterbar'),
  useEntityFilters: (entities) => ({
    filters: { types: [], threat: null, confidence: null, sort: 'name' },
    setFilters: () => {}, toggleType: () => {}, updateFilter: () => {},
    filtered: entities, resultCount: entities.length, totalCount: entities.length,
  }),
}));
vi.mock('./BulkActionsBar', () => ({ default: ({ selectedIds, onClear }) => <button data-testid="bulk" onClick={onClear}>bulk {selectedIds.size}</button> }));
vi.mock('../common/BookmarkBar', () => ({ default: stub('bookmarks') }));
vi.mock('../common/VirtualList', () => ({ default: ({ items, renderItem }) => <div>{items.map((i) => renderItem(i))}</div> }));
vi.mock('../common/ContextMenu', () => ({
  default: stub('ctx'),
  useContextMenu: () => ({ menu: null, show: () => {}, hide: () => {} }),
}));
vi.mock('../../hooks/useEntityContextMenu', () => ({ default: () => () => {} }));

import IntelPanel from './IntelPanel';
import { useIntelStore } from '../../stores/intelStore';
import { useUIStore } from '../../stores/uiStore';

const ents = [
  { id: 'a', name: 'Alpha Truck', tags: ['red'] },
  { id: 'b', name: 'Bravo', tags: ['blue'] },
  { id: 'c', name: 'Alpine Van' },
];
const selectEntity = vi.fn();
const setFilterTag = vi.fn();
const setEntityCreateOpen = vi.fn();
const setup = (over = {}) => {
  useIntelStore.setState({ entities: ents, selectedEntityId: null, selectEntity, filterTag: null, setFilterTag, ...over });
  useUIStore.setState({ entityCreateOpen: false, setEntityCreateOpen });
};

beforeEach(() => { [selectEntity, setFilterTag, setEntityCreateOpen].forEach((f) => f.mockClear()); setup(); });
afterEach(cleanup);

describe('IntelPanel', () => {
  it('labels seeded demo entities as sample data until live intel loads', () => {
    render(<IntelPanel />);
    expect(screen.getByText('SAMPLE DATA')).toBeTruthy();
    cleanup();
    setup({ showingSampleData: false });
    render(<IntelPanel />);
    expect(screen.queryByText('SAMPLE DATA')).toBeNull();
  });

  it('tells an empty store apart from an empty filter result', () => {
    setup({ entities: [] });
    render(<IntelPanel />);
    expect(screen.getByText('NO ENTITIES YET')).toBeTruthy();
    expect(screen.queryByText('NO ENTITIES MATCH FILTERS')).toBeNull();
    fireEvent.click(screen.getByText('CREATE ENTITY'));
    expect(setEntityCreateOpen).toHaveBeenCalledWith(true);
    cleanup();
    setup();
    render(<IntelPanel />);
    fireEvent.change(screen.getByLabelText('Search entities'), { target: { value: 'zzz' } });
    expect(screen.getByText('NO ENTITIES MATCH FILTERS')).toBeTruthy();
    expect(screen.queryByText('NO ENTITIES YET')).toBeNull();
  });

  it('lists every entity with a count', () => {
    render(<IntelPanel />);
    expect(screen.getByText('3 of 3 entities')).toBeTruthy();
    expect(screen.getAllByTestId(/^card-/)).toHaveLength(3);
  });

  it('search narrows by name, case-insensitively, and shows the empty state', () => {
    render(<IntelPanel />);
    const box = screen.getByLabelText('Search entities');
    fireEvent.change(box, { target: { value: 'AL' } });
    expect(screen.getAllByTestId(/^card-/)).toHaveLength(2);
    fireEvent.change(box, { target: { value: 'zzz' } });
    expect(screen.getByText('NO ENTITIES MATCH FILTERS')).toBeTruthy();
  });

  it('tag filter narrows and can be cleared', () => {
    setup({ filterTag: 'red' });
    render(<IntelPanel />);
    expect(screen.getAllByTestId(/^card-/)).toHaveLength(1);
    expect(screen.getByText('TAG: red')).toBeTruthy();
    fireEvent.click(screen.getByText('CLEAR'));
    expect(setFilterTag).toHaveBeenCalledWith(null);
  });

  it('clicking a card selects it, and marks the selected one', () => {
    setup({ selectedEntityId: 'b' });
    render(<IntelPanel />);
    expect(screen.getByTestId('card-b').dataset.selected).toBe('true');
    fireEvent.click(screen.getByTestId('card-a'));
    expect(selectEntity).toHaveBeenCalledWith('a');
  });

  it('select mode toggles checkboxes, counts, select all, deselect all and bulk clear', () => {
    render(<IntelPanel />);
    const toggle = screen.getByText('SELECT').closest('button');
    expect(toggle.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(screen.getByTestId('card-a'));
    expect(selectEntity).not.toHaveBeenCalled();
    expect(screen.getByText('1 selected')).toBeTruthy();
    expect(screen.getByTestId('card-a').dataset.checked).toBe('true');
    fireEvent.click(screen.getByText('SELECT ALL'));
    expect(screen.getByText('3 selected')).toBeTruthy();
    fireEvent.click(screen.getByText('DESELECT ALL'));
    expect(screen.queryByTestId('bulk')).toBeNull();
    fireEvent.click(screen.getByTestId('card-b'));
    fireEvent.click(screen.getByTestId('bulk'));
    expect(screen.queryByTestId('bulk')).toBeNull();
    expect(toggle.getAttribute('aria-pressed')).toBe('false');
  });

  it('create button opens the entity form via the UI store', () => {
    render(<IntelPanel />);
    fireEvent.click(screen.getByTitle('Create Entity'));
    expect(setEntityCreateOpen).toHaveBeenCalledWith(true);
    expect(screen.getByTestId('create').dataset.open).toBe('false');
  });
});
