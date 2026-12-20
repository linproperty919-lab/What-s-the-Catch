import { describe, expect, it } from 'vitest';
import { introPriceRule } from './intro-price';

// Wording taken from real pages in the first nightly real-site run (2026-12-19).
describe('introPriceRule', () => {
  it.each([
    ['Billed as $4 every four weeks for your first year,\nthen $30 thereafter.', 'Intro price $4 every four weeks, then $30'],
    [
      'You will be automatically charged in advance $4.00 every 4 weeks for 1 year, and $30.00 every 4 weeks thereafter.',
      'Intro price $4.00 every 4 weeks, then $30.00 every 4 weeks',
    ],
    ['Limited time: $3.49/mo for 3 months*\n$12.99/mo after\nCancel anytime.', 'Intro price $3.49/mo, then $12.99/mo'],
    ['Kickstart your goals for just $3.49/mo for 3 months.* $3.49/mo for 3 months* $12.99/mo after', 'Intro price $3.49/mo, then $12.99/mo'],
    ['$1 for 3 months, then $12.99 per month after.', 'Intro price $1, then $12.99 per month'],
    ['$99.99 $69.99/first year', 'Intro price $69.99, then $99.99'],
    ['Intro price: $59.94 $29.97 for your first box', 'Intro price $29.97, then $59.94'],
    // Audible: a bonus amount sits between the two prices.
    ['Now even better: $0.99/mo for 4 months + $20 Audible bonus\n$8.99/mo thereafter—terms apply.', 'Intro price $0.99/mo, then $8.99/mo'],
  ])('reads "%s"', (text, title) => {
    const [f] = introPriceRule(text);
    expect(f?.title).toBe(title);
    expect(f?.severity).toBe('warn');
  });

  it('leaves $0 intros to the trial rule', () => {
    expect(introPriceRule('$0 for 3 months, then $12.99 per month after.')).toEqual([]);
  });

  it('ignores prices that do not rise or are not tied to a later rate', () => {
    expect(introPriceRule('$20 for 2 months of access. $10 for a gift card.')).toEqual([]);
    expect(introPriceRule('$12.99 for 1 month, then $9.99 per month after.')).toEqual([]);
    expect(introPriceRule('Buy from $1299 or $108.25/mo. for 12 months')).toEqual([]);
  });
});
