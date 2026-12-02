# Atlas

A small, fast, minimal web browser for iPhone and iPad, by Ninebolt Studios.

There are two versions:

| | What it is | How to get it |
|---|---|---|
| **Atlas (web)** | Full-screen start page: search, tabs, favorites, private mode | Open https://ninebolt-studios.github.io/Ashfall/atlas/Atlas.mobileconfig in Safari, then Settings → Profile Downloaded → Install. Or open https://ninebolt-studios.github.io/Ashfall/kite/ and tap Share → Add to Home Screen. |
| **Atlas (native app)** | Real browser: real tabs, ad and tracker blocking, reader, hide-anything, sleeping tabs, private tabs | Download [Atlas.ipa](https://github.com/Ninebolt-Studios/Ashfall/releases/download/atlas-latest/Atlas.ipa) and install it with Sideloadly on Windows or Mac using your own Apple ID (re-install every 7 days, or turn on Sideloadly's automatic refresh). |

## Code

- `kite/`: the web version (one HTML file plus an offline service worker). The folder keeps its old name so installed icons keep working.
- `browser/Atlas.swiftpm`: the native app in Swift (SwiftUI + WebKit). It also opens in Swift Playgrounds or Xcode.
- `browser/project.yml` + `.github/workflows/atlas-ios.yml`: GitHub builds `Atlas.ipa` on a Mac in the cloud on every change.
- `tools/make_atlas_profile.py`: rebuilds the install profile.
