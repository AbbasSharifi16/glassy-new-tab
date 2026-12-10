# Glassy New Tab

A glass home screen for every new tab in Chrome and Microsoft Edge: app icons, a dock, a clock, a calendar and live weather over a soft wave wallpaper, plus a frosted right-click menu on web pages.

![Glassy New Tab, light mode](store-assets/screenshot-1-home-light.png)

## Features

- **Home screen:** your sites as rounded app icons. Icons are found automatically from each website. Add sites with **+**. Right-click an icon to remove, rename or reorder.
- **Dock:** the sites you use most, plus your frequently visited sites.
- **Widgets:** clock and date, calendar, and weather for your city (from [Open-Meteo](https://open-meteo.com/), no account needed).
- **Glass right-click menu** on web pages. Hold **Shift** while right-clicking for the browser's normal menu.
- **Auto, Light and Dark** appearance, with optional matching browser themes.
- **Private:** everything is stored in your browser. No account, ads, tracking or analytics. See the [privacy policy](docs/index.html).

## Install from source

1. Download this repository (**Code → Download ZIP**) and unzip it.
2. Open `chrome://extensions` (Chrome) or `edge://extensions` (Edge) and turn on **Developer mode**.
3. Click **Load unpacked** and choose the `glassy-new-tab-extension` folder.
4. Optional: load `glassy-new-tab-theme-light` or `glassy-new-tab-theme-dark` the same way for a matching browser theme.

## Repository layout

| Folder | Contents |
|---|---|
| `glassy-new-tab-extension/` | The extension (Manifest V3) |
| `glassy-new-tab-theme-light/`, `glassy-new-tab-theme-dark/` | Matching browser themes |
| `store-assets/` | Store screenshots, logo and promo images |
| `docs/` | Privacy policy, published with GitHub Pages |
| `STORE-LISTING.md` | Store listing text and submission steps |

## Credits

The glass refraction technique follows [Glisse](https://github.com/0kzh/glisse) (MIT) and [kube.io's write-up on glass in CSS and SVG](https://kube.io/blog/liquid-glass-css-svg/).
