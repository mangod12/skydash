import { describe, it, expect } from 'vitest';
import { reproduceCSVConversion } from './conversionReproduction';
import { syntheticTrainingOriginals } from './syntheticTrainingOriginals';

const enc = (t) => new TextEncoder().encode(t);

describe('reproduceCSVConversion', () => {
  it('reproduces the synthetic conversion byte for byte', async () => {
    const { lineageFiles } = await syntheticTrainingOriginals();
    const out = await reproduceCSVConversion(lineageFiles['original.csv'], lineageFiles['recipe.json'], enc(lineageFiles['converted.csv']), { confirmedWGS84: true });
    expect(out.exact_converted_bytes_reproduced).toBe(true);
    expect(out.source_coordinate_confirmation_supplied).toBe(true);
    expect(out.converted_samples).toBe(2);
    expect(out.conversion_model).toBeTruthy();
    expect(out.recipe_format).toBeTruthy();
  });

  it('requires an explicit WGS84 confirmation', async () => {
    const { lineageFiles } = await syntheticTrainingOriginals();
    const args = [lineageFiles['original.csv'], lineageFiles['recipe.json'], enc(lineageFiles['converted.csv'])];
    await expect(reproduceCSVConversion(...args)).rejects.toThrow('confirmation required');
    await expect(reproduceCSVConversion(...args, { confirmedWGS84: 'yes' })).rejects.toThrow('confirmation required');
  });

  it('rejects converted bytes that differ or are not a Uint8Array', async () => {
    const { lineageFiles } = await syntheticTrainingOriginals();
    const o = lineageFiles['original.csv'], r = lineageFiles['recipe.json'], good = enc(lineageFiles['converted.csv']);
    const flipped = good.slice(); flipped[flipped.length - 2] ^= 1;
    await expect(reproduceCSVConversion(o, r, flipped, { confirmedWGS84: true })).rejects.toThrow('do not exactly reproduce');
    await expect(reproduceCSVConversion(o, r, good.slice(0, -1), { confirmedWGS84: true })).rejects.toThrow('do not exactly reproduce');
    await expect(reproduceCSVConversion(o, r, lineageFiles['converted.csv'], { confirmedWGS84: true })).rejects.toThrow('do not exactly reproduce');
  });

  it('rejects a malformed recipe', async () => {
    const { lineageFiles } = await syntheticTrainingOriginals();
    await expect(reproduceCSVConversion(lineageFiles['original.csv'], '{not json', enc('x'), { confirmedWGS84: true })).rejects.toThrow();
  });
});
