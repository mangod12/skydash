import { describe, it, expect } from 'vitest';
import { renderTrainingAgenda } from './trainingAgendaHtml';

const chapter = (over = {}) => ({
  ordinal: 1,
  kind: 'source',
  artifactDigest: 'artifact-a',
  sourceDigest: 'source-a',
  discussed: 2,
  undiscussedObservations: 1,
  items: [
    { kind: 'Question', time: 12.5, timelineOrdinal: 3, text: 'Why the climb?' },
    { kind: 'Follow-up', time: 40, timelineOrdinal: 7, text: 'Check the battery trend' },
  ],
  ...over,
});

const checked = (over = {}) => ({
  exact_manifest_sha256: 'manifest-a',
  expected_manifest_digest_matched: true,
  bundles: [{ ordinal: 1 }, { ordinal: 2 }],
  ...over,
});

describe('renderTrainingAgenda', () => {
  it('renders a static document with a CSP and no scripts or external assets', () => {
    const html = renderTrainingAgenda([chapter()], checked());
    expect(html.startsWith('<!doctype html>')).toBe(true);
    expect(html).toContain("default-src 'none'");
    expect(html).not.toContain('<script');
    expect(html).not.toContain('http://');
    expect(html).not.toContain('https://');
  });

  it('lists each eligible marker with its time, timeline position and quoted text', () => {
    const html = renderTrainingAgenda([chapter()], checked());
    expect(html).toContain('Question at 12.5 source seconds');
    expect(html).toContain('Validated chronological timeline position 3');
    expect(html).toContain('Why the climb?');
    expect(html).toContain('2 eligible markers in this original. Omitted: 2 marked discussed of any kind; 1 undiscussed Observation markers.');
  });

  it('says an empty original is not a pass', () => {
    const html = renderTrainingAgenda([chapter({ items: [] })], checked());
    expect(html).toContain('No Question or Follow-up marker is currently marked undiscussed in this original. Other excluded review state may still contain work.');
  });

  it('explains a notebook original instead of treating it as an empty timeline', () => {
    const html = renderTrainingAgenda([chapter({ kind: 'notebook', items: [] })], checked());
    expect(html).toContain('Not applicable: this notebook original contains saved window copies');
    expect(html).not.toContain('Primary A');
  });

  it('says when the manifest expectation was supplied and when it was not', () => {
    expect(renderTrainingAgenda([chapter()], checked())).toContain('Caller manifest expectation matched; independence is not verified.');
    expect(renderTrainingAgenda([chapter()], checked({ expected_manifest_digest_matched: false }))).toContain('No independent manifest expectation supplied.');
  });

  it('escapes reviewer text and keeps it as data, not markup', () => {
    const html = renderTrainingAgenda([chapter({ items: [{ kind: 'Question', time: 1, timelineOrdinal: 1, text: '<b>bold</b> & "quoted"' }] })], checked());
    expect(html).not.toContain('<b>bold</b>');
    expect(html).toContain('&lt;b&gt;bold&lt;/b&gt; &amp; &quot;quoted&quot;');
  });

  it('states that marked-discussed is a saved checkbox, not completion', () => {
    const html = renderTrainingAgenda([chapter()], checked());
    expect(html).toContain('Marked discussed is a saved checkbox assertion, not verified completion.');
    expect(html).toContain('This is not a complete debrief or backup.');
  });
});
