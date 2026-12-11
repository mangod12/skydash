// @vitest-environment jsdom
import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import ErrorBoundary, { PanelBoundary, ViewBoundary } from './ErrorBoundary';

let shouldThrow = true;
function Bomb() {
  if (shouldThrow) throw new Error('kaboom');
  return <div>all good</div>;
}

beforeEach(() => {
  shouldThrow = true;
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(cleanup);

describe('ErrorBoundary', () => {
  it('renders children when nothing throws', () => {
    shouldThrow = false;
    render(<ErrorBoundary><Bomb /></ErrorBoundary>);
    expect(screen.getByText('all good')).toBeTruthy();
  });

  it('shows the error message when a child throws', () => {
    render(<ErrorBoundary><Bomb /></ErrorBoundary>);
    expect(screen.getByText('Something went wrong')).toBeTruthy();
    expect(screen.getByText('kaboom')).toBeTruthy();
  });
});

describe('PanelBoundary', () => {
  it('shows a named inline error and recovers on retry', () => {
    render(<PanelBoundary name="Analytics"><Bomb /></PanelBoundary>);
    expect(screen.getByText('ANALYTICS ERROR')).toBeTruthy();
    shouldThrow = false;
    fireEvent.click(screen.getByText('Retry'));
    expect(screen.getByText('all good')).toBeTruthy();
  });
});

describe('ViewBoundary', () => {
  const realLocation = window.location;

  afterEach(() => {
    Object.defineProperty(window, 'location', { value: realLocation, writable: true, configurable: true });
  });

  it('renders children while the view is healthy', () => {
    shouldThrow = false;
    render(<ViewBoundary name="analytics"><Bomb /></ViewBoundary>);
    expect(screen.getByText('all good')).toBeTruthy();
  });

  it('announces the failed view and recovers on retry', () => {
    render(<ViewBoundary name="analytics"><Bomb /></ViewBoundary>);
    const alert = screen.getByRole('alert');
    expect(alert.textContent).toContain('ANALYTICS FAILED TO LOAD');
    expect(alert.textContent).toContain('kaboom');
    shouldThrow = false;
    fireEvent.click(screen.getByText('Retry'));
    expect(screen.getByText('all good')).toBeTruthy();
  });

  it('offers a full reload for a chunk that never arrives', () => {
    const reload = vi.fn();
    Object.defineProperty(window, 'location', { value: { reload }, writable: true, configurable: true });
    render(<ViewBoundary name="missions"><Bomb /></ViewBoundary>);
    expect(screen.getByText('MISSIONS FAILED TO LOAD')).toBeTruthy();
    fireEvent.click(screen.getByText('Reload app'));
    expect(reload).toHaveBeenCalledTimes(1);
  });
});
