// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useLinkSuggestions } from './useLinkSuggestions';

const e = (id, type, o = {}) => ({ id, name: id.toUpperCase(), type, ...o });
const run = (ents, rels = []) => renderHook(() => useLinkSuggestions(ents, rels)).result.current;

describe('useLinkSuggestions', () => {
  it('suggests nothing for unrelated entities', () => {
    expect(run([e('a', 'event'), e('b', 'event')])).toEqual([]);
  });

  it('proximity within 500 m produces a located_near suggestion scaled by distance', () => {
    // ~0.001 deg latitude is ~111 m
    const s = run([e('a', 'event', { coordinates: [10, 20] }), e('b', 'event', { coordinates: [10.001, 20] })]);
    expect(s).toHaveLength(1);
    expect(s[0].suggestedType).toBe('located_near');
    expect(s[0].reason).toMatch(/^Within 11\dm$/);
    expect(s[0].confidence).toBeGreaterThan(50);
    expect(run([e('a', 'event', { coordinates: [10, 20] }), e('b', 'event', { coordinates: [10.01, 20] })])).toEqual([]);
  });

  it('type affinity suggests the mapped relationship', () => {
    const s = run([e('a', 'person'), e('b', 'vehicle')]);
    expect(s[0]).toMatchObject({ suggestedType: 'associated_with', reason: 'Type affinity', confidence: 20 });
    expect(run([e('a', 'device'), e('b', 'building')])[0].suggestedType).toBe('located_at');
  });

  it('two shared tags are required', () => {
    expect(run([e('a', 'event', { tags: ['x'] }), e('b', 'event', { tags: ['x'] })])).toEqual([]);
    const s = run([e('a', 'event', { tags: ['x', 'y'] }), e('b', 'event', { tags: ['x', 'y'] })]);
    expect(s[0].reason).toBe('Shared tags: x, y');
    expect(s[0].confidence).toBe(30);
  });

  it('overlapping time windows add confidence', () => {
    const s = run([e('a', 'event', { firstSeen: 1000, lastSeen: 1100 }), e('b', 'event', { firstSeen: 1050, lastSeen: 1200 })]);
    expect(s[0]).toMatchObject({ suggestedType: 'co-temporal', confidence: 25 });
  });

  it('skips pairs already linked by that type, and weakly-supported linked pairs', () => {
    const ents = [e('a', 'person'), e('b', 'vehicle')];
    expect(run(ents, [{ from: 'b', to: 'a', type: 'associated_with' }])).toEqual([]);
    expect(run(ents, [{ from: 'a', to: 'b', type: 'owns' }])).toEqual([]);
  });

  it('caps confidence at 99 and sorts highest first', () => {
    const strong = [e('a', 'person', { coordinates: [1, 1], tags: ['x', 'y', 'z'] }), e('b', 'vehicle', { coordinates: [1, 1], tags: ['x', 'y', 'z'] })];
    const s = run([...strong, e('c', 'building')]);
    expect(s[0].confidence).toBe(99);
    expect(s.map((x) => x.confidence)).toEqual([...s.map((x) => x.confidence)].sort((a, b) => b - a));
  });

  it('ids are stable when other relationships change', () => {
    const ents = [e('a', 'person'), e('b', 'vehicle'), e('c', 'building')];
    const before = run(ents);
    const after = run(ents, [{ from: 'a', to: 'b', type: 'associated_with' }]);
    const idOf = (list, from, to) => list.find((x) => x.fromEntity.id === from && x.toEntity.id === to)?.id;
    expect(idOf(before, 'a', 'c')).toBeTruthy();
    expect(idOf(after, 'a', 'c')).toBe(idOf(before, 'a', 'c'));
    expect(new Set(before.map((x) => x.id)).size).toBe(before.length);
  });
});
