// Compile TypeScript to dist/js and copy the static files into dist/.
import { execSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';

rmSync('dist', { recursive: true, force: true });
execSync('tsc -p .', { stdio: 'inherit' });
mkdirSync('dist', { recursive: true });
for (const f of ['index.html', 'styles.css']) cpSync(f, `dist/${f}`);
if (existsSync('data')) cpSync('data', 'dist/data', { recursive: true });
console.log('Built dist/');
