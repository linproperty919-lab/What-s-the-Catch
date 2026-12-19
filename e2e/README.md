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
WTC_E2E=1 npx wxt build
# first time only: Chrome opens; go to chrome://extensions, turn on Developer mode,
# Load unpacked → .output/chrome-mv3, then close Chrome
open -na "Google Chrome" --args --user-data-dir="$HOME/.wtc-chrome-profile"
# each run
node e2e/real-sites.mjs --profile ~/.wtc-chrome-profile
```

`e2e/results/` is git-ignored: it holds copies of third-party pages.
