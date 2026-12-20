import { describe, expect, it } from 'vitest';
import { mergeFindings } from './merge';
import type { Finding } from './types';

const f = (id: string, source: 'rules' | 'ai', title: string, quote: string, severity: Finding['severity'] = 'warn'): Finding => ({
  id,
  source,
  title,
  quote,
  severity,
});

describe('mergeFindings', () => {
  it('keeps the rule for trial length and the AI for renewal', () => {
    const merged = mergeFindings(
      [f('trial-length', 'rules', '30-day free trial', 'First month free.'), f('auto-renewal', 'rules', 'Renews', 'Renews automatically.')],
      [f('trial-length', 'ai', '0-day', 'x'), f('auto-renewal', 'ai', 'Renews automatically at $39/month', 'Renews automatically.')],
    );
    expect(merged.map((m) => `${m.id}:${m.source}`)).toEqual(['trial-length:rules', 'auto-renewal:ai']);
  });

  it('drops red flags that repeat a single finding or a quote', () => {
    const merged = mergeFindings(
      [f('auto-renewal', 'rules', 'Renews', 'Your membership will automatically renew.')],
      [
        f('red-flag', 'ai', 'automatic renewal', 'Your membership will automatically renew.', 'alert'),
        f('red-flag', 'ai', 'automatic renewal', 'unless you cancel', 'alert'),
        f('red-flag', 'ai', 'All sales are final', 'All sales are final.', 'alert'),
      ],
    );
    expect(merged.map((m) => m.title)).toEqual(['All sales are final', 'Renews']);
  });

  it('keeps one fee per amount', () => {
    const merged = mergeFindings(
      [f('fee', 'rules', 'Early termination fee: $150', 'fee of $150.', 'alert')],
      [f('fee', 'ai', 'early termination fee: $150', 'Cancelling early incurs a fee of $150.')],
    );
    expect(merged).toHaveLength(1);
  });

  it('puts alerts first and caps the list', () => {
    const many = Array.from({ length: 10 }, (_, i) => f('fee', 'rules', `Fee ${i}: $${i + 1}`, `quote number ${i}`));
    const merged = mergeFindings([...many, f('red-flag', 'rules', 'No refunds', 'No refunds at all.', 'alert')], [], 6);
    expect(merged).toHaveLength(6);
    expect(merged[0]?.title).toBe('No refunds');
  });
});

describe('intro price source', () => {
  it('prefers the rule, which names both prices, over the AI', () => {
    const rule: Finding = { id: 'intro-price', source: 'rules', severity: 'warn', title: 'Intro price $12 every 4 weeks, then $55.99 every 4 weeks', quote: 'Billed as $12 every 4 weeks for the first year.' };
    const ai: Finding = { id: 'intro-price', source: 'ai', severity: 'warn', title: 'Intro price $12, then the regular rate', quote: 'Billed as $12 every 4 weeks for the first year.' };
    expect(mergeFindings([rule], [ai])[0]?.source).toBe('rules');
  });
});
