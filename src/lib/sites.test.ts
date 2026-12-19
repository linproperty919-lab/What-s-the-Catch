import { describe, expect, it } from 'vitest';
import { autoScanMatches, coversAllSites, displayHost, sitePattern } from './sites';

describe('sitePattern', () => {
  it('covers the whole site for a page URL', () => {
    expect(sitePattern('https://www.netflix.com/signup/planform?x=1')).toBe('https://www.netflix.com/*');
    expect(sitePattern('http://localhost:8765/fixtures/a.html')).toBe('http://localhost/*');
  });
  it('refuses pages Chrome will not let us script', () => {
    expect(sitePattern('chrome://extensions')).toBeNull();
    expect(sitePattern('file:///tmp/a.html')).toBeNull();
    expect(sitePattern(undefined)).toBeNull();
    expect(sitePattern('not a url')).toBeNull();
  });
});

describe('displayHost', () => {
  it('drops www', () => {
    expect(displayHost('https://www.hulu.com/start')).toBe('hulu.com');
    expect(displayHost('https://shop.example.co.uk/')).toBe('shop.example.co.uk');
    expect(displayHost('')).toBe('');
  });
});

describe('autoScanMatches', () => {
  it('is empty with no grants, so auto-scan is off', () => {
    expect(autoScanMatches([])).toEqual([]);
  });
  it('lists only the sites the user opted into', () => {
    expect(autoScanMatches(['https://b.com/*', 'https://a.com/*', 'https://a.com/*'])).toEqual([
      'https://a.com/*',
      'https://b.com/*',
    ]);
  });
  it('collapses to every site when that switch is on', () => {
    expect(autoScanMatches(['https://a.com/*', '<all_urls>'])).toEqual(['<all_urls>']);
    expect(coversAllSites(['*://*/*'])).toBe(true);
  });
  it('ignores odd patterns it did not ask for', () => {
    expect(autoScanMatches(['https://*.a.com/*', 'https://a.com/path/*'])).toEqual([]);
  });
});
