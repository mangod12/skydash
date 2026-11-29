// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import React from 'react';

const h = vi.hoisted(() => ({ execute: vi.fn(), getSuggestions: vi.fn() }));
vi.mock('framer-motion', () => ({
  AnimatePresence: ({ children }) => <>{children}</>,
  motion: { div: React.forwardRef(({ variants: _v, initial: _i, animate: _a, exit: _e, transition: _t, ...p }, r) => <div ref={r} {...p} />) },
}));
vi.mock('../../hooks/useConsoleCommands', () => ({
  useConsoleCommands: () => ({ execute: h.execute, getSuggestions: h.getSuggestions }),
}));

import MiniConsole from './MiniConsole';

const input = () => screen.getByRole('textbox', { name: 'Console command' });
const type = (v) => fireEvent.change(input(), { target: { value: v } });
const key = (k) => fireEvent.keyDown(input(), { key: k });

beforeEach(() => { h.execute.mockReset().mockReturnValue(['  ok']); h.getSuggestions.mockReset().mockReturnValue([]); });
afterEach(cleanup);

describe('MiniConsole', () => {
  it('renders nothing when closed', () => {
    const { container } = render(<MiniConsole open={false} onClose={() => {}} />);
    expect(container.firstChild).toBeNull();
  });

  it('is a labelled dialog with a live output log and a banner line', () => {
    render(<MiniConsole open onClose={() => {}} />);
    expect(screen.getByRole('dialog', { name: 'Console' })).toBeTruthy();
    const log = screen.getByRole('log', { name: 'Console output' });
    expect(log.getAttribute('aria-live')).toBe('polite');
    expect(log.textContent).toContain('SKYDASH CONSOLE v1.0');
  });

  it('Enter runs the command, echoes it, shows output and clears the input', () => {
    render(<MiniConsole open onClose={() => {}} />);
    type('status');
    key('Enter');
    expect(h.execute).toHaveBeenCalledWith('status');
    expect(screen.getByText('> status')).toBeTruthy();
    expect(screen.getByText('ok')).toBeTruthy();
    expect(input().value).toBe('');
  });

  it('ignores blank input', () => {
    render(<MiniConsole open onClose={() => {}} />);
    type('   ');
    key('Enter');
    expect(h.execute).not.toHaveBeenCalled();
  });

  it('clear wipes the output', () => {
    h.execute.mockReturnValue('__CLEAR__');
    render(<MiniConsole open onClose={() => {}} />);
    type('clear');
    key('Enter');
    expect(screen.queryByText(/SKYDASH CONSOLE/)).toBeNull();
  });

  it('ArrowUp and ArrowDown walk command history', () => {
    render(<MiniConsole open onClose={() => {}} />);
    type('one'); key('Enter');
    type('two'); key('Enter');
    key('ArrowUp'); expect(input().value).toBe('two');
    key('ArrowUp'); expect(input().value).toBe('one');
    key('ArrowUp'); expect(input().value).toBe('one');
    key('ArrowDown'); expect(input().value).toBe('two');
    key('ArrowDown'); expect(input().value).toBe('');
  });

  it('Tab completes a single match and lists several', () => {
    h.getSuggestions.mockReturnValue(['status']);
    render(<MiniConsole open onClose={() => {}} />);
    type('st');
    key('Tab');
    expect(input().value).toBe('status ');
    cleanup();
    h.getSuggestions.mockReturnValue(['help', 'history']);
    render(<MiniConsole open onClose={() => {}} />);
    type('h');
    key('Tab');
    expect(screen.getByText(/help\s+history/)).toBeTruthy();
  });

  it('flags errors in red', () => {
    h.execute.mockReturnValue(['  Unknown command: zz']);
    render(<MiniConsole open onClose={() => {}} />);
    type('zz'); key('Enter');
    expect(screen.getByText('Unknown command: zz').className).toContain('text-red-400');
  });

  it('Escape and the close button both close', () => {
    const onClose = vi.fn();
    render(<MiniConsole open onClose={onClose} />);
    key('Escape');
    fireEvent.click(screen.getByRole('button', { name: 'Close console' }));
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('keeps at most 200 output lines', () => {
    h.execute.mockReturnValue(Array.from({ length: 300 }, (_, i) => `  line${i}`));
    render(<MiniConsole open onClose={() => {}} />);
    type('spam'); key('Enter');
    expect(screen.queryByText('line0')).toBeNull();
    expect(screen.getByText('line299')).toBeTruthy();
    expect(screen.getByRole('log').children.length).toBe(200);
  });
});
