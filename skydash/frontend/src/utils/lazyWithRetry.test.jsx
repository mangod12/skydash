// @vitest-environment jsdom
import { Component, Suspense } from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { lazyWithRetry } from './lazyWithRetry';

class Catcher extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  render() {
    if (this.state.error) return <div>caught: {this.state.error.message}</div>;
    return this.props.children;
  }
}

function Show({ Comp }) {
  return (
    <Catcher>
      <Suspense fallback={<div>loading</div>}>
        <Comp />
      </Suspense>
    </Catcher>
  );
}

const moduleWith = (text) => ({ default: () => <div>{text}</div> });

afterEach(cleanup);

describe('lazyWithRetry', () => {
  it('loads the module on the first try when nothing fails', async () => {
    const factory = vi.fn(async () => moduleWith('loaded once'));
    render(<Show Comp={lazyWithRetry(factory, { delayMs: 0 })} />);
    expect(await screen.findByText('loaded once')).toBeTruthy();
    expect(factory).toHaveBeenCalledTimes(1);
  });

  it('retries once and recovers from a transient chunk failure', async () => {
    const factory = vi.fn()
      .mockRejectedValueOnce(new Error('chunk load failed'))
      .mockResolvedValue(moduleWith('loaded after retry'));
    render(<Show Comp={lazyWithRetry(factory, { delayMs: 0 })} />);
    expect(await screen.findByText('loaded after retry')).toBeTruthy();
    expect(factory).toHaveBeenCalledTimes(2);
  });

  it('surfaces the last error once the retries are spent', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const factory = vi.fn().mockRejectedValue(new Error('still down'));
    render(<Show Comp={lazyWithRetry(factory, { retries: 2, delayMs: 0 })} />);
    expect(await screen.findByText('caught: still down')).toBeTruthy();
    expect(factory).toHaveBeenCalledTimes(3);
    console.error.mockRestore();
  });

  it('does not retry when retries is zero', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const factory = vi.fn().mockRejectedValue(new Error('no retry'));
    render(<Show Comp={lazyWithRetry(factory, { retries: 0 })} />);
    expect(await screen.findByText('caught: no retry')).toBeTruthy();
    expect(factory).toHaveBeenCalledTimes(1);
    console.error.mockRestore();
  });
});
