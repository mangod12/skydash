// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest';
import { render, cleanup } from '@testing-library/react';
import PlatformStatus from './PlatformStatus';
import { INVENTORY } from './platformInventory';
import { version } from '../../../package.json';

afterEach(cleanup);

describe('PlatformStatus', () => {
  it('shows the package version and every inventory row', () => {
    const { container } = render(<PlatformStatus />);
    expect(container.textContent).toContain(`v${version}`);
    for (const [label] of INVENTORY) expect(container.textContent).toContain(label);
  });

  it('lists capabilities and tech stack', () => {
    const { container } = render(<PlatformStatus />);
    expect(container.querySelectorAll('li').length).toBeGreaterThanOrEqual(10);
    expect(container.textContent).toContain('React 18');
    expect(container.textContent).toContain('MIT License');
  });

  it('links to the repository safely in a new tab', () => {
    const { container } = render(<PlatformStatus />);
    const a = container.querySelector('a');
    expect(a.getAttribute('href')).toBe('https://github.com/mangod12/skydash');
    expect(a.getAttribute('target')).toBe('_blank');
    expect(a.getAttribute('rel')).toContain('noopener');
  });
});
