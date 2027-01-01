import test from 'node:test';
import assert from 'node:assert/strict';
import { defaultOptions, redactEnvText } from '../src/redact.ts';

test('custom pattern redacts matching keys', () => {
  const options = { ...defaultOptions(), keys: [], patterns: [/^cache/i] };
  const result = redactEnvText('CACHE_KEY=abc\nHOME=/root\n', options);
  assert.equal(result.text, 'CACHE_KEY=***\nHOME=/root\n');
  assert.equal(result.count, 1);
});

test('custom pattern does not match unrelated keys', () => {
  const options = { ...defaultOptions(), keys: [], patterns: [/^cache/i] };
  const result = redactEnvText('HOME=/root\n', options);
  assert.equal(result.count, 0);
});
