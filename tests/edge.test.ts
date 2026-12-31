import test from 'node:test';
import assert from 'node:assert/strict';
import { defaultOptions, redactEnvText, redactJsonText } from '../src/redact.ts';

test('keeps export prefix and quote style', () => {
  const options = { ...defaultOptions(), keys: ['API_TOKEN'] };
  const result = redactEnvText('export API_TOKEN="abc123"\nPLAIN=ok\n', options);
  assert.equal(result.text, 'export API_TOKEN="***"\nPLAIN=ok\n');
  assert.equal(result.count, 1);
});

test('leaves empty values untouched', () => {
  const result = redactEnvText('SECRET=\n', defaultOptions());
  assert.equal(result.text, 'SECRET=\n');
  assert.equal(result.count, 0);
});

test('walks arrays in json', () => {
  const result = redactJsonText('{"items":[{"secret":"abc"}]}', defaultOptions());
  assert.match(result.text, /\*\*\*/);
  assert.equal(result.count, 1);
});
