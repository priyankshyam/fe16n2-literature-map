import { test } from 'node:test';
import assert from 'node:assert/strict';
import { APP_NAME } from '../src/main.ts';

test('app name', () => {
  assert.equal(APP_NAME, 'Fe16N2 Literature Map');
});
