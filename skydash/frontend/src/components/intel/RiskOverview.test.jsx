// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import RiskOverview from './RiskOverview';
import { useIntelStore } from '../../stores/intelStore';
import { scoreAllEntities } from '../../utils/riskScoring';

const mk = (id, threatLevel, confidence = 80) => ({ id, name: `Ent ${id}`, type: 'vehicle', threatLevel, confidence });
const ents = [mk('a', 'critical', 95), mk('b', 'low', 30), mk('c', 'high', 70)];

beforeEach(() => useIntelStore.setState({ entities: ents, relationships: [{ from: 'a', to: 'c', type: 'x' }], events: [] }));
afterEach(cleanup);

describe('RiskOverview', () => {
  it('shows NO ENTITIES and zero stats when empty', () => {
    useIntelStore.setState({ entities: [], relationships: [], events: [] });
    render(<RiskOverview />);
    expect(screen.getByText('NO ENTITIES')).toBeTruthy();
    expect(screen.getByRole('img').getAttribute('aria-label')).toBe('Risk distribution: 0 critical, 0 high, 0 moderate, 0 low, 0 minimal');
  });

  it('ranks entities by score, highest first, numbered from 1', () => {
    render(<RiskOverview />);
    const scored = scoreAllEntities(ents, [{ from: 'a', to: 'c', type: 'x' }], []);
    const names = screen.getAllByText(/^Ent /).map((n) => n.textContent);
    expect(names).toEqual(scored.map((s) => s.entity.name));
    expect(screen.getByText('1.')).toBeTruthy();
    expect(screen.getByText('3.')).toBeTruthy();
  });

  it('histogram label totals match the number of entities', () => {
    render(<RiskOverview />);
    const label = screen.getByRole('img').getAttribute('aria-label');
    const total = [...label.matchAll(/(\d+) (critical|high|moderate|low|minimal)/g)].reduce((n, m) => n + Number(m[1]), 0);
    expect(total).toBe(3);
  });

  it('header average and HIGH+ count agree with the scoring util', () => {
    render(<RiskOverview />);
    const scored = scoreAllEntities(ents, [{ from: 'a', to: 'c', type: 'x' }], []);
    const avg = Math.round(scored.reduce((s, x) => s + x.score, 0) / scored.length);
    const highPlus = scored.filter((x) => x.level === 'critical' || x.level === 'high').length;
    const avgCell = screen.getByText('AVG').nextSibling;
    const highCell = screen.getByText('HIGH+').nextSibling;
    expect(avgCell.textContent).toBe(String(avg));
    expect(highCell.textContent).toBe(String(highPlus));
  });
});
