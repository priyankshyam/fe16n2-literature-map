// Check the dataset in data/ against docs/schema.md. Usage: npm run validate
import { readFileSync } from 'node:fs';
import { validateData, formatIssue, type DataFiles } from '../src/core/validate.ts';

const read = (name: string) => readFileSync(new URL(`../data/${name}.csv`, import.meta.url), 'utf8');
const files: DataFiles = {
  sources: read('sources'), samples: read('samples'), measurements: read('measurements'),
  debates: read('debates'), constants: read('constants'),
};
const issues = validateData(files);
if (issues.length === 0) {
  console.log('Data check passed: no issues.');
} else {
  for (const i of issues) console.error(formatIssue(i));
  console.error(`\nData check failed: ${issues.length} issue(s). See docs/schema.md for the rules.`);
  process.exit(1);
}
