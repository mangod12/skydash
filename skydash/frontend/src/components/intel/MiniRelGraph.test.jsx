// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, cleanup } from '@testing-library/react';
import MiniRelGraph from './MiniRelGraph';

afterEach(cleanup);

const entity = { id: 'e0', name: 'Center' };
const entities = [
  { id: 'a', name: 'Alpha', type: 'vehicle' },
  { id: 'b', name: 'A very long entity name', type: 'person' },
  { id: 'c', name: 'Gamma', type: 'mystery' },
];

describe('MiniRelGraph', () => {
  it('renders nothing without relationships', () => {
    const { container } = render(<MiniRelGraph entity={entity} relationships={[]} entities={entities} />);
    expect(container.querySelector('svg')).toBeNull();
  });

  it('resolves the other end whichever direction the relationship points', () => {
    const rels = [
      { from: 'e0', to: 'a', type: 'owns' },
      { from: 'b', to: 'e0', type: 'owns' },
    ];
    const { container } = render(<MiniRelGraph entity={entity} relationships={rels} entities={entities} />);
    const labels = [...container.querySelectorAll('text')].map((t) => t.textContent);
    expect(labels).toContain('Alpha');
    expect(labels).toContain('A very long...');
    expect(container.querySelectorAll('line')).toHaveLength(2);
  });

  it('falls back to the id and grey colour for unknown entities', () => {
    const rels = [{ from: 'e0', to: 'ghost', type: 'owns' }];
    const { container } = render(<MiniRelGraph entity={entity} relationships={rels} entities={entities} />);
    expect([...container.querySelectorAll('text')].map((t) => t.textContent)).toContain('ghost');
    expect(container.querySelector('circle').getAttribute('fill')).toBe('#71717a');
  });

  it('uses type colours', () => {
    const rels = [{ from: 'e0', to: 'a', type: 'owns' }];
    const { container } = render(<MiniRelGraph entity={entity} relationships={rels} entities={entities} />);
    expect(container.querySelector('circle').getAttribute('fill')).toBe('#f59e0b');
  });

  it('caps the graph at eight connected nodes', () => {
    const rels = Array.from({ length: 12 }, (_, i) => ({ from: 'e0', to: `n${i}`, type: 'x' }));
    const { container } = render(<MiniRelGraph entity={entity} relationships={rels} entities={[]} />);
    expect(container.querySelectorAll('line')).toHaveLength(8);
    // 8 nodes plus the centre circle
    expect(container.querySelectorAll('circle')).toHaveLength(9);
  });

  it('truncates a long centre name', () => {
    const rels = [{ from: 'e0', to: 'a', type: 'owns' }];
    const { container } = render(
      <MiniRelGraph entity={{ id: 'e0', name: 'LongCenterName' }} relationships={rels} entities={entities} />,
    );
    const texts = [...container.querySelectorAll('text')].map((t) => t.textContent);
    expect(texts[texts.length - 1]).toBe('LongCen');
  });

  it('keeps one node per relationship when two link to the same entity, without key warnings', () => {
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    const rels = [
      { from: 'e0', to: 'a', type: 'owns' },
      { from: 'a', to: 'e0', type: 'communicates_with' },
    ];
    const { container } = render(<MiniRelGraph entity={entity} relationships={rels} entities={entities} />);
    expect(container.querySelectorAll('line')).toHaveLength(2);
    expect(err.mock.calls.flat().join(' ')).not.toContain('same key');
    err.mockRestore();
  });
});
