export type ConditionOperator =
  | 'equals'
  | 'not_equals'
  | 'contains'
  | 'not_contains'
  | 'starts_with'
  | 'ends_with'
  | 'gt'
  | 'lt'
  | 'gte'
  | 'lte'
  | 'is_empty'
  | 'is_not_empty'
  | 'exists'
  | 'not_exists'
  | 'date_before'
  | 'date_after'
  | 'is_true'
  | 'is_false';

export interface ConditionRule {
  field: string;
  operator: ConditionOperator;
  value?: unknown;
}

export interface ConditionGroup {
  logic: 'AND' | 'OR';
  rules: Array<ConditionRule | ConditionGroup>;
}

const SENSITIVE_KEY_PATTERN = /(password|secret|token|apikey|api_key|authorization|cookie|private_key)/i;

export function redactSensitivePayload(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => redactSensitivePayload(item));
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = SENSITIVE_KEY_PATTERN.test(k) ? '[REDACTED]' : redactSensitivePayload(v);
    }
    return out;
  }
  return value;
}

export function resolvePath(context: Record<string, unknown>, path: string): unknown {
  return path.split('.').reduce<unknown>((acc, key) => {
    if (acc && typeof acc === 'object' && key in (acc as Record<string, unknown>)) {
      return (acc as Record<string, unknown>)[key];
    }
    return undefined;
  }, context);
}

export function evaluateRule(rule: ConditionRule, context: Record<string, unknown>): boolean {
  const actual = resolvePath(context, rule.field);
  const expected = rule.value;

  switch (rule.operator) {
    case 'equals':
      return actual === expected || String(actual ?? '') === String(expected ?? '');
    case 'not_equals':
      return !(actual === expected || String(actual ?? '') === String(expected ?? ''));
    case 'contains':
      return String(actual ?? '').toLowerCase().includes(String(expected ?? '').toLowerCase());
    case 'not_contains':
      return !String(actual ?? '').toLowerCase().includes(String(expected ?? '').toLowerCase());
    case 'starts_with':
      return String(actual ?? '').toLowerCase().startsWith(String(expected ?? '').toLowerCase());
    case 'ends_with':
      return String(actual ?? '').toLowerCase().endsWith(String(expected ?? '').toLowerCase());
    case 'gt':
      return Number(actual) > Number(expected);
    case 'lt':
      return Number(actual) < Number(expected);
    case 'gte':
      return Number(actual) >= Number(expected);
    case 'lte':
      return Number(actual) <= Number(expected);
    case 'is_empty':
      return actual === undefined || actual === null || String(actual).trim() === '';
    case 'is_not_empty':
      return actual !== undefined && actual !== null && String(actual).trim() !== '';
    case 'exists':
      return actual !== undefined && actual !== null;
    case 'not_exists':
      return actual === undefined || actual === null;
    case 'date_before':
      return new Date(String(actual)).getTime() < new Date(String(expected)).getTime();
    case 'date_after':
      return new Date(String(actual)).getTime() > new Date(String(expected)).getTime();
    case 'is_true':
      return actual === true || actual === 'true';
    case 'is_false':
      return actual === false || actual === 'false';
    default:
      return false;
  }
}

export function evaluateConditionGroup(
  group: ConditionGroup,
  context: Record<string, unknown>
): boolean {
  if (!group.rules.length) return true;
  const evalItem = (item: ConditionRule | ConditionGroup): boolean =>
    'logic' in item ? evaluateConditionGroup(item, context) : evaluateRule(item, context);

  return group.logic === 'AND' ? group.rules.every(evalItem) : group.rules.some(evalItem);
}
