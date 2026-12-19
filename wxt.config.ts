import { defineConfig } from 'wxt';

// See https://wxt.dev/api/config.html
export default defineConfig({
  srcDir: 'src',
  manifest: {
    name: "What's the Catch",
    description:
      'Flags auto-renewals, hidden fees and dark patterns on checkout pages. Runs on-device; nothing leaves your browser.',
    // activeTab + scripting: "Scan this page" works with no site access at all.
    permissions: ['storage', 'alarms', 'activeTab', 'scripting'],
    // Auto-scan needs site access, so it is optional and asked for in onboarding.
    // WTC_E2E=1 grants it up front for the headless smoke test only.
    ...(process.env.WTC_E2E
      ? { host_permissions: ['<all_urls>'] }
      : { optional_host_permissions: ['<all_urls>'] }),
  },
});
