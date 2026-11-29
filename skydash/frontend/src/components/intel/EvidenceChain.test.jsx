// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import EvidenceChain, { formatZulu } from './EvidenceChain';
import { useProvenanceStore } from '../../stores/provenanceStore';

const e = (id, action, actor, ts, entityId = 'x1') => ({ id, entityId, action, actor, timestamp: ts, detail: `detail-${id}` });

beforeEach(() => {
  useProvenanceStore.setState({
    entries: [
      e('2', 'confirmed', 'analyst', '2026-01-01T14:30:00Z'),
      e('1', 'created', 'sensor', '2026-01-01T09:05:00Z'),
      e('3', 'confirmed', 'sensor', '2026-01-01T16:45:00Z'),
      e('9', 'created', 'sensor', '2026-01-01T10:00:00Z', 'other'),
    ],
  });
});
afterEach(cleanup);

describe('formatZulu', () => {
  it('renders UTC regardless of local zone and survives bad input', () => {
    expect(formatZulu('2026-01-01T09:05:00Z')).toBe('09:05');
    expect(formatZulu('2026-01-01T23:59:59+05:30')).toBe('18:29');
    expect(formatZulu('nope')).toBe('--:--');
    expect(formatZulu(undefined)).toBe('--:--');
  });
});

describe('EvidenceChain', () => {
  it('renders nothing without an entity or evidence', () => {
    const a = render(<EvidenceChain confidence={50} />);
    expect(a.container.firstChild).toBeNull();
    const b = render(<EvidenceChain entityId="none" confidence={50} />);
    expect(b.container.firstChild).toBeNull();
  });

  it('is collapsed by default with a count and expanded state', () => {
    render(<EvidenceChain entityId="x1" confidence={70} />);
    const b = screen.getByRole('button', { name: /EVIDENCE CHAIN \(3\)/ });
    expect(b.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByText('detail-1')).toBeNull();
    fireEvent.click(b);
    expect(b.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByText('detail-1')).toBeTruthy();
  });

  it('lists only this entity in time order with Zulu times', () => {
    render(<EvidenceChain entityId="x1" confidence={70} defaultExpanded />);
    const details = screen.getAllByText(/^detail-/).map((n) => n.textContent);
    expect(details).toEqual(['detail-1', 'detail-2', 'detail-3']);
    expect(screen.queryByText('detail-9')).toBeNull();
    expect(screen.getByText('09:05Z')).toBeTruthy();
    expect(screen.getByText('current state')).toBeTruthy();
  });

  it('derives corroboration and the latest verification', () => {
    render(<EvidenceChain entityId="x1" confidence={70} defaultExpanded />);
    expect(screen.getByText('2 sources')).toBeTruthy();
    expect(screen.getByText('70%')).toBeTruthy();
    expect(screen.getByText(/Verified:/).textContent).toBe('Verified: 16:45Z');
  });

  it('clamps and guards the confidence value', () => {
    const { rerender } = render(<EvidenceChain entityId="x1" confidence={250} defaultExpanded />);
    expect(screen.getByText('100%')).toBeTruthy();
    rerender(<EvidenceChain entityId="x1" confidence={undefined} defaultExpanded />);
    expect(screen.getByText('0%')).toBeTruthy();
  });

  it('shows no verified time when nothing is confirmed', () => {
    useProvenanceStore.setState({ entries: [e('1', 'created', 'sensor', '2026-01-01T09:05:00Z')] });
    render(<EvidenceChain entityId="x1" confidence={50} defaultExpanded />);
    expect(screen.queryByText(/Verified:/)).toBeNull();
  });
});
