import { create } from 'zustand';
import { scopedStorageKey } from '../utils/storageScope';

let nextRuleId = 0;

const DEFAULT_RULE_IDS = new Set([
  'bat-30', 'bat-15', 'sig-50', 'alt-120', 'spd-15', 'geo-any',
]);

const DEFAULT_RULES = [
  {
    id: 'bat-30', name: 'Low Battery Warning', type: 'battery_low',
    enabled: true, config: { threshold: 30 }, severity: 'warning',
    cooldownMs: 60000, lastTriggered: 0,
  },
  {
    id: 'bat-15', name: 'Critical Battery', type: 'battery_low',
    enabled: true, config: { threshold: 15 }, severity: 'critical',
    cooldownMs: 30000, lastTriggered: 0,
  },
  {
    id: 'sig-50', name: 'Weak Signal', type: 'signal_weak',
    enabled: true, config: { threshold: 50 }, severity: 'warning',
    cooldownMs: 60000, lastTriggered: 0,
  },
  {
    id: 'alt-120', name: 'Altitude Limit', type: 'altitude_limit',
    enabled: true, config: { maxAlt: 120 }, severity: 'info',
    cooldownMs: 30000, lastTriggered: 0,
  },
  {
    id: 'spd-15', name: 'Speed Limit', type: 'speed_limit',
    enabled: true, config: { maxSpeed: 15 }, severity: 'warning',
    cooldownMs: 30000, lastTriggered: 0,
  },
  {
    id: 'geo-any', name: 'Geofence Breach', type: 'geofence_breach',
    enabled: true, config: {}, severity: 'critical',
    cooldownMs: 30000, lastTriggered: 0,
  },
];

export const RULE_TYPES = [
  'battery_low', 'signal_weak', 'altitude_limit',
  'geofence_breach', 'proximity', 'speed_limit',
];

const STORAGE_KEY = 'skydash_alert_rules';
const STORAGE_VERSION = 1;
const SEVERITIES = ['info', 'warning', 'critical'];

function isRule(rule) {
  return Boolean(rule) && typeof rule === 'object'
    && typeof rule.id === 'string' && rule.id
    && typeof rule.name === 'string' && rule.name.trim()
    && RULE_TYPES.includes(rule.type)
    && typeof rule.enabled === 'boolean'
    && rule.config && typeof rule.config === 'object' && !Array.isArray(rule.config)
    && SEVERITIES.includes(rule.severity)
    && Number.isFinite(rule.cooldownMs);
}

// Rules an operator tuned are worth keeping across a reload; the defaults stay
// even when the saved set predates one of them.
function loadRules() {
  try {
    const raw = localStorage.getItem(scopedStorageKey(STORAGE_KEY));
    if (!raw) return DEFAULT_RULES;
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.version !== STORAGE_VERSION || !Array.isArray(parsed.rules)) return DEFAULT_RULES;
    const saved = parsed.rules.filter(isRule).map((rule) => ({ ...rule, lastTriggered: 0 }));
    const seen = new Set(saved.map((rule) => rule.id));
    const missingDefaults = DEFAULT_RULES.filter((rule) => !seen.has(rule.id));
    return [...saved, ...missingDefaults];
  } catch {
    return DEFAULT_RULES;
  }
}

function persistRules(rules) {
  try {
    localStorage.setItem(scopedStorageKey(STORAGE_KEY), JSON.stringify({ version: STORAGE_VERSION, rules }));
  } catch { /* storage blocked or over quota — rules still apply for this session */ }
}

export const isDefaultRule = (id) => DEFAULT_RULE_IDS.has(id);

/** A copy of the shipped rule, for resetting one an operator has tuned. */
export const defaultRuleFor = (id) => {
  const rule = DEFAULT_RULES.find((r) => r.id === id);
  return rule ? { ...rule, config: { ...rule.config } } : null;
};

/** True when a rule no longer matches the shipped version. */
export function isRuleModified(rule) {
  const base = defaultRuleFor(rule?.id);
  if (!base) return false;
  return rule.enabled !== base.enabled
    || rule.severity !== base.severity
    || rule.cooldownMs !== base.cooldownMs
    || JSON.stringify(rule.config || {}) !== JSON.stringify(base.config);
}

function save(set, rules) {
  set({ rules });
  persistRules(rules);
}

export const useAlertRulesStore = create((set, get) => ({
  rules: loadRules(),

  addRule: (rule) => save(set, [...get().rules, { ...rule, id: `rule-${Date.now()}-${++nextRuleId}`, lastTriggered: 0 }]),

  removeRule: (id) => save(set, get().rules.filter((r) => r?.id !== id)),

  updateRule: (id, patch) => save(set, get().rules.map((r) => (r?.id === id ? { ...r, ...patch, id: r.id } : r))),

  toggleRule: (id) => save(set, get().rules.map((r) => (r?.id === id ? { ...r, enabled: !r.enabled } : r))),

  // Put a tuned default back the way it shipped.
  resetRule: (id) => {
    const base = defaultRuleFor(id);
    if (!base) return;
    save(set, get().rules.map((r) => (r?.id === id ? { ...base, lastTriggered: 0 } : r)));
  },

  // Re-read for the account that just signed in.
  reload: () => set({ rules: loadRules() }),

  setLastTriggered: (id, time) => set((s) => ({
    rules: s.rules.map((r) => (r?.id === id ? { ...r, lastTriggered: time } : r)),
  })),

  getRules: () => get().rules,
}));
