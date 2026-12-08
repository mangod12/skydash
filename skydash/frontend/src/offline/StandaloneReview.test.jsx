// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest';
import { render, cleanup, fireEvent } from '@testing-library/react';
import StandaloneReview from './StandaloneReview';

afterEach(cleanup);

describe('StandaloneReview shell', () => {
  it('states the local, non-live scope in the header', () => {
    const { container } = render(<StandaloneReview />);
    expect(container.querySelector('h1').textContent).toContain('standalone recorded review');
    expect(container.querySelector('header').textContent).toContain('not live telemetry or aircraft control');
  });

  it('toggles the handoff tools with matching aria state', () => {
    const { container } = render(<StandaloneReview />);
    const btn = container.querySelector('button[aria-controls="standalone-local-handoff-tools"]');
    expect(btn.getAttribute('aria-expanded')).toBe('true');
    expect(btn.textContent).toBe('Hide local handoff tools');
    fireEvent.click(btn);
    expect(btn.getAttribute('aria-expanded')).toBe('false');
    expect(btn.textContent).toBe('Show local handoff tools');
    fireEvent.click(btn);
    expect(btn.getAttribute('aria-expanded')).toBe('true');
  });

  it('renders the replay area', () => {
    const { container } = render(<StandaloneReview />);
    expect(container.querySelector('main')).toBeTruthy();
  });
});
