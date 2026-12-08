import { describe, it, expect } from 'vitest';
import {
  categorizeRelationship, getCellOpacity, getCssColor, CATEGORY_STYLES,
  TYPE_ICONS, TYPE_COLORS, THREAT_ORDER,
} from './matrixConstants';
import { COLORS } from '../../utils/designTokens';

describe('categorizeRelationship', () => {
  it('maps known types to their category', () => {
    expect(categorizeRelationship({ type: 'located_at', confidence: 90 })).toBe('data');
    expect(categorizeRelationship({ type: 'owns', confidence: 90 })).toBe('intel');
    expect(categorizeRelationship({ type: 'associated_with', confidence: 90 })).toBe('suspicious');
  });
  it('treats low confidence as adversarial regardless of type', () => {
    expect(categorizeRelationship({ type: 'owns', confidence: 29 })).toBe('adversarial');
    expect(categorizeRelationship({ type: 'owns', confidence: 30 })).toBe('intel');
  });
  it('defaults unknown types to suspicious', () => {
    expect(categorizeRelationship({ type: 'mystery', confidence: 80 })).toBe('suspicious');
  });
});

describe('getCellOpacity', () => {
  it('is 0 for empty cells and scales from 0.2 to 1', () => {
    expect(getCellOpacity(0, 5)).toBe(0);
    expect(getCellOpacity(5, 5)).toBeCloseTo(1);
    expect(getCellOpacity(1, 4)).toBeCloseTo(0.4);
  });
  it('does not divide by zero', () => {
    expect(Number.isFinite(getCellOpacity(1, 0))).toBe(true);
  });
});

describe('getCssColor', () => {
  it('maps categories to design tokens with a fallback', () => {
    expect(getCssColor('intel')).toBe(COLORS.intel);
    expect(getCssColor('adversarial')).toBe(COLORS.critical);
    expect(getCssColor('nope')).toBe(COLORS.dataLight);
  });
});

describe('lookup tables', () => {
  it('has an icon and color for every entity type', () => {
    for (const t of ['vehicle', 'person', 'building', 'device', 'event', 'organization']) {
      expect(TYPE_ICONS[t]).toBeTruthy();
      expect(TYPE_COLORS[t]).toMatch(/^text-/);
    }
  });
  it('has styles for every category and ascending threat order', () => {
    for (const c of ['data', 'intel', 'suspicious', 'adversarial']) {
      expect(CATEGORY_STYLES[c].label).toBe(c.toUpperCase());
    }
    expect(THREAT_ORDER.none).toBeLessThan(THREAT_ORDER.low);
    expect(THREAT_ORDER.high).toBeLessThan(THREAT_ORDER.critical);
  });
});
