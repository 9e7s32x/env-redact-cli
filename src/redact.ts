export type RedactOptions = {
  keys: string[];
  patterns: RegExp[];
  mask: string;
  keepPrefix: number;
};

export type EnvEntry = {
  key: string;
  value: string;
  quote: string;
  prefix: string;
  raw: string | null;
};

const DEFAULT_SOURCES: string[] = [
  'token',
  'secret',
  'password',
  'passwd',
  'api[-_]?key',
  'credential',
  'private[-_]?key',
  'authorization',
];

export function defaultPatterns(): RegExp[] {
  return DEFAULT_SOURCES.map((source) => new RegExp(source, 'i'));
}

export function defaultOptions(): RedactOptions {
  return { keys: [], patterns: defaultPatterns(), mask: '***', keepPrefix: 0 };
}

export function maskValue(value: string, keepPrefix: number, mask: string): string {
  const text = value.trim();
  if (text.length === 0) {
    return text;
  }
  const visible = Math.max(0, Math.min(keepPrefix, text.length - 1));
  return text.slice(0, visible) + mask;
}

export function shouldRedact(key: string, options: RedactOptions): boolean {
  const normalized = key.trim();
  if (normalized.length === 0) {
    return false;
  }
  const explicit = options.keys.some((candidate) => candidate.toLowerCase() === normalized.toLowerCase());
  if (explicit) {
    return true;
  }
  return options.patterns.some((pattern) => {
    pattern.lastIndex = 0;
    return pattern.test(normalized);
  });
}

export function parseEnv(text: string): EnvEntry[] {
  return text.split(/\r?\n/).map((line) => {
    const match = /^(\s*)(export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(line);
    if (match === null) {
      return { key: '', value: '', quote: '', prefix: '', raw: line };
    }
    const indent = match[1] ?? '';
    const prefix = indent + (match[2] ?? '');
    const key = match[3];
    let rest = (match[4] ?? '').trim();
    let quote = '';
    if (rest.length >= 2) {
      const first = rest[0];
      const last = rest[rest.length - 1];
      if ((first === '"' || first === "'") && first === last) {
        quote = first;
        rest = rest.slice(1, -1);
      }
    }
    return { key, value: rest, quote, prefix, raw: null };
  });
}

export function formatEnvEntry(entry: EnvEntry): string {
  if (entry.raw !== null) {
    return entry.raw;
  }
  return entry.prefix + entry.key + '=' + entry.quote + entry.value + entry.quote;
}

export function redactEnvText(text: string, options: RedactOptions): { text: string; count: number } {
  let count = 0;
  const entries = parseEnv(text).map((entry) => {
    if (entry.raw !== null || entry.value.length === 0 || !shouldRedact(entry.key, options)) {
      return entry;
    }
    count += 1;
    return { ...entry, value: maskValue(entry.value, options.keepPrefix, options.mask) };
  });
  return { text: entries.map(formatEnvEntry).join('\n'), count };
}

export function redactJsonValue(value: unknown, options: RedactOptions, depth = 0): unknown {
  if (depth > 32) {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => redactJsonValue(item, options, depth + 1));
  }
  if (value !== null && typeof value === 'object') {
    const output: Record<string, unknown> = {};
    for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
      if (typeof child === 'string' && shouldRedact(key, options)) {
        output[key] = maskValue(child, options.keepPrefix, options.mask);
      } else {
        output[key] = redactJsonValue(child, options, depth + 1);
      }
    }
    return output;
  }
  return value;
}

export function countRedacted(before: unknown, after: unknown): number {
  if (typeof before === 'string' && typeof after === 'string') {
    return before === after ? 0 : 1;
  }
  if (Array.isArray(before) && Array.isArray(after)) {
    return before.reduce((sum, item, index) => sum + countRedacted(item, after[index]), 0);
  }
  if (before !== null && after !== null && typeof before === 'object' && typeof after === 'object') {
    return Object.keys(before as Record<string, unknown>).reduce(
      (sum, key) => sum + countRedacted((before as Record<string, unknown>)[key], (after as Record<string, unknown>)[key]),
      0,
    );
  }
  return 0;
}

export function redactJsonText(text: string, options: RedactOptions): { text: string; count: number } {
  const parsed = JSON.parse(text) as unknown;
  const redacted = redactJsonValue(parsed, options);
  return { text: JSON.stringify(redacted, null, 2), count: countRedacted(parsed, redacted) };
}
