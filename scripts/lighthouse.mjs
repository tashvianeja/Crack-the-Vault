/**
 * Runs Lighthouse (mobile and desktop presets) against a running production
 * server and writes the scores to reports/lighthouse.md, with the full HTML
 * reports next to it in reports/lighthouse/.
 *
 *   npm run build && npm start        (in one terminal)
 *   npm run lighthouse [baseUrl]      (in another; default http://localhost:3000)
 */
import { mkdir, writeFile } from 'node:fs/promises';
import * as chromeLauncher from 'chrome-launcher';
import lighthouse from 'lighthouse';
import desktopConfig from 'lighthouse/core/config/desktop-config.js';

const base = process.argv[2] ?? 'http://localhost:3000';
const outDir = 'reports/lighthouse';
await mkdir(outDir, { recursive: true });

const categories = ['performance', 'accessibility', 'best-practices', 'seo'];
const runs = [
  { name: 'mobile', config: undefined },
  { name: 'desktop', config: desktopConfig },
];

const chrome = await chromeLauncher.launch({ chromeFlags: ['--headless=new', '--no-sandbox'] });
const rows = [];
const details = [];
try {
  for (const run of runs) {
    const result = await lighthouse(
      base,
      { port: chrome.port, output: 'html', onlyCategories: categories, logLevel: 'error' },
      run.config,
    );
    if (!result) throw new Error(`Lighthouse returned nothing for ${run.name}`);
    await writeFile(`${outDir}/${run.name}.html`, result.report);
    const { lhr } = result;
    const score = (id) => Math.round((lhr.categories[id]?.score ?? 0) * 100);
    rows.push(`| ${run.name} | ${categories.map(score).join(' | ')} |`);

    const metric = (id) => lhr.audits[id]?.displayValue ?? 'n/a';
    details.push(
      `- ${run.name}: first contentful paint ${metric('first-contentful-paint')}, ` +
        `largest contentful paint ${metric('largest-contentful-paint')}, ` +
        `total blocking time ${metric('total-blocking-time')}, ` +
        `layout shift ${metric('cumulative-layout-shift')}`,
    );
    const failing = Object.values(lhr.audits)
      .filter((a) => a.score !== null && a.score < 0.9 && a.scoreDisplayMode !== 'informative' && a.scoreDisplayMode !== 'notApplicable' && a.scoreDisplayMode !== 'manual')
      .map((a) => `  - ${a.title} (${Math.round((a.score ?? 0) * 100)})`);
    if (failing.length) details.push(`  Audits under 90:`, ...failing);
  }
} finally {
  await chrome.kill();
}

const md = [
  '# Lighthouse',
  '',
  `Run against ${base} (production build) on ${new Date().toISOString().slice(0, 10)}.`,
  'Full reports: reports/lighthouse/mobile.html and reports/lighthouse/desktop.html.',
  '',
  `| Preset | ${categories.map((c) => c.replace('-', ' ')).join(' | ')} |`,
  `|---|${categories.map(() => '---').join('|')}|`,
  ...rows,
  '',
  ...details,
  '',
].join('\n');
await writeFile('reports/lighthouse.md', md);
console.log(md);
