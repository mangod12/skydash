// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, cleanup, fireEvent, screen } from '@testing-library/react';

vi.mock('framer-motion', async () => {
  const { forwardRef } = await import('react');
  const strip = forwardRef(({ children, className, onClick, style, role, 'aria-modal': ariaModal, 'aria-label': ariaLabel }, ref) => (
    <div ref={ref} className={className} onClick={onClick} style={style} role={role} aria-modal={ariaModal} aria-label={ariaLabel}>{children}</div>
  ));
  return { motion: { div: strip }, AnimatePresence: ({ children }) => <>{children}</> };
});

import InfoPanel from './InfoPanel';

afterEach(cleanup);

describe('InfoPanel', () => {
  it('renders nothing when closed', () => {
    const { container } = render(<InfoPanel open={false} onClose={() => {}} />);
    expect(container.textContent).toBe('');
  });

  it('renders the guide heading and every section when open', () => {
    const { container } = render(<InfoPanel open onClose={() => {}} />);
    const text = container.textContent;
    expect(text).toContain('SKYDASH GUIDE');
    for (const t of ['VIEWS', 'MAP TOOLS', 'INTEL FEATURES', 'KEYBOARD SHORTCUTS', 'DEMO SCENARIO']) {
      expect(text).toContain(t);
    }
  });

  it('is exposed as a modal dialog', () => {
    const { container } = render(<InfoPanel open onClose={() => {}} />);
    const dialog = container.querySelector('[role="dialog"]');
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(dialog.getAttribute('aria-label')).toBe('SkyDash guide');
  });

  it('lists the documented keyboard shortcuts as kbd elements', () => {
    const { container } = render(<InfoPanel open onClose={() => {}} />);
    const keys = [...container.querySelectorAll('kbd')].map((k) => k.textContent);
    expect(keys).toEqual(expect.arrayContaining(['D', 'M', 'T', 'I', 'L', 'O', 'A', 'Ctrl+K', 'N', 'B', '`', '?', 'Esc']));
  });

  it('documents every single-key view shortcut the app listens for', () => {
    const { container } = render(<InfoPanel open onClose={() => {}} />);
    const text = container.textContent;
    for (const view of ['Dashboard', 'Map —', 'Telemetry', 'Intel', 'Scenario Lab', 'Missions', 'Analytics']) {
      expect(text).toContain(view);
    }
    expect(text).toContain('Toggle the notification center');
    expect(text).toContain('Toggle the mini console');
  });

  it('closes via the close button', () => {
    const onClose = vi.fn();
    const { getByLabelText } = render(<InfoPanel open onClose={onClose} />);
    fireEvent.click(getByLabelText('Close guide'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes when the backdrop is clicked but not when content is clicked', () => {
    const onClose = vi.fn();
    const { container, getByText } = render(<InfoPanel open onClose={onClose} />);
    fireEvent.click(getByText('SKYDASH GUIDE'));
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(container.querySelector('.bg-black\\/60'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes on Escape only while open', () => {
    const onClose = vi.fn();
    const { rerender } = render(<InfoPanel open={false} onClose={onClose} />);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).not.toHaveBeenCalled();
    rerender(<InfoPanel open onClose={onClose} />);
    fireEvent.keyDown(window, { key: 'a' });
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('moves focus to the close button when opened', () => {
    render(<InfoPanel open onClose={() => {}} />);
    expect(document.activeElement.getAttribute('aria-label')).toBe('Close guide');
  });

  it('keeps Tab inside the guide and returns focus to the opener', () => {
    const Harness = ({ open }) => (
      <div>
        <button>open guide</button>
        <InfoPanel open={open} onClose={() => {}} />
      </div>
    );
    const { rerender } = render(<Harness open={false} />);
    screen.getByText('open guide').focus();
    rerender(<Harness open />);
    const dialog = screen.getByRole('dialog');
    expect(document.activeElement).toBe(screen.getByLabelText('Close guide'));
    expect(fireEvent.keyDown(document, { key: 'Tab' })).toBe(false);
    expect(dialog.contains(document.activeElement)).toBe(true);
    rerender(<Harness open={false} />);
    expect(document.activeElement).toBe(screen.getByText('open guide'));
  });
});
