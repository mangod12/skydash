// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest';
import { renderHook, cleanup } from '@testing-library/react';
import { useConsoleCommands } from './useConsoleCommands';
import { COMMAND_NAMES } from './consoleHandlers';

afterEach(cleanup);
const setup = () => renderHook(() => useConsoleCommands()).result.current;

describe('useConsoleCommands', () => {
  it('returns nothing for blank input', () => {
    expect(setup().execute('   ')).toEqual([]);
  });

  it('reports unknown commands using the lowercased command word', () => {
    const [line] = setup().execute('  BOGUS arg ');
    expect(line).toContain('Unknown command: "bogus"');
    expect(line).toContain('help');
  });

  it('dispatches case-insensitively and clear returns the sentinel', () => {
    const { execute } = setup();
    expect(execute('CLEAR')).toBe('__CLEAR__');
    expect(Array.isArray(execute('Help'))).toBe(true);
    expect(execute('help').length).toBeGreaterThan(1);
  });

  it('suggests every command for empty input and prefix matches otherwise', () => {
    const { getSuggestions } = setup();
    expect(getSuggestions('')).toEqual(COMMAND_NAMES);
    expect(getSuggestions('  ')).toEqual(COMMAND_NAMES);
    expect(getSuggestions('ENT')).toEqual(COMMAND_NAMES.filter((n) => n.startsWith('ent')));
    expect(getSuggestions('zzz')).toEqual([]);
  });

  it('keeps stable function identities across renders', () => {
    const { result, rerender } = renderHook(() => useConsoleCommands());
    const first = result.current;
    rerender();
    expect(result.current.execute).toBe(first.execute);
    expect(result.current.getSuggestions).toBe(first.getSuggestions);
  });
});
