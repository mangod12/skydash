// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from 'vitest';
import { render, cleanup, fireEvent, waitFor } from '@testing-library/react';
import MappingRecipe from './MappingRecipe';
import { MAPPING_FIELDS } from '../../utils/csvColumnMapping';
import { exportMappingRecipe } from '../../utils/mappingRecipe';
import NoiseOverlay from '../common/NoiseOverlay';
import ScanLine from '../common/ScanLine';

const headers = ['clock', 'lat', 'lon', 'height', 'speed', 'battery', 'extra'];
const mapping = {
  columns: Object.fromEntries(MAPPING_FIELDS.map((f, i) => [f.key, i])),
  timeUnit: 'ms', timeOrigin: 'subtract-first', altitudeUnit: 'ft', speedUnit: 'km/h', coordinateReference: 'WGS84-decimal-degrees',
};
const recipeText = () => exportMappingRecipe(headers, mapping, 'Training export');
const fileOf = (text) => ({ size: text.length, arrayBuffer: async () => new TextEncoder().encode(text).buffer });

afterEach(cleanup);

const setup = (props = {}) => {
  const onApply = vi.fn(), onPause = vi.fn();
  const utils = render(<MappingRecipe headers={headers} mapping={mapping} onApply={onApply} onPause={onPause} {...props} />);
  const input = utils.container.querySelector('input[type="file"]');
  return { ...utils, onApply, onPause, input };
};
const choose = (input, text) => fireEvent.change(input, { target: { files: [fileOf(text)] } });
const btn = (c, label) => [...c.querySelectorAll('button')].find((b) => b.textContent.includes(label));

describe('MappingRecipe', () => {
  it('previews a matching recipe without applying, then applies on confirm and pauses first', async () => {
    const { container, input, onApply, onPause } = setup();
    choose(input, recipeText());
    await waitFor(() => expect(container.querySelector('[aria-label="Mapping recipe preview"]')).toBeTruthy());
    expect(onApply).not.toHaveBeenCalled();
    expect(container.textContent).toContain('Unverified recipe label: Training export');
    fireEvent.click(btn(container, 'Apply recipe'));
    expect(onPause).toHaveBeenCalled();
    expect(onApply).toHaveBeenCalledTimes(1);
    expect(onApply.mock.calls[0][0].coordinateReference).toBe('');
    expect(container.querySelector('[role="status"]').textContent).toContain('Recipe applied');
    expect(container.querySelector('[aria-label="Mapping recipe preview"]')).toBeNull();
  });

  it('keeps the current mapping when the preview is cancelled', async () => {
    const { container, input, onApply } = setup();
    choose(input, recipeText());
    await waitFor(() => btn(container, 'Keep current mapping'));
    fireEvent.click(btn(container, 'Keep current mapping'));
    expect(onApply).not.toHaveBeenCalled();
    expect(container.querySelector('[role="status"]').textContent).toContain('canceled');
  });

  it('shows an alert for headers that do not match', async () => {
    const { container, input, onApply } = setup({ headers: ['a', ...headers.slice(1)] });
    choose(input, recipeText());
    await waitFor(() => expect(container.querySelector('[role="alert"]')).toBeTruthy());
    expect(container.querySelector('[role="alert"]').textContent).toContain('exactly match');
    expect(onApply).not.toHaveBeenCalled();
  });

  it('rejects oversize files before reading them', async () => {
    const { container, input } = setup();
    fireEvent.change(input, { target: { files: [{ size: 70000, arrayBuffer: () => { throw new Error('should not read'); } }] } });
    await waitFor(() => expect(container.querySelector('[role="alert"]').textContent).toContain('64KiB'));
  });

  it('disables controls when disabled and ignores a selected file', () => {
    const { container, input, onPause } = setup({ disabled: true });
    expect(btn(container, 'Download').disabled).toBe(true);
    expect(input.disabled).toBe(true);
    choose(input, recipeText());
    expect(onPause).not.toHaveBeenCalled();
  });

  it('reports a download failure when the mapping lacks coordinate confirmation', () => {
    const { container, onPause } = setup({ mapping: { ...mapping, coordinateReference: '' } });
    fireEvent.click(btn(container, 'Download'));
    expect(onPause).toHaveBeenCalled();
    expect(container.querySelector('[role="alert"]').textContent).toContain('Confirm');
  });
});

describe('decorative overlays', () => {
  it('never intercept pointer events', () => {
    const a = render(<NoiseOverlay />).container.firstChild;
    const b = render(<ScanLine />).container.firstChild;
    expect(a.className).toContain('pointer-events-none');
    expect(b.className).toContain('pointer-events-none');
  });
});
