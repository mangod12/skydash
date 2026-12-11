import { describe, it, expect, beforeEach, vi } from 'vitest';

const store = {};
beforeEach(() => {
  vi.resetModules();
  for (const k of Object.keys(store)) delete store[k];
  vi.stubGlobal('localStorage', {
    getItem: (k) => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: (k) => { delete store[k]; },
  });
});

const rule = (id, extra = {}) => ({
  id, name: 'Rule ' + id, type: 'battery_low', enabled: true,
  config: { threshold: 20 }, severity: 'warning', cooldownMs: 30000, lastTriggered: 0, ...extra,
});

describe('alert rule persistence', () => {
  it('keeps a rule the operator added across a reload', async () => {
    const first = await import('./alertRulesStore');
    first.useAlertRulesStore.getState().addRule({ name: 'Gate battery', type: 'battery_low', enabled: true, config: { threshold: 25 }, severity: 'critical', cooldownMs: 15000 });
    vi.resetModules();
    const second = await import('./alertRulesStore');
    const saved = second.useAlertRulesStore.getState().rules.find((r) => r.name === 'Gate battery');
    expect(saved).toMatchObject({ type: 'battery_low', severity: 'critical', config: { threshold: 25 } });
  });

  it('keeps a threshold the operator changed', async () => {
    const first = await import('./alertRulesStore');
    first.useAlertRulesStore.getState().updateRule('bat-30', { config: { threshold: 42 } });
    vi.resetModules();
    const second = await import('./alertRulesStore');
    expect(second.useAlertRulesStore.getState().rules.find((r) => r.id === 'bat-30').config).toEqual({ threshold: 42 });
  });

  it('drops malformed saved rules and restores any missing default', async () => {
    store['skydash_alert_rules'] = JSON.stringify({
      version: 1,
      rules: [rule('custom-1'), { id: 'broken' }, rule('bad-type', { type: 'nonsense' })],
    });
    const { useAlertRulesStore } = await import('./alertRulesStore');
    const ids = useAlertRulesStore.getState().rules.map((r) => r.id);
    expect(ids).toContain('custom-1');
    expect(ids).not.toContain('broken');
    expect(ids).not.toContain('bad-type');
    for (const id of ['bat-30', 'bat-15', 'sig-50', 'alt-120', 'spd-15', 'geo-any']) expect(ids).toContain(id);
  });

  it('ignores a payload from another schema version', async () => {
    store['skydash_alert_rules'] = JSON.stringify({ version: 99, rules: [rule('custom-1')] });
    const { useAlertRulesStore } = await import('./alertRulesStore');
    expect(useAlertRulesStore.getState().rules.map((r) => r.id)).not.toContain('custom-1');
  });

  it('reads only the signed-in account rules', async () => {
    store['skydash_user'] = JSON.stringify({ username: 'anshaj' });
    store['skydash_alert_rules::anshaj'] = JSON.stringify({ version: 1, rules: [rule('mine')] });
    store['skydash_alert_rules'] = JSON.stringify({ version: 1, rules: [rule('theirs')] });
    const { useAlertRulesStore } = await import('./alertRulesStore');
    const ids = useAlertRulesStore.getState().rules.map((r) => r.id);
    expect(ids).toContain('mine');
    expect(ids).not.toContain('theirs');
  });
});
