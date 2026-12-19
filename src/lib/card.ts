import type { Finding } from './types';

/** Where the on-device AI check stands for this page. */
export type AiStatus = 'checking' | 'done' | 'unavailable' | 'error';

export interface CardState {
  findings: Finding[];
  ai: AiStatus;
  /** True when the user clicked "Scan this page"; then an empty result is shown, not hidden. */
  manual: boolean;
}

export interface CardHandlers {
  onShow(finding: Finding): void;
  onClose(): void;
  onMuteSite(): void;
}

export const HOST_ID = 'whats-the-catch-card';

const STATUS_TEXT: Record<AiStatus, string> = {
  checking: 'Checking the fine print with on-device AI…',
  done: 'Checked on your device. Nothing left your browser.',
  unavailable: 'Rule-based check. On-device AI is not available here.',
  error: 'Rule-based check. The on-device AI check did not finish.',
};

/**
 * Whether the card should be on screen. In auto-scan mode we stay quiet until there is
 * something to say, so ordinary pages never get an empty popup.
 */
export function shouldShow(state: CardState): boolean {
  return state.manual || state.findings.length > 0;
}

/** Create (or reuse) the card's host element and its shadow root, isolated from page styles. */
export function mountHost(doc: Document): ShadowRoot {
  const existing = doc.getElementById(HOST_ID);
  if (existing?.shadowRoot) return existing.shadowRoot;
  const host = doc.createElement('div');
  host.id = HOST_ID;
  host.style.cssText = 'all: initial; position: fixed; z-index: 2147483647; right: 16px; bottom: 16px;';
  doc.documentElement.append(host);
  return host.attachShadow({ mode: 'open' });
}

export function unmount(doc: Document): void {
  doc.getElementById(HOST_ID)?.remove();
}

/**
 * Draw the card. All page-derived text goes in via textContent, never innerHTML,
 * so a hostile page cannot inject markup into our UI.
 */
export function renderCard(root: ShadowRoot, state: CardState, handlers: CardHandlers): void {
  const doc = root.ownerDocument;
  const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string) => {
    const node = doc.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  };

  root.replaceChildren();
  const style = el('style');
  style.textContent = CSS;
  root.append(style);

  const card = el('section', 'card');
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-label', "What's the Catch");

  const head = el('header');
  head.append(el('span', 'brand', "What's the Catch"));
  const close = el('button', 'icon', '×');
  close.setAttribute('aria-label', 'Close');
  close.addEventListener('click', handlers.onClose);
  head.append(close);
  card.append(head);

  const { findings } = state;
  if (findings.length) {
    card.append(el('p', 'lead', findings.length === 1 ? 'This page may include 1 catch:' : `This page may include ${findings.length} catches:`));
    const list = el('ul');
    for (const f of findings) {
      const item = el('li', `item ${f.severity}`);
      item.append(el('span', 'dot'));
      const body = el('div', 'body');
      body.append(el('div', 'title', f.title));
      body.append(el('div', 'quote', `“${f.quote}”`));
      const show = el('button', 'link', 'Show me');
      show.addEventListener('click', () => handlers.onShow(f));
      body.append(show);
      item.append(body);
      list.append(item);
    }
    card.append(list);
  } else if (state.ai === 'checking') {
    card.append(el('p', 'lead', 'Reading this page…'));
  } else {
    card.append(el('p', 'lead', 'Nothing to flag on this page.'));
  }

  const foot = el('footer');
  const status = el('span', `status ${state.ai}`, STATUS_TEXT[state.ai]);
  foot.append(status);
  const mute = el('button', 'link quiet', "Don't check this site");
  mute.addEventListener('click', handlers.onMuteSite);
  foot.append(mute);
  card.append(foot);

  root.append(card);
}

const CSS = `
:host { all: initial; }
.card { box-sizing: border-box; width: 340px; max-height: 70vh; overflow: auto; padding: 12px 14px;
  font: 13px/1.4 -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif;
  color: #1f2937; background: #fff; border: 1px solid #e5e7eb; border-left: 4px solid #b45309;
  border-radius: 10px; box-shadow: 0 8px 28px rgba(0,0,0,.18); }
header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 6px; }
.brand { font-weight: 700; font-size: 12px; letter-spacing: .02em; text-transform: uppercase; color: #b45309; }
button { font: inherit; cursor: pointer; background: none; border: 0; padding: 0; color: inherit; }
.icon { font-size: 18px; line-height: 1; color: #6b7280; padding: 0 2px; }
.lead { margin: 0 0 8px; font-weight: 600; }
ul { list-style: none; margin: 0; padding: 0; }
.item { display: flex; gap: 8px; padding: 8px 0; border-top: 1px solid #f3f4f6; }
.dot { flex: none; width: 8px; height: 8px; margin-top: 5px; border-radius: 50%; background: #9ca3af; }
.alert .dot { background: #b91c1c; } .warn .dot { background: #d97706; }
.title { font-weight: 600; }
.quote { color: #6b7280; font-size: 12px; margin: 2px 0 4px; }
.link { color: #1d4ed8; font-size: 12px; text-decoration: underline; }
.link.quiet { color: #6b7280; }
footer { display: flex; justify-content: space-between; gap: 8px; align-items: baseline;
  margin-top: 6px; padding-top: 8px; border-top: 1px solid #f3f4f6; font-size: 11px; color: #6b7280; }
.status.checking::before { content: ""; display: inline-block; width: 8px; height: 8px; margin-right: 6px;
  border-radius: 50%; border: 2px solid #d97706; border-right-color: transparent; animation: spin .8s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }
@media (prefers-color-scheme: dark) {
  .card { color: #e5e7eb; background: #1f2937; border-color: #374151; border-left-color: #f59e0b; }
  .item, footer { border-top-color: #374151; } .quote, footer, .icon, .link.quiet { color: #9ca3af; }
  .link { color: #93c5fd; } .brand { color: #f59e0b; }
}
`;
