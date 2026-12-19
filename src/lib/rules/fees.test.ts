import { describe, expect, it } from 'vitest';
import { feesRule } from './fees';
import { precheckedRule } from './prechecked';

describe('feesRule', () => {
  it('finds named fees with amounts, including across table cells', () => {
    const text = 'Service fee\n$12.40 each\nOrder processing fee\n$5.95\nCancelling early incurs an early termination fee of $150.';
    const titles = feesRule(text).map((f) => f.title);
    expect(titles).toEqual(['Service fee: $12.40', 'Order processing fee: $5.95', 'Early termination fee: $150']);
  });

  it('reads amount-first phrasing', () => {
    expect(feesRule('A $49 annual maintenance fee is charged each March.')[0]?.title).toBe('Maintenance fee: $49');
  });

  it('marks termination fees as alerts', () => {
    expect(feesRule('Early termination fee: $200.')[0]?.severity).toBe('alert');
  });

  it('skips optional faster-delivery upgrades (Apple control page, 2026-12-19 run)', () => {
    expect(feesRule('The two-hour delivery fee is $9.')).toEqual([]);
    expect(feesRule('Express delivery fee: $15.')).toEqual([]);
    expect(feesRule('Delivery fee $7.99 per box.')[0]?.title).toBe('Delivery fee: $7.99');
  });

  it('ignores $0 fees and plain prices', () => {
    expect(feesRule('Delivery fee $0.00. Plan costs $20/month.')).toEqual([]);
  });
});

describe('precheckedRule', () => {
  const doc = (html: string) => {
    const d = document.implementation.createHTMLDocument('t');
    d.body.innerHTML = html;
    return d;
  };

  it('flags a pre-ticked paid add-on', () => {
    const [f] = precheckedRule(doc('<label><input type="checkbox" checked> Add ticket insurance for $9.98</label>'));
    expect(f?.severity).toBe('alert');
    expect(f?.quote).toBe('Add ticket insurance for $9.98');
  });

  it('flags a pre-ticked marketing opt-in as info', () => {
    const d = doc('<input type="checkbox" id="m" checked><label for="m">Send me offers and news</label>');
    expect(precheckedRule(d)[0]?.severity).toBe('info');
  });

  it('ignores unticked boxes and harmless ones', () => {
    const d = doc('<label><input type="checkbox"> Add insurance $5</label><label><input type="checkbox" checked> Remember me</label>');
    expect(precheckedRule(d)).toEqual([]);
  });
});
