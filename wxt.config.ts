import { defineConfig } from 'wxt';

// See https://wxt.dev/api/config.html
export default defineConfig({
  srcDir: 'src',
  manifest: {
    name: "What's the Catch",
    description:
      'Flags auto-renewals, hidden fees and dark patterns on checkout pages. Runs on-device; nothing leaves your browser.',
    // None of these show a warning at install.
    // activeTab + scripting: "Scan this page" works with no site access at all.
    // declarativeContent: the icon lights up on likely checkout pages without reading them.
    permissions: ['storage', 'alarms', 'activeTab', 'scripting', 'declarativeContent'],
    // Site access is optional and asked for one site at a time ("Always check this site").
    // The all-sites pattern is only requested from the switch in the popup's settings.
    // WTC_E2E=1 grants it up front for the headless smoke test only.
    ...(process.env.WTC_E2E
      ? { host_permissions: ['<all_urls>'] }
      : { optional_host_permissions: ['<all_urls>'] }),
  },
});
