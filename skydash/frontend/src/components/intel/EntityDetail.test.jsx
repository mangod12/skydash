// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';

const { stub, flyToEntity } = vi.hoisted(() => ({
  stub: (name) => () => <div data-testid={name} />,
  flyToEntity: vi.fn(),
}));
vi.mock('../common/GlassCard', () => ({ default: ({ children }) => <div>{children}</div> }));
vi.mock('../common/SourceReliability', () => ({ default: stub('reliability') }));
vi.mock('./MiniRelGraph', () => ({ default: stub('relgraph') }));
vi.mock('./MiniTimeline', () => ({
  default: ({ events, totalCount, onViewAll }) => (
    <button data-testid="timeline" onClick={onViewAll}>{events.length}/{totalCount}</button>
  ),
}));
vi.mock('./EntityMiniMap', () => ({ default: stub('minimap') }));
vi.mock('./EvidenceChain', () => ({ default: stub('evidence') }));
vi.mock('./RiskScoreCard', () => ({ default: stub('risk') }));
vi.mock('./QuickStats', () => ({
  QuickStatsPills: ({ relCount, eventCount, missionCount }) => <div data-testid="pills">{relCount}-{eventCount}-{missionCount}</div>,
  ThreatBadges: stub('badges'),
  ThreatAssessment: stub('assess'),
}));
vi.mock('../../hooks/useEntityNavigation', () => ({ useEntityNavigation: () => ({ flyToEntity }) }));

import EntityDetail from './EntityDetail';
import { useIntelStore } from '../../stores/intelStore';
import { useMissionStore } from '../../stores/missionStore';
import { useUIStore } from '../../stores/uiStore';

const NOW = Date.now();
const e1 = { id: 'e1', name: 'Alpha', type: 'vehicle', source: 'SIGINT', threatLevel: 'high', confidence: 80, properties: { colour: 'blue', speed: 12 }, coordinates: [12.9, 77.6], firstSeen: Date.UTC(2026, 5, 15, 12), lastSeen: NOW - 120000 };
const e2 = { id: 'e2', name: 'Bravo', type: 'person', source: 'HUMINT', threatLevel: 'low', confidence: 50, properties: {}, firstSeen: Date.UTC(2026, 5, 15, 12), lastSeen: NOW };

const clearSelection = vi.fn();
const setActiveView = vi.fn();
const setup = (over = {}) => {
  useIntelStore.setState({
    entities: [e1, e2], selectedEntityId: 'e1', clearSelection,
    relationships: [{ from: 'e1', to: 'e2', type: 'seen_with', confidence: 70 }, { from: 'e2', to: 'e3', type: 'x', confidence: 1 }],
    events: [1, 2, 3, 4, 5, 6, 7].map((i) => ({ id: `v${i}`, entityId: 'e1', time: i * 1000 })).concat([{ id: 'o', entityId: 'e2', time: 9 }]),
    ...over,
  });
  useMissionStore.setState({ missions: [{ id: 'm1', entityIds: ['e1'] }, { id: 'm2', entityIds: ['e2'] }, { id: 'm3' }] });
  useUIStore.setState({ setActiveView });
};

beforeEach(() => { [flyToEntity, clearSelection, setActiveView].forEach((f) => f.mockClear()); setup(); });
afterEach(cleanup);

describe('EntityDetail', () => {
  it('renders nothing without a selected entity', () => {
    setup({ selectedEntityId: null });
    const { container } = render(<EntityDetail />);
    expect(container.firstChild).toBeNull();
  });

  it('shows header, properties and per-entity counts', () => {
    render(<EntityDetail />);
    expect(screen.getByText('Alpha')).toBeTruthy();
    expect(screen.getByText(/vehicle/).textContent).toContain('SIGINT');
    expect(screen.getByText('colour')).toBeTruthy();
    expect(screen.getByText('12')).toBeTruthy();
    expect(screen.getByTestId('pills').textContent).toBe('1-7-1');
  });

  it('passes only the five newest events to the mini timeline and links to the full view', () => {
    render(<EntityDetail />);
    expect(screen.getByTestId('timeline').textContent).toBe('5/7');
    fireEvent.click(screen.getByTestId('timeline'));
    expect(setActiveView).toHaveBeenCalledWith('timeline');
  });

  it('lists relationships with readable type and resolves names', () => {
    render(<EntityDetail />);
    expect(screen.getByText(/RELATIONSHIPS \(1\)/)).toBeTruthy();
    expect(screen.getByText('Bravo')).toBeTruthy();
    expect(screen.getByText('seen with')).toBeTruthy();
    expect(screen.getByTestId('relgraph')).toBeTruthy();
  });

  it('hides location and link graph when there are no coordinates or relationships', () => {
    setup({ selectedEntityId: 'e2', relationships: [] });
    render(<EntityDetail />);
    expect(screen.queryByText('LOCATION')).toBeNull();
    expect(screen.queryByText('FLY TO MAP')).toBeNull();
    expect(screen.queryByTestId('relgraph')).toBeNull();
  });

  it('fly to map and close call through', () => {
    render(<EntityDetail />);
    fireEvent.click(screen.getByText('FLY TO MAP'));
    expect(flyToEntity).toHaveBeenCalledWith(e1);
    expect(screen.getByText(/Last known: /)).toBeTruthy();
    fireEvent.click(screen.getByLabelText('Close entity detail'));
    expect(clearSelection).toHaveBeenCalled();
  });

  it('does not crash when an entity has no properties object', () => {
    setup({ entities: [{ ...e2, properties: undefined }], selectedEntityId: 'e2', relationships: [] });
    render(<EntityDetail />);
    expect(screen.getByText('PROPERTIES')).toBeTruthy();
  });
});
