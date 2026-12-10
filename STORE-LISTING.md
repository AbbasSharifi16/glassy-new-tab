# Glassy New Tab: store submission kit

Everything below is ready to copy into the Chrome Web Store and Microsoft Edge Add-ons forms.

## What's in this folder

| Path | What it is |
|---|---|
| `upload/glassy-new-tab-extension-1.0.0.zip` | **The extension.** Upload this same file to both stores. |
| `upload/glassy-new-tab-theme-light-1.0.0.zip` | Light theme (optional, separate listing) |
| `upload/glassy-new-tab-theme-dark-1.0.0.zip` | Dark theme (optional, separate listing) |
| `store-assets/` | Screenshots (1280×800), logo (300×300), icon (128×128), promo tile (440×280), banner (1400×560) |
| `privacy-policy.html` | Privacy policy page to put online (see step 1) |
| `glassy-new-tab-extension/` and the theme folders | Unzipped source of each upload, for testing |

## Before you submit

1. **Put the privacy policy online.** The contact email (info.positionhire@gmail.com) is already filled in. Host the page: The free way is GitHub Pages: create a public repository, upload the file as `index.html`, and turn on Pages in the repository settings. You get an address like `https://yourname.github.io/glassy-new-tab/`.
2. **Test the zip once.** In `edge://extensions` (Developer mode on), turn off your personal Liquid Glass extension, click **Load unpacked**, and pick `glassy-new-tab-extension`. Open a new tab and right-click a page.

---

## Listing text

**Name** (in the extension already)
```
Glassy New Tab – Glass Home Screen
```

**Summary / short description** (132 characters max)
```
A glass home screen for every new tab: app icons, dock, calendar, weather, and a frosted right-click menu.
```

**Category:** Productivity (Chrome) · Productivity (Edge)  
**Language:** English

**Description**
```
Turn every new tab into a calm, glassy home screen.

Glassy New Tab replaces your new tab page with a clean home screen made of frosted glass: your favourite sites as app icons, a dock, a clock, a calendar and live weather, all over a soft wave wallpaper that follows your light or dark mode.

HOME SCREEN
• Your sites as rounded app icons. Icons are found automatically, straight from each website.
• Add any site with the + button: type the address, and the icon and name fill in by themselves.
• Right-click an icon to edit: icons wiggle, so you can remove, rename or drag to reorder.
• A dock for the sites you use most, plus your frequently visited sites.
• Pages: when you have many icons, scroll or click the dots.

WIDGETS
• Clock and date.
• Calendar with today highlighted.
• Weather for your city, with temperature, high and low, and chance of rain. Click the temperature to switch °F/°C.
• Search bar that uses your browser's default search engine.

GLASS RIGHT-CLICK MENU
• A frosted, rounded right-click menu on web pages, with the actions you need for links, images, selected text and text boxes.
• Hold Shift while right-clicking to get the browser's normal menu any time.

LOOK AND FEEL
• Real glass: the background bends and blurs at the edge of each panel.
• Auto, Light and Dark appearance.
• Optional matching Light and Dark browser themes.

PRIVATE BY DESIGN
• Everything is stored in your browser only.
• No account, no ads, no tracking, no analytics.
• Weather comes from Open-Meteo using only the city you choose. The extension never asks for your location.

Free during early release. Early users keep all features free.
```

---

## Single purpose (Chrome asks for this)

```
Glassy New Tab gives the browser a consistent glass-style interface: it replaces the new tab page with a glass home screen (site shortcuts, dock, clock, calendar, weather) and shows the same glass style in the right-click menu on web pages.
```

## Permission justifications

| Permission | Justification to paste |
|---|---|
| `chrome_url_overrides` (new tab) | Replaces the new tab page with the extension's glass home screen. This is the main feature. |
| Host permission `<all_urls>` | Needed for two features: (1) the right-click menu runs on web pages so it can open when the user right-clicks; (2) when the user adds a site, the extension loads that site's page and icon to show its app icon. No page content is collected or sent anywhere. |
| Content scripts on all pages | Shows the glass right-click menu on web pages. It only looks at the element the user right-clicked (link, image, selected text or text box) to offer the right actions. |
| `storage` | Saves the user's app icons, dock, weather city and appearance choice on their device. |
| `topSites` | Shows the user's most visited sites in the dock. Read locally, never transmitted. |
| `search` | Sends what the user types in the search bar to their default search engine. |
| `favicon` | Shows site icons from the browser's own icon cache when a site doesn't provide one. |
| `downloads` | "Save Image As…" in the right-click menu. |
| `clipboardRead` | "Paste" in the right-click menu. |
| `clipboardWrite` | "Copy", "Cut", "Copy Link" and "Copy Image" in the right-click menu. |
| Remote code | **No.** All code is inside the package. |

## Privacy practices (Chrome "Privacy" tab)

- **Data collected:** tick **Location** only, because the city the user picks is sent to Open-Meteo for the weather. Leave everything else unticked: the extension keeps all other data on the device and sends nothing to you.
- Tick all three certifications:
  - I do not sell or transfer user data to third parties, apart from the approved use cases.
  - I do not use or transfer user data for purposes that are unrelated to my item's single purpose.
  - I do not use or transfer user data to determine creditworthiness or for lending purposes.
- **Privacy policy URL:** your hosted page from step 1.

---

## Upload steps: Chrome Web Store

1. Go to the [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole) and sign in with the Google account you want to publish under.
2. First time only: accept the developer agreement and pay the one-time registration fee ($5). Verify your contact email.
3. Click **New item** and upload `upload/glassy-new-tab-extension-1.0.0.zip`.
4. **Store listing** tab:
   - Paste the description.
   - Pick the category and language.
   - Upload `store-assets/icon-128x128.png` as the store icon.
   - Upload the four `screenshot-*.png` files.
   - Upload `promo-small-440x280.png` (and `promo-marquee-1400x560.png` if you like).
5. **Privacy** tab:
   - Paste the single purpose.
   - Paste each permission justification and answer "No" to remote code.
   - Fill in the data use answers above, and add the privacy policy URL.
6. **Distribution** tab: free, public, all regions.
7. Click **Submit for review**. You'll get an email when it's approved, usually within a few days. Broad permissions like `<all_urls>` can make it take longer.

## Upload steps: Microsoft Edge Add-ons

1. Go to [Microsoft Partner Center](https://partner.microsoft.com/dashboard/microsoftedge/overview) and register for the Microsoft Edge program. It's free. Sign in with a Microsoft account.
2. Click **Create new extension** and upload the **same** `upload/glassy-new-tab-extension-1.0.0.zip`.
3. **Availability:** public, all markets.
4. **Properties:**
   - Category: Productivity.
   - Privacy policy: Yes, with your URL.
   - Paste the permission explanations into the notes for certification if asked.
5. **Store listings** (English):
   - Paste the description and summary.
   - Logo: `store-assets/logo-300x300.png`.
   - Screenshots: the four `screenshot-*.png` files.
   - Small promotional tile: `promo-small-440x280.png`.
6. **Submission:** in "Notes for certification", say that the right-click menu can be bypassed with Shift + right-click, and that no account is needed to test.
7. Click **Publish**. Review usually takes up to about 7 business days.

## The themes (optional)

- **Chrome Web Store:** each theme is its own item. Repeat the Chrome steps with `glassy-new-tab-theme-light-1.0.0.zip` and `glassy-new-tab-theme-dark-1.0.0.zip`, with category **Themes**. Use a screenshot of the browser window with the theme applied.
- **Edge Add-ons:** check whether Partner Center offers theme submission for your account. If it doesn't, Edge users can still install the themes from the Chrome Web Store.

## Publishing updates later

1. Raise `"version"` in `manifest.json` (for example `1.0.0` → `1.0.1`).
2. Zip again, with `manifest.json` at the top of the zip.
3. Upload it to the existing item in each dashboard and submit. Users get the update automatically.
