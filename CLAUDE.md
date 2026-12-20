# What's the Catch

Chrome extension (Manifest V3) that flags auto-renewals, hidden fees and dark patterns on checkout and signup pages. Uses Chrome's built-in Gemini Nano (Prompt API) on-device, with a rules engine that always runs. Full spec: `SPEC.md`.

## Stack
- TypeScript, WXT (builds the MV3 manifest), Vite
- Vitest (happy-dom) for unit and fixture tests; Playwright e2e comes later
- No backend, no database, no analytics in v1

## Commands
- `npm run dev`: WXT dev build with hot reload (load `.output/chrome-mv3-dev` unpacked); includes the fixture lab
- `npm test`: Vitest
- `npm run compile`: TypeScript type check
- Fixture lab: run `npm run dev`, open the popup, click "Open the fixture lab" to score rules + Gemini Nano
- `npm run build` / `npm run zip`: store build and zip. Leaves out the fixture lab and `public/fixtures` (see `wxt.config.ts` hooks; `WTC_LAB=1` keeps them)
- `WTC_E2E=1 npx wxt build`: test build with site access pre-granted (headless smoke tests only, never ship it)

## Layout
- `src/entrypoints/content.ts`: runtime-registered; rules first, then Gemini Nano, renders the card
- `src/entrypoints/onboarding/`: first-run page: how the icon and per-site access work + model download
- `src/lib/sites.ts`: per-site access ("Always check this site"), all-sites switch, auto-scan match list
- `src/lib/hint.ts`: `declarativeContent` rule that lights the toolbar icon on likely checkouts (no site access)
- `src/lib/card.ts`: in-page card (shadow DOM, textContent only); `highlight.ts`: "Show me"
- `src/lib/merge.ts`: one deduped list from rules + AI; `messages.ts`: message types
- `src/entrypoints/background.ts`: badge, registers auto-scan for the granted sites, installs the icon hint, runs AI if the page context can't
- `src/entrypoints/popup/`: history and settings
- `src/lib/extract.ts`: DOM to clean text chunks
- `src/lib/rules/`: one file per rule, each with a test
- `src/lib/ai.ts`: the ONLY file that touches the Prompt API (`LanguageModel`)
- `src/lib/schema.ts`: JSON schema passed as `responseConstraint`
- `src/lib/storage.ts`: wrapper over `chrome.storage` (sync = settings, local = history, reminders)
- `src/entrypoints/lab/`: fixture lab page (Week 1 spike) that scores rules and AI
- `public/fixtures/`: saved checkout/signup HTML pages + `index.json` expected terms
- `tests/`: Vitest tests that run over the fixtures

## Hard rules
- Never read, store or send payment card fields (`autocomplete="cc-*"`, payment iframes). Extraction must skip them.
- No network requests anywhere in v1. No remote code (MV3 forbids it).
- Every AI finding must quote text that exists on the page; drop findings whose quote is not found.
- Rules engine must work with AI unavailable. Check `LanguageModel.availability()` and degrade gracefully.
- Auto-scan: only read pages that pass the cheap URL + DOM checkout pre-filter. Host access is optional and requested one site at a time from the popup ("Always check"); the all-sites switch lives only in popup settings, never in onboarding. Install must show no permission warning.
- Wording in UI says "may" and shows the source quote. Never claim a site is breaking the law.

## Working conventions
- Small vertical slices: one feature + its tests per change.
- Write or update a test before fixing a bug.
- Keep `ai.ts` thin so Prompt API changes touch one file.
- Run `npm test` and `npm run compile` after each change.
- Every new rule needs at least one fixture page that exercises it.
