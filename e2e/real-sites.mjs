// Real-site run: opens each public page in Chromium with the extension loaded, records
// what the extension does, and writes a report. Never fills or submits forms.
//
//   WTC_E2E=1 npx wxt build && node e2e/real-sites.mjs [--only id,id] [--out dir]
//
// Runs nightly on GitHub Actions (no Gemini Nano there: rules + card only). On a Mac with
// Chrome's on-device AI, pass --profile (see e2e/README.md).
import { chromium } from 'playwright';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const args = process.argv.slice(2);
const flag = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const root = resolve(import.meta.dirname, '..');
const ext = resolve(root, flag('--ext') ?? '.output/chrome-mv3');
const out = resolve(root, flag('--out') ?? `e2e/results/${new Date().toISOString().slice(0, 10)}`);
const only = flag('--only')?.split(',');
const AUTO_WAIT_MS = Number(flag('--wait') ?? 6000);
const AI_WAIT_MS = 60000;
const CATCH_WORDS = /(renew|trial|cancel|billed|automatically|until you|per month|\/mo\b|a month|fee|commitment|terminat|introductory|first (month|year)|then \$)/i;

const { sites } = JSON.parse(await readFile(resolve(root, flag('--sites') ?? 'e2e/sites.json'), 'utf8'));
const list = only ? sites.filter((s) => only.includes(s.id)) : sites;
await mkdir(out, { recursive: true });

// --profile DIR: use installed Chrome with a profile where the extension was loaded once by
// hand (chrome://extensions → Load unpacked). Branded Chrome ignores --load-extension, and
// only branded Chrome has Gemini Nano, so this is how the weekly Mac run gets the AI.
const profile = flag('--profile');
const ctx = await chromium.launchPersistentContext(profile ? resolve(profile) : '', {
  channel: profile ? 'chrome' : 'chromium',
  headless: !profile && !args.includes('--headed'),
  viewport: { width: 1280, height: 900 },
  locale: 'en-US',
  ...(profile
    ? { ignoreDefaultArgs: ['--disable-extensions', '--disable-component-update'] }
    : { args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`] }),
});
let [sw] = ctx.serviceWorkers();
if (!sw) sw = await ctx.waitForEvent('serviceworker');
await new Promise((r) => setTimeout(r, 1500));
for (const p of ctx.pages()) if (p.url().includes('onboarding')) await p.close();

/** Read the card's shadow DOM. Returns null when no card is on the page. */
const readCard = (page) =>
  page.evaluate(() => {
    const host = document.getElementById('whats-the-catch-card');
    const r = host?.shadowRoot;
    if (!r) return null;
    return {
      lead: r.querySelector('.lead')?.textContent ?? '',
      status: r.querySelector('.status')?.textContent ?? '',
      items: [...r.querySelectorAll('.item')].map((it) => ({
        title: it.querySelector('.title')?.textContent ?? '',
        quote: it.querySelector('.quote')?.textContent ?? '',
      })),
    };
  });

const results = [];
for (const site of list) {
  const page = await ctx.newPage();
  const logs = [];
  page.on('console', (m) => m.text().includes('Catch') && logs.push(m.text().slice(0, 300)));
  const r = { id: site.id, category: site.category, url: site.url, expect: site.expect };
  const t0 = Date.now();
  try {
    const resp = await page.goto(site.url, { waitUntil: 'domcontentloaded', timeout: 45000 });
    r.http = resp?.status() ?? null;
    r.finalUrl = page.url();
    r.title = await page.title();
    await page.waitForTimeout(AUTO_WAIT_MS / 2);
    // Scroll like a reader so lazy-loaded plan cards and fine print render.
    await page.evaluate(async () => {
      for (let y = 0; y < document.body.scrollHeight && y < 12000; y += 800) {
        window.scrollTo(0, y);
        await new Promise((r) => setTimeout(r, 150));
      }
      window.scrollTo(0, 0);
    });
    await page.waitForTimeout(AUTO_WAIT_MS / 2);
    r.textChars = await page.evaluate(() => document.body?.innerText.length ?? 0);
    r.blocked = await page.evaluate(() =>
      /access denied|are you a robot|captcha|unusual traffic|verify you are human|request blocked/i.test(
        document.body?.innerText.slice(0, 3000) ?? '',
      ),
    );
    // 1) Auto-scan: did the card appear on its own (pre-filter + findings)?
    r.auto = await readCard(page);
    // 2) Manual scan, as if the user clicked "Scan this page".
    const tabUrl = page.url();
    await sw.evaluate(async (url) => {
      const [tab] = await chrome.tabs.query({ url: url.split('#')[0] });
      if (!tab?.id) throw new Error('tab not found');
      await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: () => { globalThis.__wtcForce = true; } });
      await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['/content-scripts/content.js'] });
    }, tabUrl);
    const deadline = Date.now() + AI_WAIT_MS;
    let card = null;
    while (Date.now() < deadline) {
      await page.waitForTimeout(1000);
      card = await readCard(page);
      if (card && !/Checking/.test(card.status)) break;
    }
    r.manual = card;
    await page.screenshot({ path: resolve(out, `${site.id}.jpg`), type: 'jpeg', quality: 70 });
    // Visible text, kept with the run (not committed) so a review agent can grade the findings.
    const text = await page.evaluate(() => document.body?.innerText ?? '');
    await writeFile(resolve(out, `${site.id}.txt`), text);
    // Sentences a careful reader would look at. Printed to the log so a reviewer can grade
    // recall without downloading the artifact.
    r.terms = [...new Set(text.split(/(?<=[.!?])\s+|\n+/).map((t) => t.trim()))]
      .filter((t) => t.length > 12 && t.length < 400 && CATCH_WORDS.test(t))
      .slice(0, 15);
  } catch (e) {
    r.error = String(e).slice(0, 300);
  }
  r.ms = Date.now() - t0;
  r.logs = logs;
  results.push(r);
  if (args.includes('--verbose')) {
    console.log(`  title=${JSON.stringify(r.title)} final=${r.finalUrl} chars=${r.textChars}`);
    for (const i of r.manual?.items ?? []) console.log(`  FOUND ${i.title} | ${i.quote.slice(0, 160)}`);
    for (const t of r.terms ?? []) console.log(`  PAGE ${t.slice(0, 220)}`);
  }
  console.log(`${site.id}: http=${r.http ?? '-'} auto=${r.auto?.items.length ?? 'none'} manual=${r.manual?.items.length ?? 'none'}${r.blocked ? ' BLOCKED' : ''}${r.error ? ' ERROR ' + r.error : ''}`);
  await page.close();
}
await ctx.close();

await writeFile(resolve(out, 'report.json'), JSON.stringify({ ranAt: new Date().toISOString(), results }, null, 2));
const row = (r) =>
  `| ${r.id} | ${r.http ?? '-'}${r.blocked ? ' blocked' : ''}${r.error ? ' error' : ''} | ${r.auto ? r.auto.items.length : '-'} | ${r.manual ? r.manual.items.map((i) => i.title).join('; ') || '0' : '-'} | ${r.expect.join(', ') || '(none)'} |`;
await writeFile(
  resolve(out, 'report.md'),
  ['# Real-site run', '', `Ran ${new Date().toISOString()}`, '', '| Site | HTTP | Auto card | Manual scan findings | Expected kinds |', '|---|---|---|---|---|', ...results.map(row), ''].join('\n'),
);
console.log(`Report: ${out}/report.md`);
