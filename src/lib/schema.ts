/**
 * What we ask Gemini Nano to return, passed to prompt() as `responseConstraint`.
 * Kept flat and non-nullable: small on-device models follow simple schemas more reliably.
 * Empty string / 0 / "unknown" mean "the page does not say".
 */
export const TERMS_SCHEMA = {
  type: 'object',
  properties: {
    renews: { type: 'boolean' },
    renewal_quote: { type: 'string' },
    renewal_price: { type: 'string' },
    renewal_period: { type: 'string', enum: ['week', 'month', 'year', 'other', 'unknown'] },
    trial_days: { type: 'integer' },
    trial_quote: { type: 'string' },
    intro_price: { type: 'string' },
    intro_quote: { type: 'string' },
    cancel_method: { type: 'string', enum: ['online', 'phone', 'email', 'in_person', 'unknown'] },
    cancel_quote: { type: 'string' },
    fees: {
      type: 'array',
      items: {
        type: 'object',
        properties: { name: { type: 'string' }, amount: { type: 'string' }, quote: { type: 'string' } },
        required: ['name', 'amount', 'quote'],
      },
    },
    red_flags: {
      type: 'array',
      items: {
        type: 'object',
        properties: { title: { type: 'string' }, quote: { type: 'string' } },
        required: ['title', 'quote'],
      },
    },
  },
  required: [
    'renews', 'renewal_quote', 'renewal_price', 'renewal_period', 'trial_days', 'trial_quote', 'intro_price', 'intro_quote',
    'cancel_method', 'cancel_quote', 'fees', 'red_flags',
  ],
} as const;

export interface AiTerms {
  renews: boolean;
  renewal_quote: string;
  renewal_price: string;
  renewal_period: 'week' | 'month' | 'year' | 'other' | 'unknown';
  trial_days: number;
  trial_quote: string;
  intro_price: string;
  intro_quote: string;
  cancel_method: 'online' | 'phone' | 'email' | 'in_person' | 'unknown';
  cancel_quote: string;
  fees: { name: string; amount: string; quote: string }[];
  red_flags: { title: string; quote: string }[];
}

export const SYSTEM_PROMPT = `You read text from a checkout or signup web page and report what the shopper is agreeing to pay.
Rules:
- Only report what the text states. If it does not say, use "", 0 or "unknown".
- Every *_quote and quote field must be copied word for word from the text. Never paraphrase.
- trial_days is the length of a FREE trial in days (1 month = 30). A paid or discounted introductory price is NOT a trial: put it in intro_price instead and set trial_days to 0.
- intro_price is a temporary discounted price before the regular price, e.g. "$1/week for the first year". Use "" if none.
- renewal_price is the price charged after any trial or intro offer, with its currency, e.g. "$14.99/month".
- fees are extra charges beyond the headline price (service, processing, setup, booking, early termination, maintenance fees). Do not list free items or $0 charges. List at most 5.
- red_flags are terms a careful shopper would want to know: hard cancellation, early termination fees, price increases after an intro period, pre-selected add-ons, non-refundable charges. Ordinary return policies and free shipping are not red flags. List at most 5.
- Describe terms neutrally in red_flags titles (e.g. "No refunds"). Never say a site is illegal, a scam, deceptive or breaking any law.`;
