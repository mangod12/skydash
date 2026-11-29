import { describe, it, expect } from 'vitest';
import { zuluDate, zuluHM, zuluHMS, zuluDateTime, zuluIso } from './zulu';

describe('zulu', () => {
  const d = new Date('2026-03-01T09:05:07Z');
  it('formats in UTC', () => {
    expect(zuluDate(d)).toBe('2026-03-01');
    expect(zuluHM(d)).toBe('09:05');
    expect(zuluHMS(d)).toBe('09:05:07');
    expect(zuluDateTime(d)).toBe('2026-03-01 09:05');
    expect(zuluIso(d)).toBe('2026-03-01T09:05:07');
  });
  it('uses the UTC date even when local date differs', () => {
    expect(zuluDateTime('2026-03-01T23:30:00-05:00')).toBe('2026-03-02 04:30');
  });
  it('accepts epoch ms and placeholders bad input', () => {
    expect(zuluHM(Date.UTC(2026, 0, 1, 1, 2))).toBe('01:02');
    expect(zuluHM('x')).toBe('--:--');
    expect(zuluHMS(undefined)).toBe('--:--:--');
    expect(zuluDate(null)).toBe('----------');
  });
});
