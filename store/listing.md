# Chrome Web Store listing: What's the Catch

Copy each section into the Developer Dashboard. Images are in `store/images/`.

## Store listing tab

**Name:** What's the Catch

**Summary (132 characters max):**
Spots auto-renewals, trials that turn into charges, hidden fees and pre-ticked boxes on checkout pages. Runs on your device.

**Category:** Shopping

**Language:** English

**Description:**

Know the catch before you click Buy.

What's the Catch reads the fine print on checkout and sign-up pages and shows you, in plain words, what you are agreeing to:

• Free trials that turn into charges, and how long they last
• Subscriptions that renew automatically
• Intro prices that jump later ("$3.49/mo for 3 months, then $12.99/mo")
• Extra fees: service, processing, delivery, early termination
• Pre-ticked boxes for add-ons and marketing
• Cancellation that only works by phone or in person

Every point comes with the exact sentence from the page, and "Show me" scrolls to it.

PRIVATE BY DESIGN
• Nothing leaves your browser. No servers, no accounts, no tracking.
• Uses Chrome's built-in, on-device AI (Gemini Nano) where your computer supports it, plus rule-based checks that work everywhere.
• Never reads card numbers, passwords or what you type.

NO SCARY PERMISSIONS
The extension asks for no website access when you install it. Its icon fills in solid amber on pages that look like a checkout; click it, on any page and choose "Scan this page". On sites you use often, choose "Always check" and Chrome asks about that one site only.

What's the Catch points out terms that may matter to you. It can miss or misread terms, so always read the full terms before you buy. It does not give legal advice and does not judge whether a site follows the law.

**Images (all in `store/images/`):**
- Store icon: `public/icon/128.png`
- Screenshots (1280×800, upload in this order, 5 is the store maximum): `screenshot-1-card.png`, `screenshot-2-fees.png`, `screenshot-3-popup.png`, `screenshot-4-intro-price.png`, `screenshot-5-setup.png`
- Small promo tile (440×280): `promo-440x280.png`
- Marquee promo tile (1400×560, used if the store features the item): `marquee-1400x560.png`

**Additional fields:**
- Homepage URL: https://github.com/linproperty919-lab/What-s-the-Catch
- Support URL: https://github.com/linproperty919-lab/What-s-the-Catch/issues

## Privacy tab

**Single purpose:**
Show shoppers the terms that cost money later (automatic renewals, trial charges, intro prices, extra fees, pre-ticked add-ons) on checkout and sign-up pages, with the source sentence from the page.

**Permission justifications:**
- `activeTab`: Lets the user scan the current tab by clicking "Scan this page", without granting access to any site in advance.
- `scripting`: Injects the scanner into the current tab when the user clicks "Scan this page", and registers it on sites the user chose to always check.
- `declarativeContent`: Turns the toolbar icon amber on pages that look like a checkout (checkout words in the address or a card-number field), so the user knows a scan may help. Chrome does the matching; the extension does not read the page.
- `storage`: The extension uses chrome.storage.local to remember one thing: the list of websites where the user clicked "Don't check this site", so the extension stops scanning those sites. This list stays on the user's device. It is never sent anywhere, and the user can undo it from the popup ("Check again").
- Optional host permissions (`<all_urls>`): Requested only when the user clicks "Always check" for one site (Chrome asks about that site only) or turns on "Check every site automatically" in Settings. Used to scan checkout pages on those sites automatically.

**Remote code:** No, I am not using remote code.

**Data usage:** check "Website content" only. The extension reads the text of checkout pages to find terms, on the user's device. It is not collected or transmitted.

Certify all three:
- I do not sell or transfer user data to third parties, outside of the approved use cases.
- I do not use or transfer user data for purposes that are unrelated to my item's single purpose.
- I do not use or transfer user data to determine creditworthiness or for lending purposes.

**Privacy policy URL:**
https://github.com/linproperty919-lab/What-s-the-Catch/blob/main/PRIVACY.md

## Distribution tab

- Visibility: Public
- Regions: All regions (the AI reads English, Spanish, Japanese, German and French; the rules are English)
- Pricing: Free

## Package

Bump `version` in package.json (the store rejects an upload whose version is not higher than the live one), run `npm run zip`, and upload `.output/whats-the-catch-<version>-chrome.zip` under Package → Upload new package.
