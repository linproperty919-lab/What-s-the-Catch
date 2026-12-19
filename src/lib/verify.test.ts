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
