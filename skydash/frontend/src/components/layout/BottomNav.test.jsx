// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import BottomNav from './BottomNav';
import { useUIStore } from '../../stores/uiStore';

beforeEach(() => useUIStore.setState({ activeView: 'dashboard' }));
afterEach(cleanup);

const more = () => screen.getByRole('button', { name: 'More navigation' });

describe('BottomNav', () => {
  it('is a labelled nav with the primary views and marks the active one', () => {
    render(<BottomNav />);
    expect(screen.getByRole('navigation', { name: 'Primary mobile navigation' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Dashboard' }).getAttribute('aria-current')).toBe('page');
    expect(screen.getByRole('button', { name: 'Map' }).getAttribute('aria-current')).toBeNull();
  });

  it('selecting a primary view changes the active view', () => {
    render(<BottomNav />);
    fireEvent.click(screen.getByRole('button', { name: 'Telemetry' }));
    expect(useUIStore.getState().activeView).toBe('telemetry');
    expect(screen.getByRole('button', { name: 'Telemetry' }).getAttribute('aria-current')).toBe('page');
  });

  it('More toggles a menu and reports expanded state', () => {
    render(<BottomNav />);
    expect(more().getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByText('Analytics')).toBeNull();
    fireEvent.click(more());
    expect(more().getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByText('Analytics')).toBeTruthy();
    fireEvent.click(more());
    expect(screen.queryByText('Analytics')).toBeNull();
  });

  it('choosing an item from More navigates and closes the menu', () => {
    render(<BottomNav />);
    fireEvent.click(more());
    fireEvent.click(screen.getByText('Missions'));
    expect(useUIStore.getState().activeView).toBe('missions');
    expect(screen.queryByText('Analytics')).toBeNull();
  });

  it('menu closes on Escape and on an outside pointer', () => {
    render(<BottomNav />);
    fireEvent.click(more());
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByText('Analytics')).toBeNull();
    fireEvent.click(more());
    fireEvent.pointerDown(document.body);
    expect(screen.queryByText('Analytics')).toBeNull();
  });

  it('a view living under More highlights it and the menu entry', () => {
    useUIStore.setState({ activeView: 'analytics' });
    render(<BottomNav />);
    fireEvent.click(more());
    const entry = screen.getByText('Analytics').closest('button');
    expect(entry.getAttribute('aria-current')).toBe('page');
    expect(more().className).toContain('text-indigo-400');
  });
});
