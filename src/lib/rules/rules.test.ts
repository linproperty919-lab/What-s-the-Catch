import { describe, expect, it } from 'vitest';
import { runRules, termsFromFindings } from './index';
import { trialRule } from './trial';
import { renewalRule } from './renewal';

describe('trialRule', () => {
  it.each([
    ['Start your 7-day free trial today.', 7],
    ['Includes a 14 day trial for new members.', 14],
    ['Try it free for 30 days, cancel anytime.', 30],
    ['Enjoy a seven-day free trial.', 7],
    ['Your first month is free.', 30],
    ['Get 3 months free with annual plans.', 90],
    ['$0 for 3 months, then $12.99 per month after.', 90],
    ['Try 1 month for $0', 30],
    ['Start your free 30-day trial', 30],
  ])('reads "%s" as %i days', (text, days) => {
    const [f] = trialRule(text);
    expect(f?.title).toMatch(new RegExp(`^${days}-day`));
    expect(text).toContain(f?.quote.replace(/\.$/, ''));
  });

  it('ignores pages with no trial', () => {
    expect(trialRule('Free shipping on orders over $50.')).toEqual([]);
  });
});

describe('renewalRule', () => {
  it.each([
    'Your subscription will automatically renew at $119.99 per year.',
    'Membership auto-renews monthly.',
    'You will be billed monthly until you cancel.',
    'Plan renews at $14.99/mo after the trial.',
    'We will charge you every month.',
    'You will be billed $59.94 plus shipping every week until you skip or cancel.',
    'Your plan is a weekly subscription.',
    '$0 for 3 months, then $12.99 per month after.',
    'After, Prime is just $14.99 per month.',
    '$14.99/month after free trial.',
  ])('flags "%s"', (text) => {
    expect(renewalRule(text)).toHaveLength(1);
  });

  it('does not flag one-time purchases', () => {
    expect(renewalRule('One-time payment of $49. No subscription.')).toEqual([]);
    expect(renewalRule('Buy from $1299 or $108.25/mo. for 12 months.')).toEqual([]);
  });

  // From the 2026-12-20 real-site run (YouTube Premium, Grammarly).
  it('skips negated renewal wording and quotes the real one', () => {
    const [f] = renewalRule("Prepaid plan. Doesn't automatically renew.\n1-month trial for $0 • Then $15.99/month • Cancel anytime");
    expect(f?.quote).toContain('Then $15.99');
    expect(renewalRule('This pass does not auto-renew.')).toEqual([]);
  });

  it('does not treat "annual plan" alone as renewal', () => {
    expect(renewalRule('On an annual plan, you can request an invoice.')).toEqual([]);
  });
});

describe('runRules', () => {
  it('quotes the sentence that triggered each finding', () => {
    const text = 'Welcome! Start a 7-day free trial. After that, it renews automatically at $9.99/month.';
    const findings = runRules(text);
    expect(findings.map((f) => f.quote)).toEqual([
      'Start a 7-day free trial.',
      'After that, it renews automatically at $9.99/month.',
    ]);
    expect(termsFromFindings(findings)).toEqual({ trialDays: 7, renews: true });
  });
});
