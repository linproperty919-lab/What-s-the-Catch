// Renders the extension icons from the hook mark: node scripts/make-icons.mjs
// public/icon/*.png      amber (store, extensions page, lit toolbar state source)
// public/icon-idle/*.png grey (default toolbar icon; turns amber on likely checkouts)
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const src = readFileSync(resolve(import.meta.dirname, '../src/lib/icon-path.ts'), 'utf8');
const get = (name) => src.match(new RegExp(`${name} = '([^']+)'`))[1];
const HOOK = get('HOOK_PATH');
const eye = Object.fromEntries([...src.matchAll(/(x|y|r): (\d+)/g)].map((m) => [m[1], m[2]]));

const svg = (bg, fg) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128">
  <rect x="4" y="4" width="120" height="120" rx="28" fill="${bg}"/>
  <path d="${HOOK}" fill="none" stroke="${fg}" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/>
  <circle cx="${eye.x}" cy="${eye.y}" r="${eye.r}" fill="none" stroke="${fg}" stroke-width="7"/>
</svg>`;

const browser = await chromium.launch();
const page = await browser.newPage();
for (const [dir, bg] of [['icon', get('AMBER')], ['icon-idle', get('IDLE')]]) {
  for (const size of [16, 32, 48, 128]) {
    await page.setViewportSize({ width: size, height: size });
    await page.setContent(`<style>html,body{margin:0;background:transparent}svg{width:${size}px;height:${size}px;display:block}</style>${svg(bg, '#FFFFFF')}`);
    await page.screenshot({ path: resolve(import.meta.dirname, `../public/${dir}/${size}.png`), omitBackground: true });
  }
}
await browser.close();
console.log('icons written');
