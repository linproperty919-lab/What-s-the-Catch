import { defineConfig } from 'wxt';

// Store builds (npm run build / zip) leave out the developer-only fixture lab and its test
// pages. `npm run dev` and WTC_LAB=1 keep them.
const devOnly = (mode: string) => mode === 'development' || !!process.env.WTC_LAB;

// See https://wxt.dev/api/config.html
export default defineConfig({
  srcDir: 'src',
  hooks: {
    'entrypoints:resolved': (wxt, entrypoints) => {
      if (devOnly(wxt.config.mode)) return;
      for (let i = entrypoints.length - 1; i >= 0; i--) {
        if (entrypoints[i]!.name === 'lab') entrypoints.splice(i, 1);
      }
    },
    'build:publicAssets': (wxt, files) => {
      if (devOnly(wxt.config.mode)) return;
      for (let i = files.length - 1; i >= 0; i--) {
        if (files[i]!.relativeDest.startsWith('fixtures/')) files.splice(i, 1);
      }
    },
  },
  manifest: {
    name: "What's the Catch",
    description:
      'Flags auto-renewals, hidden fees and dark patterns on checkout pages. Runs on-device; nothing leaves your browser.',
    // None of these show a warning at install.
    // activeTab + scripting: "Scan this page" works with no site access at all.
    // declarativeContent: the icon lights up on likely checkout pages without reading them.
    // Grey hook by default; background.ts lights it amber on likely checkout pages.
    action: {
      default_icon: { 16: 'icon-idle/16.png', 32: 'icon-idle/32.png', 48: 'icon-idle/48.png', 128: 'icon-idle/128.png' },
    },
    permissions: ['storage', 'activeTab', 'scripting', 'declarativeContent'],
    // Site access is optional and asked for one site at a time ("Always check this site").
    // The all-sites pattern is only requested from the switch in the popup's settings.
    // WTC_E2E=1 grants it up front for the headless smoke test only.
    ...(process.env.WTC_E2E
      ? { host_permissions: ['<all_urls>'] }
      : { optional_host_permissions: ['<all_urls>'] }),
  },
});
