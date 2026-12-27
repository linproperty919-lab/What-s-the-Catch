import { describe, expect, it } from 'vitest';
import { findingsFromAi, isFree, parseAiTerms } from './verify';
import type { AiTerms } from './schema';

const page = `Start your 7-day free trial. Then $14.99/month. Your plan renews automatically each month.
To cancel, call 1-800-555-0100 during business hours. A $2.50 service fee applies to every order.`;

const base: AiTerms = {
  renews: true,
  renewal_quote: 'Your plan renews automatically each month.',
  renewal_price: '$14.99/month',
  renewal_period: 'month',
  trial_days: 7,
  trial_quote: 'Start your 7-day free trial.',
  intro_price: '',
  intro_quote: '',
  cancel_method: 'phone',
  cancel_quote: 'To cancel, call 1-800-555-0100 during business hours.',
  fees: [{ name: 'Service fee', amount: '$2.50', quote: 'A $2.50 service fee applies to every order.' }],
  red_flags: [],
};

describe('findingsFromAi', () => {
  it('keeps findings whose quotes are on the page', () => {
    expect(findingsFromAi(base, page).map((f) => f.id)).toEqual(['trial-length', 'auto-renewal', 'cancel-method', 'fee']);
  });

  it('drops findings with invented quotes', () => {
    const ai = { ...base, red_flags: [{ title: 'Early termination fee', quote: 'A $150 fee applies if you leave early.' }] };
    expect(findingsFromAi(ai, page).some((f) => f.id === 'red-flag')).toBe(false);
  });

  it('matches quotes across line breaks and case', () => {
    const ai = { ...base, trial_quote: 'START YOUR 7-day   free trial.' };
    expect(findingsFromAi(ai, page)[0]?.id).toBe('trial-length');
  });
});

describe('quote support', () => {
  it('drops a renewal whose quote does not mention renewing or billing', () => {
    const p = 'Membership terms. Renews monthly.';
    const ai = { ...base, trial_days: 0, cancel_method: 'unknown' as const, fees: [], renewal_quote: 'Membership terms.' };
    expect(findingsFromAi(ai, p)).toEqual([]);
  });
  it('drops a red flag hung on an unrelated sentence', () => {
    const ai = { ...base, red_flags: [{ title: 'Early termination fees', quote: 'To cancel, call 1-800-555-0100 during business hours.' }] };
    expect(findingsFromAi(ai, page).some((f) => f.id === 'red-flag')).toBe(false);
  });
  it('drops a fee whose quote lacks its amount', () => {
    const ai = { ...base, fees: [{ name: 'Insurance', amount: '$9.98', quote: 'Your plan renews automatically each month.' }] };
    expect(findingsFromAi(ai, page).some((f) => f.id === 'fee')).toBe(false);
  });
});

describe('fees', () => {
  it('skips free and zero-dollar fees', () => {
    const ai = { ...base, fees: [{ name: 'Shipping', amount: 'Free', quote: 'Start your 7-day free trial.' }] };
    expect(findingsFromAi(ai, page).some((f) => f.id === 'fee')).toBe(false);
  });
  it.each([['Free', true], ['$0', true], ['$0.00', true], ['', true], ['$2.50', false], ['$10', false]])(
    'isFree(%s) is %s',
    (amount, free) => expect(isFree(amount)).toBe(free),
  );
});

describe('intro price', () => {
  it('reports an intro price separately from a trial', () => {
    const p = 'Get $1 a week for your first year. Then $25 every 4 weeks.';
    const ai = { ...base, trial_days: 0, intro_price: '$1/week for the first year', intro_quote: 'Get $1 a week for your first year.' };
    expect(findingsFromAi(ai, p).map((f) => f.id)).toEqual(['intro-price']);
  });
});

describe('parseAiTerms', () => {
  it('rejects non-JSON and wrong shapes', () => {
    expect(parseAiTerms('sure! here you go')).toBeNull();
    expect(parseAiTerms('{"renews":"yes"}')).toBeNull();
  });
  it('fills missing optional fields', () => {
    expect(parseAiTerms('{"renews":false,"trial_days":0}')?.fees).toEqual([]);
  });
});

// From Norman's Mac run on WSJ (2026-12-19), Gemini Nano on a real page.
describe('WSJ card fixes', () => {
  const wsj = `Billed as $12 every 4 weeks for the first year. Then $55.99 every 4 weeks.
$ 13.75 per week for 1 year
For questions about your subscription or to cancel, please visit your Customer Center or contact Customer Service .
You will not receive a refund; however your subscription access and/or delivery and accompanying subscriber benefits will continue for the remainder of the current billing period.`;
  const ai: AiTerms = {
    ...base,
    renewal_quote: 'Billed as $12 every 4 weeks for the first year.',
    renewal_price: '$12',
    trial_days: 0,
    trial_quote: '',
    intro_price: '$ 13.75',
    intro_quote: 'per week for 1 year',
    cancel_method: 'online',
    cancel_quote: '',
    fees: [],
    red_flags: [
      { title: 'Hard Cancellation', quote: 'For questions about your subscription or to cancel, please visit your Customer Center or contact Customer Service .' },
      { title: 'Non-refundable Charges', quote: 'You will not receive a refund; however your subscription access and/or delivery and accompanying subscriber benefits will continue for the remainder of the current billing period.' },
    ],
  };
  const out = findingsFromAi(ai, wsj);

  it('drops an intro price whose quote does not contain the amount', () => {
    expect(out.some((f) => f.id === 'intro-price')).toBe(false);
  });
  it('does not call an intro price the renewal price', () => {
    expect(out.find((f) => f.id === 'auto-renewal')?.title).toBe('Renews automatically');
  });
  it('drops a "hard to cancel" flag when the quote offers an online way', () => {
    expect(out.some((f) => /cancel/i.test(f.title))).toBe(false);
  });
  it('shows other red flags as warnings, not alerts', () => {
    expect(out.find((f) => f.id === 'red-flag')?.severity).toBe('warn');
  });
  it('tidies "$ 13.75" in titles', () => {
    const good = findingsFromAi({ ...ai, intro_quote: '$ 13.75 per week for 1 year' }, wsj);
    expect(good.find((f) => f.id === 'intro-price')?.title).toBe('Intro price $13.75, then the regular rate');
  });
});

// Liability guard: the card points out terms; it never judges a site's legality or honesty.
describe('legal-judgment wording from the model', () => {
  const page = 'All sales are final. Your plan renews automatically each month.';
  const flags = (title: string) =>
    findingsFromAi({ ...base, renews: false, trial_days: 0, cancel_method: 'unknown', fees: [], red_flags: [{ title, quote: 'All sales are final.' }] }, page);

  it.each(['Illegal no-refund policy', 'Final sale scam', 'Sales final: possibly unlawful', 'Deceptive final sale', 'Final sales violate consumer law', 'Fraudulent sales terms'])(
    'drops "%s"',
    (title) => expect(flags(title)).toEqual([]),
  );
  it('keeps a plain description of the term', () => {
    expect(flags('All sales are final')).toHaveLength(1);
  });
  it('words the cancellation finding as a possibility', () => {
    expect(findingsFromAi(base, `${page} To cancel, call 1-800-555-0100 during business hours.`).find((f) => f.id === 'cancel-method')?.title).toBe(
      'You may need to cancel by phone',
    );
  });
});
