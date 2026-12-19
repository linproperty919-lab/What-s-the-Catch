import { describe, expect, it } from 'vitest';
import { hintMatchesUrl } from './hint';

describe('toolbar-icon hint URL pattern', () => {
  it.each([
    'https://www.netflix.com/signup/planform',
    'https://www.nordvpn.com/pricing/',
    'https://shop.example.com/Checkout?step=2',
    'https://www.nytimes.com/subscription/all-access',
    'https://example.com/account?upgrade=1',
  ])('lights up on %s', (url) => expect(hintMatchesUrl(url)).toBe(true));

  it.each([
    'https://www.wikipedia.org/wiki/Cat',
    'https://news.example.com/',
    'https://checkout.example.com/', // the word is in the host only, not the path
  ])('stays dark on %s', (url) => expect(hintMatchesUrl(url)).toBe(false));
});
