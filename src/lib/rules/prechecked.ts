import type { Finding } from '../types';
import { normalize } from '../text';

/** Labels that suggest a pre-ticked box adds cost or signs you up for something. */
const COSTLY = /(\$|€|£|insurance|protection|warranty|add|upgrade|premium|donat|tip|membership|subscribe|auto[- ]?renew)/i;
const MARKETING = /(offers|news|newsletter|marketing|promotions|partners|emails?|sms|texts)/i;

/**
 * DOM rule: checkboxes that are ticked before the user touches them.
 * Reads only the page's default state (the `checked` attribute) and the label text, never user input.
 */
export function precheckedRule(doc: Document): Finding[] {
  const out: Finding[] = [];
  for (const box of Array.from(doc.querySelectorAll<HTMLInputElement>('input[type="checkbox"][checked]'))) {
    const label = labelFor(doc, box);
    if (!label) continue;
    const costly = COSTLY.test(label);
    if (!costly && !MARKETING.test(label)) continue;
    out.push({
      id: 'prechecked',
      source: 'rules',
      severity: costly ? 'alert' : 'info',
      title: costly ? 'Pre-ticked add-on: untick it if you do not want it' : 'Pre-ticked marketing opt-in',
      quote: label,
    });
  }
  return out.slice(0, 3);
}

function labelFor(doc: Document, box: HTMLInputElement): string {
  const byFor = box.id ? doc.querySelector(`label[for="${CSS.escape(box.id)}"]`) : null;
  const el = byFor ?? box.closest('label') ?? box.parentElement;
  return normalize(el?.textContent ?? '').slice(0, 200);
}
