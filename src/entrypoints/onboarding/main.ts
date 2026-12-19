import { aiAvailability, createSession } from '@/lib/ai';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

const NOTES: Record<string, string> = {
  available: 'Ready. Nothing to download.',
  downloadable: 'One-time download. It can take a few minutes and needs about 22 GB of free disk space.',
  downloading: 'Downloading…',
  unavailable: "This computer can't run Chrome's on-device AI. Rule-based checks still work.",
  unsupported: 'This version of Chrome has no on-device AI. Rule-based checks still work.',
};

async function showAi() {
  const a = await aiAvailability();
  $('ai').textContent = a;
  $('ai-note').textContent = NOTES[a] ?? '';
  $('download').hidden = a !== 'downloadable';
  return a;
}

$('download').addEventListener('click', async () => {
  const bar = $<HTMLProgressElement>('progress');
  bar.hidden = false;
  $('download').hidden = true;
  try {
    // Creating a session from a click starts the one-time download.
    const s = await createSession((f) => (bar.value = f));
    s.destroy();
  } catch (e) {
    $('ai-note').textContent = `Download did not finish: ${(e as Error).message}`;
  }
  bar.hidden = true;
  await showAi();
});

void showAi();
