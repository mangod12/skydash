import { describe, it, expect } from 'vitest';
import { COLORS, THREAT_COLORS, PATTERN_COLORS } from './designTokens';

const HEX = /^#[0-9a-f]{6}$/i;

describe('designTokens', () => {
  it('uses six-digit hex for every base colour', () => {
    for (const v of Object.values(COLORS)) expect(v).toMatch(HEX);
  });
  it('keeps threat colours complete and distinct per level', () => {
    expect(Object.keys(THREAT_COLORS)).toEqual(['none', 'low', 'medium', 'high', 'critical']);
    expect(new Set(Object.values(THREAT_COLORS)).size).toBe(5);
    for (const v of Object.values(THREAT_COLORS)) expect(Object.values(COLORS)).toContain(v);
  });
  it('maps drone patterns to base colours', () => {
    for (const k of ['orbit', 'grid', 'waypoint']) expect(Object.values(COLORS)).toContain(PATTERN_COLORS[k]);
  });
});
