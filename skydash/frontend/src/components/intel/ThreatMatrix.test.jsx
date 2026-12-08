// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, cleanup } from '@testing-library/react';

const h = vi.hoisted(() => ({ entities: [] }));
vi.mock('../../stores/intelStore', () => ({ useIntelStore: (sel) => sel({ entities: h.entities }) }));

import ThreatMatrix from './ThreatMatrix';

afterEach(cleanup);

const e = (type, threatLevel, id = Math.random()) => ({ id, type, threatLevel });

function cell(container, rowLabel, colIndex) {
  const row = [...container.querySelectorAll('tbody tr')].find((r) => r.querySelector('td').textContent === rowLabel);
  return row.querySelectorAll('td')[colIndex + 1].firstChild;
}

describe('ThreatMatrix', () => {
  it('renders empty matrix with dashes and zero total', () => {
    h.entities = [];
    const { container } = render(<ThreatMatrix />);
    expect(container.textContent).toContain('0 TOTAL ENTITIES');
    expect(container.querySelectorAll('tbody tr')).toHaveLength(6);
    expect(cell(container, 'VEH', 0).textContent).toBe('-');
  });

  it('counts entities by type and threat level in the right column', () => {
    h.entities = [e('vehicle', 'high'), e('vehicle', 'high'), e('person', 'none')];
    const { container } = render(<ThreatMatrix />);
    // columns: none, low, medium, high, critical
    expect(cell(container, 'VEH', 3).textContent).toBe('2');
    expect(cell(container, 'PERS', 0).textContent).toBe('1');
    expect(cell(container, 'VEH', 0).textContent).toBe('-');
  });

  it('colours cells by count: 1 green, 2-3 amber, 4+ red', () => {
    h.entities = [
      e('person', 'low'),
      ...[1, 2].map((i) => e('vehicle', 'low', `v${i}`)),
      ...[1, 2, 3, 4].map((i) => e('device', 'low', `d${i}`)),
    ];
    const { container } = render(<ThreatMatrix />);
    expect(cell(container, 'PERS', 1).className).toContain('emerald');
    expect(cell(container, 'VEH', 1).className).toContain('amber');
    expect(cell(container, 'DEV', 1).className).toContain('red');
  });

  it('includes organization entities instead of dropping them from the grid', () => {
    h.entities = [e('organization', 'medium')];
    const { container } = render(<ThreatMatrix />);
    expect(cell(container, 'ORG', 2).textContent).toBe('1');
  });

  it('shows high and critical summary badges only when present', () => {
    h.entities = [e('person', 'high'), e('person', 'critical'), e('person', 'critical')];
    const { container } = render(<ThreatMatrix />);
    expect(container.textContent).toContain('1 HIGH');
    expect(container.textContent).toContain('2 CRITICAL');
    h.entities = [e('person', 'low')];
    cleanup();
    const again = render(<ThreatMatrix />);
    expect(again.container.textContent).not.toMatch(/\d HIGH/);
    expect(again.container.textContent).not.toMatch(/\d CRITICAL/);
  });
});
