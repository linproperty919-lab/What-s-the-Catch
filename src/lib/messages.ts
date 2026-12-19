import type { AiAvailability } from './ai';
import type { AiTerms } from './schema';
import type { Finding } from './types';

/** Content script → background: show the count on the toolbar badge. */
export interface ScanResultMessage {
  type: 'scan-result';
  findings: Finding[];
}

/** Content script → background: run Gemini Nano there when the page context can't. */
export interface AiReadMessage {
  type: 'ai-read';
  text: string;
}

export interface AiReadReply {
  availability: AiAvailability;
  terms: AiTerms | null;
  error?: string;
}

export type Message = ScanResultMessage | AiReadMessage;

/** Host permission that turns on auto-scan. Optional: requested during onboarding. */
export const AUTO_SCAN_ORIGINS = ['<all_urls>'];
export const AUTO_SCAN_ID = 'auto-scan';
