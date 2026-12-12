// Renders public/icons/icon.svg to the PNG sizes the manifest and iOS need.
// Run with: node scripts/make-icons.mjs  (uses the locally installed Edge or Chromium through Playwright)
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { chromium } from '@playwright/test';

const dir = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'icons');
const svg = readFileSync(join(dir, 'icon.svg'), 'utf8');
const src = `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;

const outputs = [
  { file: 'icon-192.png', size: 192, inset: 0 },
  { file: 'icon-512.png', size: 512, inset: 0 },
  { file: 'apple-touch-icon.png', size: 180, inset: 0 },
  // Maskable icons get cropped to a circle or squircle, so the art sits inside the central 80%.
  { file: 'icon-maskable-512.png', size: 512, inset: 0.1 },
];

const browser = await chromium.launch({ channel: process.env.PW_CHANNEL ?? 'msedge' }).catch(() => chromium.launch());
const page = await browser.newPage();
for (const o of outputs) {
  const pad = Math.round(o.size * o.inset);
  await page.setViewportSize({ width: o.size, height: o.size });
  await page.setContent(
    `<body style="margin:0;background:#102D38"><img src="${src}" style="display:block;margin:${pad}px;width:${o.size - pad * 2}px;height:${o.size - pad * 2}px"></body>`,
  );
  await page.waitForLoadState('load');
  await page.screenshot({ path: join(dir, o.file), clip: { x: 0, y: 0, width: o.size, height: o.size } });
  console.log('wrote', o.file);
}
await browser.close();
