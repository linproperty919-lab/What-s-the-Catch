# Real-site runs

`real-sites.mjs` opens each page in `sites.json` with the extension loaded and records:

- **auto**: whether the card appeared on its own (checkout pre-filter + findings)
- **manual**: findings after a forced "Scan this page"
- page text and a screenshot, so a review agent can grade the findings against the page

Rules agreed on 2026-12-19: public pricing, plan and signup pages only. No accounts, no form submissions, never anything past the payment step.

## Where it runs
- **Nightly, GitHub Actions** (`.github/workflows/real-sites.yml`): headless Chromium. No Gemini Nano there, so this measures rules, the pre-filter and the card. Results are uploaded as a workflow artifact.
- **Weekly, on the Mac**: same script in installed Chrome, which is the only browser with Gemini Nano. Branded Chrome ignores `--load-extension`, so load the extension once into a dedicated profile and reuse it:

```sh
git pull && npm install   # Playwright is a dev dependency; no browser download needed
WTC_E2E=1 npx wxt build    # rebuild each time so the run uses the latest rules
# first time only: opens a second, separate Chrome next to your usual one (no need to quit it)
open -na "Google Chrome" --args --user-data-dir="$HOME/.wtc-chrome-profile"
#   in that window: chrome://extensions → Developer mode → Load unpacked → .output/chrome-mv3
#   then Setup → "Download the on-device model" (Gemini Nano is per profile; ~22 GB free disk)
#   wait for "available" (chrome://on-device-internals), then Cmd+Q that window only
# each run (the test profile's window must be closed)
node e2e/real-sites.mjs --profile ~/.wtc-chrome-profile
```

`e2e/results/` is git-ignored: it holds copies of third-party pages.
