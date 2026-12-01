import {DECEMBER_POLICY_VERSION,DECEMBER_START,decemberConfig} from './decemberPolicy.js';
import {NOVEMBER_POLICY_VERSION,NOVEMBER_START,novemberConfig} from './novemberPolicy.js';
import { OCTOBER_POLICY_VERSION, OCTOBER_POLICY_MONTH, octoberConfig } from './octoberPolicy.js';
import { CURRENT_POLICY_VERSION } from './policyEngine.js';
import {
  SEPTEMBER_POLICY_MONTH,
  SEPTEMBER_POLICY_VERSION,
  septemberConfig,
} from './septemberPolicy.js';

export const POLICY_HISTORY_CONFIG_KEY = 'policy_history_v1';
export const POLICY_READY_MONTHS_KEY = 'policy_ready_months';
// Months already operated before the monthly readiness workflow was introduced.
export const POLICY_READINESS_START_MONTH = '2026-10';

export function isPolicyInputBlocked(month, { loaded = false, readyMonths = [], blockedMonths = [] } = {}) {
  if (!loaded || !/^\d{4}-(0[1-9]|1[0-2])$/.test(String(month))) return true;
  if (blockedMonths.includes(month)) return true;
  return month >= POLICY_READINESS_START_MONTH && !readyMonths.includes(month);
}

export function policyInputPendingLabel(month) {
  return `${Number(String(month).slice(5, 7))}월 정책 입력 전`;
}

export const BUILTIN_POLICY_PERIODS = Object.freeze([
  Object.freeze({
    version: CURRENT_POLICY_VERSION,
    effectiveFrom: '0000-01-01',
    strategy: 'snapshot',
    baseVersion: CURRENT_POLICY_VERSION,
  }),
  Object.freeze({
    version: SEPTEMBER_POLICY_VERSION,
    effectiveFrom: `${SEPTEMBER_POLICY_MONTH}-01`,
    strategy: 'september-v1',
    baseVersion: CURRENT_POLICY_VERSION,
  }),
  Object.freeze({version:OCTOBER_POLICY_VERSION,effectiveFrom:`${OCTOBER_POLICY_MONTH}-01`,strategy:'october-v1',baseVersion:CURRENT_POLICY_VERSION}),
  Object.freeze({version:NOVEMBER_POLICY_VERSION,effectiveFrom:NOVEMBER_START,strategy:'november-v1',baseVersion:CURRENT_POLICY_VERSION}),
  Object.freeze({version:DECEMBER_POLICY_VERSION,effectiveFrom:DECEMBER_START,strategy:'december-v1',baseVersion:CURRENT_POLICY_VERSION}),
]);

function normalizedDate(value = '') {
  const text = String(value || '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return text;
  if (/^\d{4}-\d{2}$/.test(text)) return `${text}-01`;
  return '0000-01-01';
}

export function policyPeriodFor(value = '') {
  const date = normalizedDate(value);
  return [...BUILTIN_POLICY_PERIODS]
    .reverse()
    .find(period => date >= period.effectiveFrom) || BUILTIN_POLICY_PERIODS[0];
}

export function isSeptemberPolicyActive(value = '') {
  return policyPeriodFor(value).version === SEPTEMBER_POLICY_VERSION;
}

export function isConfirmedMonthlyPolicy(value='') {
  return [SEPTEMBER_POLICY_VERSION,OCTOBER_POLICY_VERSION,NOVEMBER_POLICY_VERSION,DECEMBER_POLICY_VERSION].includes(policyPeriodFor(value).version);
}

// Display only: do not infer or activate a new month's payment policy.
export function policyDisplayFor(month) {
  const period = policyPeriodFor(month);
  const policyMonth = period.version.slice(0, 7);
  return {
    version: period.version,
    label: `${policyMonth} 지급기준`,
    carriedForward: String(month).slice(0, 7) > policyMonth,
  };
}

export function resolvePolicyConfigForMonth(month, legacyConfig = {}, history = null) {
  const period = policyPeriodFor(month);
  const frozenBase = history?.baseSnapshots?.[period.baseVersion]
    || history?.base_snapshots?.[period.baseVersion]
    || legacyConfig;
  const base = { ...legacyConfig, ...(frozenBase || {}) };

  if (period.strategy === 'december-v1') return decemberConfig(octoberConfig(base));
  if (period.strategy === 'november-v1') return novemberConfig(octoberConfig(base));
  if (period.strategy === 'october-v1') return octoberConfig(base);
  if (period.strategy === 'september-v1') return septemberConfig(base);
  return { ...base, policyVersion: period.version };
}

function currentLocalMonth() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

export function isPolicyConfigReadOnly(month, currentMonth = currentLocalMonth()) {
  return String(month || '') < String(currentMonth || '') || isConfirmedMonthlyPolicy(month);
}
