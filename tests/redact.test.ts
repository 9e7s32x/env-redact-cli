import test from 'node:test';
import assert from 'node:assert/strict';
import { defaultOptions, maskValue, parseEnv, redactEnvText, redactJsonText, shouldRedact } from '../src/redact.ts';

test('parses export lines and quote style', () => {
  const entries = parseEnv('export TOKEN="abc"\nPLAIN=ok\n');
  assert.equal(entries[0].key, 'TOKEN');
  assert.equal(entries[0].value, 'abc');
  assert.equal(entries[0].quote, '"');
  assert.equal(entries[0].prefix, 'export ');
  assert.equal(entries[1].value, 'ok');
});

test('keeps comments and blank lines', () => {
  const source = '# note\n\nTOKEN=abc\n';
  const result = redactEnvText(source, defaultOptions());
  assert.equal(result.text, '# note\n\nTOKEN=***\n');
  assert.equal(result.count, 1);
});

test('explicit keys are matched case-insensitively', () => {
  const options = { ...defaultOptions(), keys: ['custom_id'] };
  assert.equal(shouldRedact('CUSTOM_ID', options), true);
  assert.equal(shouldRedact('other', options), false);
});

test('mask keeps a prefix and hides the rest', () => {
  assert.equal(maskValue('abcdef', 2, '***'), 'ab***');
  assert.equal(maskValue('a', 3, '***'), '***');
});

test('redacts nested json without touching plain values', () => {
  const source = JSON.stringify({ name: 'build', token: 'abc123', nested: { password: 'p' } });
  const result = redactJsonText(source, defaultOptions());
  const parsed = JSON.parse(result.text) as Record<string, unknown>;
  assert.equal(parsed.name, 'build');
  assert.equal(parsed.token, '***');
  assert.equal(result.count, 2);
});

test('leaves empty env values alone', () => {
  const result = redactEnvText('SECRET=\n', defaultOptions());
  assert.equal(result.text, 'SECRET=\n');
  assert.equal(result.count, 0);
});
