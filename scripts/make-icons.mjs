// Renders the extension icons from the hook mark: node scripts/make-icons.mjs
// public/icon/*.png      amber (store, extensions page, lit toolbar state source)
// public/icon-idle/*.png amber outline (default toolbar icon; fills in on likely checkouts)
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const src = readFileSync(resolve(import.meta.dirname, '../src/lib/icon-path.ts'), 'utf8');
const get = (name) => src.match(new RegExp(`${name} = '([^']+)'`))[1];
const HOOK = get('HOOK_PATH');
const eye = Object.fromEntries([...src.matchAll(/(x|y|r): (\d+)/g)].map((m) => [m[1], m[2]]));

const svg = (bg, fg, border = 'none') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128">
  <rect x="8" y="8" width="112" height="112" rx="26" fill="${bg}" stroke="${border}" stroke-width="${border === 'none' ? 0 : 10}"/>
  <path d="${HOOK}" fill="none" stroke="${fg}" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/>
  <circle cx="${eye.x}" cy="${eye.y}" r="${eye.r}" fill="none" stroke="${fg}" stroke-width="7"/>
</svg>`;

const browser = await chromium.launch();
const page = await browser.newPage();
// Idle: amber outline on white, so the resting icon looks active, not disabled.
// Lit: solid amber, shown by the checkout hint.
const amber = get('AMBER');
for (const [dir, bg, fg, border] of [['icon', amber, '#FFFFFF', amber], ['icon-idle', '#FFFFFF', amber, amber]]) {
  for (const size of [16, 32, 48, 128]) {
    await page.setViewportSize({ width: size, height: size });
    await page.setContent(`<style>html,body{margin:0;background:transparent}svg{width:${size}px;height:${size}px;display:block}</style>${svg(bg, fg, border)}`);
    await page.screenshot({ path: resolve(import.meta.dirname, `../public/${dir}/${size}.png`), omitBackground: true });
  }
}
await browser.close();
console.log('icons written');
