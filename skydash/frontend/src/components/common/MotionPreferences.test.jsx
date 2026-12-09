// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { useContext } from 'react';
import { MotionConfigContext } from 'framer-motion';
import MotionPreferences from './MotionPreferences';

afterEach(cleanup);

function Probe() {
  const { reducedMotion } = useContext(MotionConfigContext);
  return <span data-testid="probe">{reducedMotion}</span>;
}

describe('MotionPreferences', () => {
  it('renders its children', () => {
    render(<MotionPreferences><p>content</p></MotionPreferences>);
    expect(screen.getByText('content')).toBeTruthy();
  });

  it('follows the user reduced-motion setting', () => {
    render(<MotionPreferences><Probe /></MotionPreferences>);
    expect(screen.getByTestId('probe').textContent).toBe('user');
  });
});
