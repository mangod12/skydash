import { describe, it, expect } from 'vitest';
import { renderPrivateTraining } from './privateTrainingHtml';

const report = (tag) => `<html><head><style>.x{color:red}</style></head><body><main><section aria-labelledby="sec"><h2 id="sec">Section ${tag}</h2><a href="#sec">jump</a></section></main></body></html>`;
const manifest = { format: 'x-v2', bundles: [{ kind: 'case' }, { kind: 'notebook' }, { kind: 'paired' }] };
const checked = () => ({
  bundle_count: 3,
  repeated_sources: [{ sha256: 'a'.repeat(64), references: [{ ordinal: 1, role: 'source' }, { ordinal: 3, role: 'primary' }] }],
  repeated_artifacts: [{ sha256: 'b'.repeat(64), ordinals: [1, 2] }],
});
const opts = { digest: 'd'.repeat(64) };

describe('renderPrivateTraining', () => {
  it('renders every bundle with namespaced ids and links', () => {
    const html = renderPrivateTraining(manifest, checked(), [report('A'), report('B'), report('C')], opts);
    expect(html.startsWith('<!doctype html>')).toBe(true);
    expect(html).toContain('3 explicitly listed original bundles');
    expect(html).toContain('Bundle 2: notebook');
    expect(html).toContain('id="bundle-2-sec"');
    expect(html).toContain('aria-labelledby="bundle-3-sec"');
    expect(html).toContain('href="#bundle-1-sec"');
    expect(html).toContain('.x{color:red}');
    expect(html).toContain('Bundle 1 source; Bundle 3 primary');
    expect(html).not.toContain('Explicit subset');
    expect(html).toContain('Manifest version 2');
    expect(html).toContain('No independent complete-manifest digest supplied.');
    expect(html).toContain('d'.repeat(64));
  });

  it('limits a subset to the selected bundles and reuse among them', () => {
    const html = renderPrivateTraining(manifest, checked(), [report('B'), report('C')], { ...opts, selectedOrdinals: [3, 2] });
    expect(html).toContain('Explicit subset: 2 of 3 listed originals');
    expect(html).toContain('2 explicitly listed original bundles');
    expect(html).toContain('Bundle 2: notebook');
    expect(html).toContain('Bundle 3: paired');
    expect(html).not.toContain('Bundle 1: case');
    expect(html).toContain('No exact CSV source hash is repeated');
    expect(html).toContain('No exact complete-artifact hash is repeated.');
  });

  it('notes a matched expected digest', () => {
    const html = renderPrivateTraining(manifest, checked(), [report('A'), report('B'), report('C')], { ...opts, expectedSha256: 'd'.repeat(64) });
    expect(html).toContain('Caller-supplied expected complete-manifest digest matched.');
  });

  it('rejects a report count that does not match the selection', () => {
    expect(() => renderPrivateTraining(manifest, checked(), [report('A')], opts)).toThrow('Report selection mismatch.');
    expect(() => renderPrivateTraining(manifest, checked(), 'x', opts)).toThrow('Report selection mismatch.');
  });

  it('rejects invalid ordinal selections', () => {
    const r = [report('A')];
    expect(() => renderPrivateTraining(manifest, checked(), r, { ...opts, selectedOrdinals: [4] })).toThrow();
    expect(() => renderPrivateTraining(manifest, checked(), r, { ...opts, selectedOrdinals: [] })).toThrow();
  });

  it('rejects a report without a main element', () => {
    const bad = ['<html><body>nope</body></html>', report('B'), report('C')];
    expect(() => renderPrivateTraining(manifest, checked(), bad, opts)).toThrow('Unsupported trusted report layout.');
  });

  it('escapes the bundle kind in chapter headings', () => {
    const m = { format: 'x-v1', bundles: [{ kind: '<img src=x>' }] };
    const c = { bundle_count: 1, repeated_sources: [], repeated_artifacts: [] };
    const html = renderPrivateTraining(m, c, [report('A')], opts);
    expect(html).not.toContain('<img src=x>');
    expect(html).toContain('&lt;img src=x&gt;');
  });
});
