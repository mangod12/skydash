// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest';
import { render, cleanup } from '@testing-library/react';
import { QuickStatsPills, ThreatBadges, ThreatAssessment } from './QuickStats';

afterEach(cleanup);

describe('QuickStatsPills', () => {
  it('shows all four counts', () => {
    const { container } = render(<QuickStatsPills relCount={3} eventCount={5} missionCount={2} confidence={88} />);
    const t = container.textContent;
    expect(t).toContain('3 rel');
    expect(t).toContain('5 events');
    expect(t).toContain('2 missions');
    expect(t).toContain('88% conf');
  });
});

describe('ThreatBadges', () => {
  it('shows threat label and confidence', () => {
    const { container } = render(<ThreatBadges threatLevel="high" confidence={70} />);
    expect(container.textContent).toContain('THREAT: HIGH');
    expect(container.textContent).toContain('CONF: 70%');
  });

  it('falls back to NONE for unknown levels', () => {
    const { container } = render(<ThreatBadges threatLevel="bogus" confidence={10} />);
    expect(container.textContent).toContain('THREAT: NONE');
  });
});

describe('ThreatAssessment', () => {
  const widths = (c) => [...c.querySelectorAll('div[style]')].map((d) => d.style.width);

  it('maps threat level to a bar width and uses confidence for the second bar', () => {
    const { container } = render(<ThreatAssessment threatLevel="critical" confidence={42} />);
    expect(widths(container)).toEqual(['95%', '42%']);
    expect(container.querySelector('.bg-red-600')).toBeTruthy();
  });

  it('falls back to the lowest bar for unknown levels', () => {
    const { container } = render(<ThreatAssessment threatLevel="bogus" confidence={0} />);
    expect(widths(container)[0]).toBe('10%');
    expect(container.querySelector('.bg-zinc-500')).toBeTruthy();
  });
});
