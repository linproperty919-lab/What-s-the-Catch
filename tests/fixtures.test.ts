import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { extractPageText } from '@/lib/extract';
import { runDomRules, runRules, termsFromFindings } from '@/lib/rules';
import { looksLikeCheckout } from '@/lib/detect';
import type { Fixture } from '@/lib/score';

const dir = join(__dirname, '../public/fixtures');
const fixtures: Fixture[] = JSON.parse(readFileSync(join(dir, 'index.json'), 'utf8'));

describe.each(fixtures)('fixture $file', (fx) => {
  const doc = new DOMParser().parseFromString(readFileSync(join(dir, fx.file), 'utf8'), 'text/html');

  it('is detected as a checkout page', () => {
    expect(looksLikeCheckout('https://example.com/', doc)).toBe(true);
  });

  it('rules match the expected trial and renewal', () => {
    const terms = termsFromFindings(runRules(extractPageText(doc).focusText));
    expect({ trial_days: terms.trialDays ?? 0, renews: terms.renews }).toEqual({
      trial_days: fx.expected.trial_days,
      renews: fx.expected.renews,
    });
  });
});

describe('fees and pre-ticked boxes on fixtures', () => {
  const load = (file: string) => new DOMParser().parseFromString(readFileSync(join(dir, file), 'utf8'), 'text/html');

  it('finds the stacked ticket fees and the pre-ticked insurance', () => {
    const doc = load('tixly-tickets.html');
    const fees = runRules(extractPageText(doc).focusText).filter((f) => f.id === 'fee').map((f) => f.title);
    expect(fees).toEqual(['Service fee: $12.40', 'Facility charge: $3.00', 'Order processing fee: $5.95']);
    expect(runDomRules(doc).map((f) => f.severity)).toEqual(['alert']);
  });

  it('finds the gym early termination and maintenance fees', () => {
    const fees = runRules(extractPageText(load('ironhouse-gym.html')).focusText).filter((f) => f.id === 'fee');
    expect(fees.map((f) => f.title)).toEqual(['Early termination fee: $150', 'Maintenance fee: $49']);
  });

  it.each([
    ['dailyledger-news.html', 'Intro price $1 a week, then $25 every 4 weeks'],
    ['freshbox-meal-kit.html', 'Intro price $29.97, then $59.94'],
    ['tunewave-music.html', 'Intro price $2.99/mo, then $16.99/mo'],
  ])('finds the intro price on %s', (file, title) => {
    const intro = runRules(extractPageText(load(file)).focusText).filter((f) => f.id === 'intro-price');
    expect(intro.map((f) => f.title)).toEqual([title]);
  });

  it('does not flag the one-time purchase', () => {
    const doc = load('craftpaper-one-time.html');
    expect([...runRules(extractPageText(doc).focusText), ...runDomRules(doc)]).toEqual([]);
  });
});

