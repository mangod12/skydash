// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent, act } from '@testing-library/react';

const h = vi.hoisted(() => ({ handlers: {} }));
vi.mock('react-leaflet', () => ({
  Marker: ({ position }) => <i data-testid="marker" data-pos={position.join(',')} />,
  useMapEvents: (ev) => { h.handlers = ev; },
}));
vi.mock('leaflet', () => ({ default: { divIcon: (o) => o } }));

import AnnotationHandler from './AnnotationHandler';
import { useMapStore } from '../../stores/mapStore';

const add = vi.fn(), setMode = vi.fn();
const setup = (annotationMode, annotations = []) =>
  useMapStore.setState({ annotationMode, annotations, addAnnotation: add, setAnnotationMode: setMode });
const click = (lat, lng) => act(() => h.handlers.click({ latlng: { lat, lng } }));

beforeEach(() => { add.mockReset(); setMode.mockReset(); setup(null); });
afterEach(cleanup);

describe('AnnotationHandler', () => {
  it('ignores clicks with no annotation mode', () => {
    render(<AnnotationHandler />);
    click(1, 2);
    expect(add).not.toHaveBeenCalled();
  });

  it('pin adds a numbered pin', () => {
    setup('pin', [{ type: 'pin' }, { type: 'text' }, { type: 'pin' }]);
    render(<AnnotationHandler />);
    click(1, 2);
    expect(add).toHaveBeenCalledWith(expect.objectContaining({ type: 'pin', positions: [[1, 2]], label: '3' }));
  });

  it('arrow needs two clicks and shows a start marker in between', () => {
    setup('arrow');
    render(<AnnotationHandler />);
    click(1, 2);
    expect(screen.getByTestId('marker').getAttribute('data-pos')).toBe('1,2');
    expect(add).not.toHaveBeenCalled();
    click(3, 4);
    expect(add).toHaveBeenCalledWith(expect.objectContaining({ type: 'arrow', positions: [[1, 2], [3, 4]] }));
    expect(screen.queryByTestId('marker')).toBeNull();
  });

  it('circle radius is the great-circle distance in metres', () => {
    setup('circle');
    render(<AnnotationHandler />);
    click(0, 0);
    click(0, 1);
    const call = add.mock.calls[0][0];
    expect(call.type).toBe('circle');
    expect(call.positions).toEqual([[0, 0]]);
    expect(call.radius).toBeGreaterThan(111000);
    expect(call.radius).toBeLessThan(111400);
  });

  it('text mode opens a labelled dialog and places a trimmed label', () => {
    setup('text');
    render(<AnnotationHandler />);
    click(5, 6);
    expect(screen.getByRole('dialog', { name: 'Place text label' })).toBeTruthy();
    fireEvent.change(screen.getByRole('textbox', { name: 'Annotation label' }), { target: { value: '  Rally  ' } });
    fireEvent.click(screen.getByText('PLACE'));
    expect(add).toHaveBeenCalledWith(expect.objectContaining({ type: 'text', positions: [[5, 6]], label: 'Rally' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('blank text is not placed', () => {
    setup('text');
    render(<AnnotationHandler />);
    click(5, 6);
    fireEvent.change(screen.getByRole('textbox', { name: 'Annotation label' }), { target: { value: '   ' } });
    fireEvent.click(screen.getByText('PLACE'));
    expect(add).not.toHaveBeenCalled();
  });

  it('Escape clears pending input and leaves annotation mode', () => {
    setup('arrow');
    render(<AnnotationHandler />);
    click(1, 2);
    expect(screen.getByTestId('marker')).toBeTruthy();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(setMode).toHaveBeenCalledWith(null);
    expect(screen.queryByTestId('marker')).toBeNull();
  });

  it('keeps Tab inside the label dialog while it is open', () => {
    setup('text');
    render(<AnnotationHandler />);
    click(5, 6);
    const input = screen.getByRole('textbox', { name: 'Annotation label' });
    expect(document.activeElement).toBe(input);
    screen.getByText('PLACE').focus();
    expect(fireEvent.keyDown(document, { key: 'Tab' })).toBe(false);
    expect(document.activeElement).toBe(input);
  });
});
