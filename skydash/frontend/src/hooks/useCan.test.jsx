// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest';
import { renderHook, cleanup, act } from '@testing-library/react';
import { useCan } from './useCan';
import { useAuthStore } from '../stores/authStore';

afterEach(() => { cleanup(); useAuthStore.setState({ authEnabled: false, user: null }); });

describe('useCan', () => {
  it('always allows when auth is off', () => {
    useAuthStore.setState({ authEnabled: false, user: null });
    expect(renderHook(() => useCan('commander')).result.current).toBe(true);
  });
  it('enforces role ordering when auth is on', () => {
    useAuthStore.setState({ authEnabled: true, user: { role: 'analyst' } });
    expect(renderHook(() => useCan('viewer')).result.current).toBe(true);
    expect(renderHook(() => useCan('analyst')).result.current).toBe(true);
    expect(renderHook(() => useCan('operator')).result.current).toBe(false);
  });
  it('denies when signed out with auth on, and reacts to role changes', () => {
    useAuthStore.setState({ authEnabled: true, user: null });
    const { result } = renderHook(() => useCan('viewer'));
    expect(result.current).toBe(false);
    act(() => useAuthStore.setState({ user: { role: 'viewer' } }));
    expect(result.current).toBe(true);
  });
});
