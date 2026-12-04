// Usage: NODE_PATH=$(npm root -g) node scripts/screenshot.cjs <url> <out.png> [width] [height]
const { chromium } = require('playwright');

(async () => {
  const [url, out, w = '1400', h = '900'] = process.argv.slice(2);
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: Number(w), height: Number(h) } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.screenshot({ path: out, fullPage: true });
  await browser.close();
  if (errors.length) { console.error('Page errors:\n' + errors.join('\n')); process.exit(1); }
  console.log(`Saved ${out}`);
})();
