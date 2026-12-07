// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';
import { ColumnHeaders, RowHeader, MatrixCell, Tooltip } from './MatrixCells';

afterEach(cleanup);

const ent = (id, name, type = 'person') => ({ id, name, type });

describe('ColumnHeaders', () => {
  it('renders one header per entity and truncates long names', () => {
    render(<ColumnHeaders entities={[ent('a', 'Short'), ent('b', 'VeryLongEntityName')]} />);
    expect(screen.getByText('Short')).toBeTruthy();
    expect(screen.getByText('VeryLong..')).toBeTruthy();
  });

  it('falls back for unknown entity types', () => {
    expect(() => render(<ColumnHeaders entities={[ent('a', 'X', 'mystery')]} />)).not.toThrow();
  });
});

describe('RowHeader', () => {
  it('shows name, title and connection count', () => {
    render(<RowHeader entity={ent('a', 'Alpha')} connections={7} />);
    expect(screen.getByTitle('Alpha')).toHaveProperty('textContent', 'Alpha');
    expect(screen.getByText('7')).toBeTruthy();
  });

  it('truncates names over 12 characters', () => {
    render(<RowHeader entity={ent('a', 'ABCDEFGHIJKLMNOP')} connections={0} />);
    expect(screen.getByText('ABCDEFGHIJKL..')).toBeTruthy();
  });
});

describe('MatrixCell', () => {
  const base = { rowName: 'Alpha', colName: 'Beta', maxCount: 3 };

  it('renders a diagonal cell as a labelled image', () => {
    render(<MatrixCell {...base} isDiag entity={ent('a', 'Alpha')} />);
    expect(screen.getByRole('img', { name: 'Alpha (self)' })).toBeTruthy();
  });

  it('labels a diagonal cell without entity as Self', () => {
    render(<MatrixCell {...base} isDiag />);
    expect(screen.getByRole('img', { name: 'Self' })).toBeTruthy();
  });

  it('labels empty cells as no links and shows no count', () => {
    render(<MatrixCell {...base} cell={{ count: 0, rels: [] }} />);
    const b = screen.getByRole('button', { name: 'Alpha and Beta: no links' });
    expect(b).toHaveProperty('textContent', '');
  });

  it('pluralises the label and shows the count', () => {
    const { rerender } = render(<MatrixCell {...base} cell={{ count: 1, rels: [{ type: 'owns' }] }} />);
    expect(screen.getByRole('button', { name: 'Alpha and Beta: 1 link' })).toHaveProperty('textContent', '1');
    rerender(<MatrixCell {...base} cell={{ count: 2, rels: [{ type: 'owns' }] }} />);
    expect(screen.getByRole('button', { name: 'Alpha and Beta: 2 links' })).toHaveProperty('textContent', '2');
  });

  it('fires click and hover/focus handlers', () => {
    const onClick = vi.fn();
    const enter = vi.fn();
    const leave = vi.fn();
    render(
      <MatrixCell {...base} cell={{ count: 1, rels: [{ type: 'owns' }] }}
        onClick={onClick} onMouseEnter={enter} onMouseLeave={leave} />,
    );
    const b = screen.getByRole('button');
    fireEvent.click(b);
    fireEvent.mouseEnter(b);
    fireEvent.mouseLeave(b);
    fireEvent.focus(b);
    fireEvent.blur(b);
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(enter).toHaveBeenCalledTimes(2);
    expect(leave).toHaveBeenCalledTimes(2);
  });
});

describe('Tooltip', () => {
  it('renders category label, names, count and types', () => {
    render(<Tooltip x={10} y={20} rowName="Alpha" colName="Beta" count={2} types={['owns', 'located_at']} category="intel" />);
    expect(screen.getByText('INTEL')).toBeTruthy();
    expect(screen.getByText('Alpha')).toBeTruthy();
    expect(screen.getByText('2 links')).toBeTruthy();
    expect(screen.getByText('OWNS, LOCATED_AT')).toBeTruthy();
  });

  it('uses singular and falls back to data style for unknown category', () => {
    render(<Tooltip x={0} y={0} rowName="A" colName="B" count={1} types={['x']} category="nope" />);
    expect(screen.getByText('DATA')).toBeTruthy();
    expect(screen.getByText('1 link')).toBeTruthy();
  });
});
