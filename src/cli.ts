import { readFileSync, writeFileSync } from 'node:fs';
import { extname } from 'node:path';
import { defaultOptions, redactEnvText, redactJsonText, type RedactOptions } from './redact.ts';

type CliOptions = {
  input: string;
  keys: string[];
  patterns: string[];
  mask: string;
  keep: number;
  write: boolean;
  format: string;
};

function printHelp(): void {
  process.stdout.write(
    'usage: env-redact <file> [--keys A,B] [--pattern REGEX] [--mask TEXT] [--keep N] [--write] [--format env|json]\n',
  );
}

function parseArgs(argv: string[]): CliOptions {
  const options: CliOptions = { input: '', keys: [], patterns: [], mask: '***', keep: 0, write: false, format: 'auto' };
  const positional: string[] = [];
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === '--keys') {
      index += 1;
      options.keys = (argv[index] ?? '')
        .split(',')
        .map((item) => item.trim())
        .filter((item) => item.length > 0);
    } else if (arg === '--pattern') {
      index += 1;
      options.patterns.push(argv[index] ?? '');
    } else if (arg === '--mask') {
      index += 1;
      options.mask = argv[index] ?? '***';
    } else if (arg === '--keep') {
      index += 1;
      const parsed = Number.parseInt(argv[index] ?? '0', 10);
      options.keep = Number.isNaN(parsed) ? 0 : Math.max(0, parsed);
    } else if (arg === '--write') {
      options.write = true;
    } else if (arg === '--format') {
      index += 1;
      const value = argv[index] ?? 'auto';
      options.format = value === 'env' || value === 'json' ? value : 'auto';
    } else if (arg === '--help' || arg === '-h') {
      printHelp();
      process.exit(0);
    } else {
      positional.push(arg);
    }
  }
  options.input = positional[0] ?? '';
  return options;
}

function resolveFormat(format: string, path: string): 'env' | 'json' {
  if (format === 'env' || format === 'json') {
    return format;
  }
  return extname(path).toLowerCase() === '.json' ? 'json' : 'env';
}

function buildOptions(options: CliOptions): RedactOptions {
  const base = defaultOptions();
  const patterns = options.patterns.filter((item) => item.length > 0).map((item) => new RegExp(item, 'i'));
  return {
    keys: options.keys,
    patterns: patterns.length > 0 ? patterns : base.patterns,
    mask: options.mask,
    keepPrefix: options.keep,
  };
}

function main(argv: string[]): number {
  const options = parseArgs(argv);
  if (options.input === '') {
    printHelp();
    return 2;
  }
  const source = readFileSync(options.input, 'utf8');
  const format = resolveFormat(options.format, options.input);
  const redactOptions = buildOptions(options);
  const result = format === 'json' ? redactJsonText(source, redactOptions) : redactEnvText(source, redactOptions);
  const output = result.text.endsWith('\n') ? result.text : result.text + '\n';
  if (options.write) {
    writeFileSync(options.input, output, 'utf8');
  } else {
    process.stdout.write(output);
  }
  process.stderr.write('redacted ' + result.count + ' value(s)\n');
  return 0;
}

process.exitCode = main(process.argv.slice(2));
