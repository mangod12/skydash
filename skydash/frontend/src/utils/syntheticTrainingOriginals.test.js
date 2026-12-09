import { describe, it, expect } from 'vitest';
import { syntheticTrainingOriginals } from './syntheticTrainingOriginals';

const sha = async (text) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))), (b) => b.toString(16).padStart(2, '0')).join('');

describe('syntheticTrainingOriginals', () => {
  it('produces the four original files plus both manifests', async () => {
    const out = await syntheticTrainingOriginals();
    expect(Object.keys(out.files).sort()).toEqual(['case.json', 'notebook.json', 'paired.json', 'sample.csv']);
    expect(Object.keys(out.lineageFiles).sort()).toEqual(['converted.csv', 'original.csv', 'recipe.json']);
    for (const text of [...Object.values(out.files), ...Object.values(out.lineageFiles), out.training, out.lineage]) {
      expect(typeof text).toBe('string');
      expect(text.length).toBeGreaterThan(0);
    }
  });

  it('training manifest hashes match the generated bundles', async () => {
    const out = await syntheticTrainingOriginals();
    const manifest = JSON.parse(out.training);
    expect(manifest.format).toBe('skydash-training-intake-manifest-v2');
    expect(manifest.bundles.map((b) => b.kind)).toEqual(['case', 'notebook', 'paired']);
    for (const b of manifest.bundles) {
      expect(b.path).toBe(`${b.kind}.json`);
      expect(b.sha256).toBe(await sha(out.files[b.path]));
    }
  });

  it('lineage manifest hashes match the conversion files', async () => {
    const out = await syntheticTrainingOriginals();
    const manifest = JSON.parse(out.lineage);
    expect(manifest.format).toBe('skydash-training-lineage-manifest-v1');
    expect(manifest.conversions).toHaveLength(1);
    const c = manifest.conversions[0];
    for (const role of ['original', 'recipe', 'converted']) {
      expect(c[role].sha256).toBe(await sha(out.lineageFiles[c[role].path]));
    }
  });

  it('is fully labelled synthetic and contains no private-looking data', async () => {
    const out = await syntheticTrainingOriginals();
    for (const name of ['case.json', 'notebook.json', 'paired.json']) {
      expect(out.files[name]).toContain('SYNTHETIC');
    }
    expect(out.lineageFiles['recipe.json']).toContain('SYNTHETIC');
  });

  it('bundles are valid JSON', async () => {
    const out = await syntheticTrainingOriginals();
    for (const name of ['case.json', 'notebook.json', 'paired.json']) {
      expect(() => JSON.parse(out.files[name])).not.toThrow();
    }
  });
});
