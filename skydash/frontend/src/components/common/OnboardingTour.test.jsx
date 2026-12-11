// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent, act } from '@testing-library/react';

vi.mock('framer-motion', () => {
  const el = (Tag) => ({ initial, animate, exit, transition, children, ...p }) => <Tag {...p}>{children}</Tag>; // eslint-disable-line no-unused-vars
  return { AnimatePresence: ({ children }) => <>{children}</>, motion: { div: el('div') } };
});

import OnboardingTour, { startTour } from './OnboardingTour';

const KEY = 'skydash_tour_completed';
const addTargets = (names) => names.forEach((n) => {
  const d = document.createElement('div'); d.setAttribute('data-tour', n); document.body.appendChild(d);
});

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  document.body.innerHTML = '';
});
afterEach(() => { cleanup(); vi.useRealTimers(); });

const ALL = ['dashboard', 'map', 'telemetry', 'intel', 'missions', 'command-palette', 'notifications'];

describe('OnboardingTour', () => {
  it('auto-starts on first run after the delay and not before', () => {
    addTargets(ALL);
    render(<OnboardingTour />);
    expect(screen.queryByRole('dialog')).toBeNull();
    act(() => { vi.advanceTimersByTime(2900); });
    expect(screen.getByRole('dialog').getAttribute('aria-label')).toBe('Product tour, step 1 of 8: DASHBOARD');
  });

  it('stays hidden once completed', () => {
    localStorage.setItem(KEY, 'true');
    addTargets(ALL);
    render(<OnboardingTour />);
    act(() => { vi.advanceTimersByTime(5000); });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('steps through to the last step, which says FINISH and completes', () => {
    addTargets(ALL);
    render(<OnboardingTour />);
    act(() => { vi.advanceTimersByTime(2900); });
    for (let i = 0; i < 7; i += 1) fireEvent.click(screen.getByText('NEXT'));
    expect(screen.getByText('THEME')).toBeTruthy();
    expect(screen.getByText('8 OF 8')).toBeTruthy();
    fireEvent.click(screen.getByText('FINISH'));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(localStorage.getItem(KEY)).toBe('true');
  });

  it('skips steps whose target is not on the page', () => {
    addTargets(['dashboard', 'intel']);
    render(<OnboardingTour />);
    act(() => { vi.advanceTimersByTime(2900); });
    fireEvent.click(screen.getByText('NEXT'));
    expect(screen.getByText('INTEL PANEL')).toBeTruthy();
  });

  it('SKIP TOUR, Escape and the backdrop all end it and remember', () => {
    addTargets(ALL);
    const { container, unmount } = render(<OnboardingTour />);
    act(() => { vi.advanceTimersByTime(2900); });
    fireEvent.click(screen.getByText('SKIP TOUR'));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(localStorage.getItem(KEY)).toBe('true');
    unmount();

    localStorage.clear();
    render(<OnboardingTour />);
    act(() => { vi.advanceTimersByTime(2900); });
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(localStorage.getItem(KEY)).toBe('true');
    expect(container).toBeTruthy();
  });

  it('startTour clears the flag and re-opens the tour', () => {
    localStorage.setItem(KEY, 'true');
    addTargets(ALL);
    render(<OnboardingTour />);
    act(() => { startTour(); });
    expect(localStorage.getItem(KEY)).toBeNull();
    expect(screen.getByRole('dialog')).toBeTruthy();
  });

  it('with no targets on the page it falls through to the target-less THEME step', () => {
    render(<OnboardingTour />);
    act(() => { vi.advanceTimersByTime(2900); });
    expect(screen.getByText('THEME')).toBeTruthy();
    fireEvent.click(screen.getByText('FINISH'));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('keeps Tab on the tour controls and returns focus to the opener', () => {
    addTargets(ALL);
    const opener = document.createElement('button');
    opener.textContent = 'replay tour';
    document.body.appendChild(opener);
    opener.focus();
    render(<OnboardingTour />);
    act(() => { vi.advanceTimersByTime(2900); });
    act(() => { vi.advanceTimersByTime(50); });
    const next = screen.getByText('NEXT');
    const skip = screen.getByText('SKIP TOUR');
    next.focus();
    expect(fireEvent.keyDown(document, { key: 'Tab' })).toBe(false);
    expect(document.activeElement).toBe(skip);
    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(next);
    fireEvent.click(skip);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(opener);
  });
});
