# 🪁 Kite

**A small, fast, quiet web browser for iPhone and iPad.** Built on the WebKit already inside iOS, so the app is tiny and adds no browser engine of its own. A Ninebolt Studios app.

## Features

| | |
|---|---|
| **Address pill** | One field for searching and typing addresses. It sits at the bottom on iPhone, within thumb reach, and on top on iPad. Shows live matches from your bookmarks and history as you type. |
| **All tabs in one sheet** | A grid of page previews, a separate set of private tabs, close all, and reopen closed tabs. |
| **Ads & trackers blocked** | 50+ ad and tracker networks are stopped before the page loads them. |
| **Reader** | Shows just the article, in clean type with no scripts. Adjustable text size, and it follows light/dark mode. |
| **Hide anything** | ⋯ → *Hide Something on Page*, then tap a banner, pop-up or box to hide it on that site for good. |
| **Sleeping tabs** | Tabs you haven't looked at in 30 minutes give back their memory and keep their place, history and preview. All background tabs sleep at once if iOS runs low on memory. |
| **Site shortcuts** | `yt lofi` searches YouTube, `w paris` searches Wikipedia, plus `gh`, `r`, `a`, `m`, `img`, `g`. |
| **Your search engine** | DuckDuckGo (default), Google, Bing, Brave, Startpage or Ecosia. |
| **Page zoom per site** | Each site remembers its own zoom. |
| **Private tabs** | Their own cookies. Nothing is kept once they're closed. |
| **Everything else** | Pull to refresh, find on page, request desktop site, share sheet, bookmarks, searchable history, letter icons (no favicon downloads), links that open a new window open as a tab (Back returns you to where you came from), tel:/mailto:/App Store links handed to iOS, HTTPS upgrades, session restore, light & dark mode. |
| **iPad keyboard** | ⌘T new tab · ⌘⇧N private tab · ⌘W close · ⌘⇧T reopen · ⌘L address · ⌘R reload · ⌘[ / ⌘] back/forward · ⌘F find · ⌘⇧R reader · ⌘⇧H hide · ⌘+ / ⌘− / ⌘0 zoom |

Your history, bookmarks and settings stay on the device. Nothing is sent anywhere.

## Run it on an iPad (no Mac needed)

1. Install **Swift Playgrounds** (free, from the App Store).
2. In Safari on the iPad, download **[Kite.zip](Kite.zip)** (tap *View raw* on GitHub), then open it in the **Files** app to unzip it.
3. Tap **Kite.swiftpm**. It opens in Swift Playgrounds.
4. Press **▶ Run**. The browser opens right inside Playgrounds.

From Swift Playgrounds you can also send it to **App Store Connect / TestFlight** (needs an Apple Developer account) and install it as a real app on any iPhone or iPad.

## Run it on a Mac

Open `Kite.swiftpm` in **Xcode 15 or later** (or Swift Playgrounds for Mac), pick an iPhone or iPad simulator or your own device, and press Run. To install it on your own iPhone, choose your Apple ID team under *Signing & Capabilities*.

Requires iOS / iPadOS 17 or later.

## Code layout

| File | What it does |
|---|---|
| `KiteApp.swift` | App entry and iPad keyboard shortcuts |
| `BrowserStore.swift` | Tabs, bookmarks, history, settings, sleeping tabs, per-site zoom and hidden items |
| `BrowserTab.swift` | One tab: wraps `WKWebView`, navigation, pop-ups, JS dialogs, reader, hide picker |
| `ContentView.swift` | Main screen: address pill, toolbars, menu |
| `HomeView.swift` | New-tab page, favorites, live suggestions |
| `TabsView.swift` / `LibraryView.swift` / `SettingsView.swift` / `ReaderView.swift` | The sheets |
| `ContentBlocker.swift` | Ad and tracker blocking rules |
| `PageScripts.swift` | JavaScript for the reader and the hide picker (runs in Kite's own isolated script world) |
| `Models.swift` | Search engines, site shortcuts, bookmarks, history |

## The web version (install with a profile, no App Store)

The [`kite/`](../kite) folder is Kite as a full-screen web app that installs on the Home Screen from a `.mobileconfig` profile, the same way Ashfall does:

1. Open **https://ninebolt-studios.github.io/Ashfall/kite/Kite.mobileconfig** in **Safari** on the iPhone or iPad (or open https://ninebolt-studios.github.io/Ashfall/kite/ and tap **Get**).
2. Tap **Allow**, then go to **Settings → Profile Downloaded → Install**.
3. The Kite icon appears on the Home Screen and opens full screen.

Searches and sites open in iOS's built-in browser sheet (with back/forward, share and **Done** to come back to Kite). To point the profile at a different address, run `python3 tools/make_kite_profile.py https://your-address/`.
