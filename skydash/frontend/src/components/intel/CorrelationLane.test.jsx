// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, cleanup, fireEvent } from '@testing-library/react';
import CorrelationLane, { SEVERITY_COLORS, TYPE_COLORS } from './CorrelationLane';

afterEach(cleanup);

function setup(over = {}) {
  const props = {
    entity: { id: 'e1', name: 'Alpha', type: 'vehicle' },
    events: [],
    y: 10,
    laneHeight: 40,
    toX: (t) => t * 2,
    onHover: vi.fn(),
    onLeave: vi.fn(),
    ...over,
  };
  const r = render(<svg><CorrelationLane {...props} /></svg>);
  return { props, ...r };
}

describe('CorrelationLane', () => {
  it('renders name and type label with type colour', () => {
    const { container } = setup();
    const texts = container.querySelectorAll('text');
    expect(texts[0].textContent).toBe('Alpha');
    expect(texts[0].getAttribute('fill')).toBe(TYPE_COLORS.vehicle);
    expect(texts[1].textContent).toBe('VEHICLE');
  });

  it('truncates names over 18 characters', () => {
    const { container } = setup({ entity: { id: 'x', name: 'A'.repeat(20), type: 'person' } });
    expect(container.querySelector('text').textContent).toBe('A'.repeat(16) + '...');
  });

  it('does not truncate an 18 character name', () => {
    const { container } = setup({ entity: { id: 'x', name: 'B'.repeat(18), type: 'person' } });
    expect(container.querySelector('text').textContent).toBe('B'.repeat(18));
  });

  it('falls back to grey for unknown types', () => {
    const { container } = setup({ entity: { id: 'x', name: 'N', type: 'weird' } });
    expect(container.querySelector('text').getAttribute('fill')).toBe('#71717a');
  });

  it('positions dots by toX on the lane centre line', () => {
    const { container } = setup({ events: [{ id: 'a', time: 50, severity: 'info' }] });
    const dot = container.querySelector('circle.cursor-pointer');
    expect(dot.getAttribute('cx')).toBe('100');
    expect(dot.getAttribute('cy')).toBe('30');
  });

  it('makes critical dots larger and uses severity colours', () => {
    const { container } = setup({
      events: [
        { id: 'a', time: 1, severity: 'critical' },
        { id: 'b', time: 2, severity: 'warning' },
      ],
    });
    const dots = container.querySelectorAll('circle.cursor-pointer');
    expect(dots[0].getAttribute('r')).toBe('5');
    expect(dots[0].getAttribute('fill')).toBe(SEVERITY_COLORS.critical.fill);
    expect(dots[1].getAttribute('r')).toBe('4');
    expect(dots[1].getAttribute('fill')).toBe(SEVERITY_COLORS.warning.fill);
  });

  it('treats unknown severity as info', () => {
    const { container } = setup({ events: [{ id: 'a', time: 1, severity: 'bogus' }] });
    expect(container.querySelector('circle.cursor-pointer').getAttribute('fill')).toBe(SEVERITY_COLORS.info.fill);
  });

  it('renders a glow circle behind each dot', () => {
    const { container } = setup({ events: [{ id: 'a', time: 1, severity: 'info' }] });
    expect(container.querySelectorAll('circle')).toHaveLength(2);
  });

  it('calls onHover with event, entity and mouse event, and onLeave', () => {
    const evt = { id: 'a', time: 1, severity: 'info' };
    const { container, props } = setup({ events: [evt] });
    const dot = container.querySelector('circle.cursor-pointer');
    fireEvent.mouseEnter(dot);
    expect(props.onHover).toHaveBeenCalledTimes(1);
    expect(props.onHover.mock.calls[0][0]).toBe(evt);
    expect(props.onHover.mock.calls[0][1]).toBe(props.entity);
    fireEvent.mouseLeave(dot);
    expect(props.onLeave).toHaveBeenCalledTimes(1);
  });
});
