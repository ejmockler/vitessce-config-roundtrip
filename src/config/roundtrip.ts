import { upgradeAndParse } from '@vitessce/schemas';

/** A Vitessce view configuration, as plain JSON. */
export interface ViewConfig {
  version: string;
  name: string;
  description?: string;
  initStrategy: string;
  datasets: unknown[];
  coordinationSpace?: Record<string, Record<string, unknown>>;
  layout: LayoutItem[];
  [key: string]: unknown;
}

export interface LayoutItem {
  component: string;
  coordinationScopes?: Record<string, string | string[]>;
  [key: string]: unknown;
}

export type ParseResult =
  | { ok: true; config: ViewConfig; upgradedFrom: string | null }
  | { ok: false; error: string };

export interface CoordinationChange {
  type: string;
  scope: string;
  before: unknown;
  after: unknown;
}

/**
 * Scopes that a view refers to but the coordination space does not define.
 * Vitessce's schema accepts these, and the view then silently falls back to
 * a default, so an imported file is checked for them here.
 */
export function danglingScopes(config: ViewConfig): string[] {
  const space = config.coordinationSpace ?? {};
  const missing: string[] = [];
  config.layout.forEach((view, i) => {
    for (const [type, ref] of Object.entries(view.coordinationScopes ?? {})) {
      for (const scope of Array.isArray(ref) ? ref : [ref]) {
        if (!(type in space) || !(scope in space[type])) {
          missing.push(`layout[${i}] (${view.component}): ${type} "${scope}"`);
        }
      }
    }
  });
  return missing;
}

/** One line per schema problem, rather than the raw validator output. */
function describe(e: unknown): string {
  const issues = (e as { issues?: { path: PropertyKey[]; message: string }[] }).issues;
  if (!Array.isArray(issues)) return (e as Error).message;
  return issues
    .slice(0, 5)
    .map((i) => `${i.path.map(String).join('.') || 'configuration'}: ${i.message}`)
    .concat(issues.length > 5 ? [`and ${issues.length - 5} more`] : [])
    .join('; ');
}

/**
 * Read a view configuration from text. The text is validated against
 * Vitessce's own schema, which also upgrades configurations written for
 * an older schema version to the latest one.
 */
export function parseConfig(text: string): ParseResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch (e) {
    return { ok: false, error: `Not valid JSON: ${(e as Error).message}` };
  }
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: 'A view configuration must be a JSON object.' };
  }
  const from = (raw as { version?: unknown }).version;
  let config: ViewConfig;
  try {
    config = upgradeAndParse(raw) as ViewConfig;
  } catch (e) {
    return { ok: false, error: `Not a valid view configuration: ${describe(e)}` };
  }
  const missing = danglingScopes(config);
  if (missing.length > 0) {
    return {
      ok: false,
      error: `Views refer to coordination scopes that are not defined: ${missing.join('; ')}`,
    };
  }
  return {
    ok: true,
    config,
    upgradedFrom: typeof from === 'string' && from !== config.version ? from : null,
  };
}

function sortKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (value !== null && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return Object.fromEntries(entries.map(([k, v]) => [k, sortKeys(v)]));
  }
  return value;
}

/**
 * Write a view configuration as text. Keys are sorted, so two equal
 * configurations always produce the same text and exported files diff cleanly.
 */
export function serializeConfig(config: ViewConfig): string {
  return `${JSON.stringify(sortKeys(config), null, 2)}\n`;
}

export function getCoordinationValue(config: ViewConfig, type: string, scope: string): unknown {
  return config.coordinationSpace?.[type]?.[scope];
}

/** Return a copy of the configuration with one coordination value replaced. */
export function setCoordinationValue(
  config: ViewConfig,
  type: string,
  scope: string,
  value: unknown,
): ViewConfig {
  const space = config.coordinationSpace ?? {};
  return {
    ...config,
    coordinationSpace: { ...space, [type]: { ...space[type], [scope]: value } },
  };
}

const same = (a: unknown, b: unknown) =>
  JSON.stringify(sortKeys(a)) === JSON.stringify(sortKeys(b));

/**
 * Coordination values that differ between two configurations. A scope that
 * exists on one side only is reported with `undefined` on the other.
 */
export function diffCoordination(before: ViewConfig, after: ViewConfig): CoordinationChange[] {
  const a = before.coordinationSpace ?? {};
  const b = after.coordinationSpace ?? {};
  const changes: CoordinationChange[] = [];
  for (const type of [...new Set([...Object.keys(a), ...Object.keys(b)])].sort()) {
    const scopes = new Set([...Object.keys(a[type] ?? {}), ...Object.keys(b[type] ?? {})]);
    for (const scope of [...scopes].sort()) {
      const x = a[type]?.[scope];
      const y = b[type]?.[scope];
      if (!same(x, y)) changes.push({ type, scope, before: x, after: y });
    }
  }
  return changes;
}

/**
 * Vitessce fills in a default for every coordination value a configuration
 * leaves out, and reports them through onConfigChange. Those are not changes
 * the person made, so the baseline takes each such value the first time it
 * appears. Values the baseline already holds are kept.
 */
export function adoptDefaults(baseline: ViewConfig, live: ViewConfig): ViewConfig {
  const base = baseline.coordinationSpace ?? {};
  let space: Record<string, Record<string, unknown>> | null = null;
  for (const [type, scopes] of Object.entries(live.coordinationSpace ?? {})) {
    for (const [scope, value] of Object.entries(scopes)) {
      if (base[type] && scope in base[type]) continue;
      space ??= { ...base };
      space[type] = { ...space[type], [scope]: value };
    }
  }
  return space ? { ...baseline, coordinationSpace: space } : baseline;
}
