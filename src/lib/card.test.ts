import { describe, expect, it, vi } from 'vitest';
import { HOST_ID, mountHost, renderCard, shouldShow, unmount, type CardState } from './card';
import type { Finding } from './types';

const finding = (over: Partial<Finding> = {}): Finding => ({
  id: 'auto-renewal',
  source: 'rules',
  severity: 'warn',
  title: 'Renews automatically',
  quote: 'Your plan renews each month.',
  ...over,
});

const handlers = () => ({ onShow: vi.fn(), onClose: vi.fn(), onMuteSite: vi.fn() });

function setup(state: CardState, h = handlers()) {
  document.body.innerHTML = '';
  unmount(document);
  const root = mountHost(document);
  renderCard(root, state, h);
  return { root, h };
}

describe('renderCard', () => {
  it('lists findings with their quotes and a Show me button', () => {
    const f = finding();
    const { root, h } = setup({ findings: [f], ai: 'done', manual: false });
    expect(root.querySelector('.lead')?.textContent).toBe('This page may include 1 catch:');
    expect(root.querySelector('.title')?.textContent).toBe('Renews automatically');
    expect(root.querySelector('.quote')?.textContent).toBe('“Your plan renews each month.”');
    root.querySelector<HTMLButtonElement>('.item .link')!.click();
    expect(h.onShow).toHaveBeenCalledWith(f);
  });

  it('never turns page text into markup', () => {
    const { root } = setup({ findings: [finding({ title: '<img src=x onerror=alert(1)>' })], ai: 'done', manual: false });
    expect(root.querySelector('img')).toBeNull();
    expect(root.querySelector('.title')?.textContent).toContain('<img');
  });

  it('shows the AI status and wires close and mute', () => {
    const { root, h } = setup({ findings: [finding()], ai: 'unavailable', manual: false });
    expect(root.querySelector('.status')?.textContent).toMatch(/Rule-based check/);
    root.querySelector<HTMLButtonElement>('.icon')!.click();
    root.querySelector<HTMLButtonElement>('footer .link')!.click();
    expect(h.onClose).toHaveBeenCalled();
    expect(h.onMuteSite).toHaveBeenCalled();
  });

  it('says nothing was found on a manual scan with no findings', () => {
    const { root } = setup({ findings: [], ai: 'done', manual: true });
    expect(root.querySelector('.lead')?.textContent).toBe('Nothing to flag on this page.');
  });

  it('reuses one host element across renders', () => {
    setup({ findings: [finding()], ai: 'checking', manual: false });
    renderCard(mountHost(document), { findings: [], ai: 'done', manual: true }, handlers());
    expect(document.querySelectorAll(`#${HOST_ID}`)).toHaveLength(1);
  });
});

describe('shouldShow', () => {
  it('stays hidden on auto-scan pages with nothing to say', () => {
    expect(shouldShow({ findings: [], ai: 'done', manual: false })).toBe(false);
    expect(shouldShow({ findings: [], ai: 'checking', manual: false })).toBe(false);
  });
  it('shows when there are findings or the user asked', () => {
    expect(shouldShow({ findings: [finding()], ai: 'checking', manual: false })).toBe(true);
    expect(shouldShow({ findings: [], ai: 'done', manual: true })).toBe(true);
  });
});
