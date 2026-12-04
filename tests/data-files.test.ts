import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validateData, formatIssue, type DataFiles } from '../src/core/validate.ts';

test('the real dataset in data/ passes the data check', () => {
  const read = (n: string) => readFileSync(new URL(`../data/${n}.csv`, import.meta.url), 'utf8');
  const files: DataFiles = {
    sources: read('sources'), samples: read('samples'), measurements: read('measurements'),
    debates: read('debates'), constants: read('constants'),
  };
  const issues = validateData(files);
  assert.deepEqual(issues.map(formatIssue), []);
});
