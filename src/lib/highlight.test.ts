import { describe, expect, it } from 'vitest';
import { findQuoteElement, reveal } from './highlight';

describe('findQuoteElement', () => {
  it('finds the smallest element that contains the quote', () => {
    document.body.innerHTML = '<main><section><p id="t">Your membership will   automatically renew each month.</p><p>Other</p></section></main>';
    expect(findQuoteElement(document, 'your membership will automatically renew')?.id).toBe('t');
  });

  it('finds quotes inside collapsed details and opens them', () => {
    document.body.innerHTML = '<details id="d"><summary>Terms</summary><p id="t">Early termination fee of $150.</p></details>';
    const el = findQuoteElement(document, '“Early termination fee of $150.”');
    expect(el?.id).toBe('t');
    reveal(el!);
    expect((document.getElementById('d') as HTMLDetailsElement).open).toBe(true);
  });

  it('returns null when the quote is not on the page', () => {
    document.body.innerHTML = '<p>Hello</p>';
    expect(findQuoteElement(document, 'Renews at $99 per year')).toBeNull();
  });
});
