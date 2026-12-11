// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { currentUsername, scopedStorageKey } from './storageScope';

beforeEach(() => localStorage.clear());

describe('scopedStorageKey', () => {
  it('leaves the key alone when nobody is signed in', () => {
    expect(currentUsername()).toBeNull();
    expect(scopedStorageKey('skydash_bookmarks')).toBe('skydash_bookmarks');
  });

  it('namespaces the key by username once a session is stored', () => {
    localStorage.setItem('skydash_user', JSON.stringify({ username: 'anshaj' }));
    expect(currentUsername()).toBe('anshaj');
    expect(scopedStorageKey('skydash_bookmarks')).toBe('skydash_bookmarks::anshaj');
  });

  it('trims the username and falls back when the stored session is unusable', () => {
    localStorage.setItem('skydash_user', JSON.stringify({ username: '  anshaj  ' }));
    expect(scopedStorageKey('k')).toBe('k::anshaj');
    localStorage.setItem('skydash_user', JSON.stringify({ username: 42 }));
    expect(scopedStorageKey('k')).toBe('k');
    localStorage.setItem('skydash_user', '{not json');
    expect(scopedStorageKey('k')).toBe('k');
  });
});
