<p align="center">
  <img src="build/icon.png" alt="Hippo Browser logo" width="120">
</p>

<h1 align="center">Hippo Browser</h1>

<p align="center">
  <strong>The browser with a thick skin.</strong><br>
  A black and gray desktop browser for Windows, with liquid glass panels, a glass cursor and animated tabs.
</p>

<p align="center">
  <img src="https://img.shields.io/github/v/release/hippo-sys/hippo-browser?label=version&color=444444" alt="Latest version">
  <img src="https://img.shields.io/badge/platform-Windows%2010%2B-444444" alt="Platform: Windows 10 or later">
</p>

<p align="center">
  <a href="https://github.com/hippo-sys/hippo-browser/releases/latest"><strong>Download</strong></a> |
  <a href="https://hippo-sys.github.io/hippo-browser/"><strong>Website</strong></a>
</p>

## Features

- **Ad and tracker blocking.** Powered by the open-source Ghostery blocker.
- **Private windows.** No history, and cookies are cleared on close.
- **History and downloads.** Reopen pages and find downloaded files.
- **Clear browsing data.** Remove history, cookies and cache from inside the app.
- **Camera and microphone.** Websites ask first, so video and voice calls work.
- **Extensions.** Load unpacked extensions (only some Chrome extensions are supported).
- **Bookmark sync.** Share bookmarks between devices through a cloud folder such as OneDrive.
- **Liquid glass interface.** Frosted panels float over slowly moving shapes and catch the light under your pointer.
- **Glass cursor.** A soft ring follows the pointer and ripples when you click, on web pages too.
- **Animated tabs.** Tabs spring open and slide away, and links that open new windows open as tabs.
- **Start page.** A clock, a search box and your bookmarks.
- **Bookmarks.** Select the star to save the current page.
- **Brave Search built in.** Nothing to choose or set up.
- **Guided setup.** Choose your effects on first launch, or reopen setup with the gear button.
- **Automatic updates.** New versions download in the background, and Hippo offers to restart.

## Installation

Requires 64-bit Windows 10 or later.

1. Download `Hippo-Browser-Setup-x.y.z.exe` from the [latest release](https://github.com/hippo-sys/hippo-browser/releases/latest).
2. Run the file and follow the installer.
3. Open Hippo Browser and complete the short setup.

> **Note:** The installer is not code-signed yet, so Windows may warn that the publisher is unknown. Continue only if you downloaded the file from this repository or the official website.

## Keyboard shortcuts

| Action | Shortcut |
| --- | --- |
| New tab | `Ctrl` + `T` |
| Close tab | `Ctrl` + `W` |
| Go to the address bar | `Ctrl` + `L` |
| Reload the page | `Ctrl` + `R` |
| History | `Ctrl` + `H` |
| Downloads | `Ctrl` + `J` |
| New private window | `Ctrl` + `Shift` + `N` |

## Privacy

- No account is needed.
- Bookmarks, settings and website data are stored on your computer.
- Hippo sends no usage reports. It contacts GitHub to check for updates and to download blocking lists.
- Websites ask before using your camera or microphone, and cannot use your location or send notifications.
- Your searches go to Brave Search, under its privacy policy.

## Not included yet

- Screen sharing
- Syncing history or passwords
- Installing from the Chrome Web Store
- Installers for macOS and Linux

## Development

Hippo Browser is built with [Electron](https://www.electronjs.org/), which uses the Chromium engine. You need [Node.js](https://nodejs.org/) (LTS).

```bash
npm install      # install dependencies
npm start        # run the app
npm run dist     # build an installer into dist/
```

| File | Purpose |
| --- | --- |
| `main.js` | Window, shortcuts, permissions and updates |
| `preload.js` | Secure bridge between the app and its interface |
| `app.html` | Browser interface and setup screens |
| `index.html` | Project website |
| `build/` | Icon and installer artwork |
| `.github/workflows/build.yml` | Builds and publishes the Windows installer |

## Releasing an update

1. Upload or commit your changes.
2. Raise `version` in `package.json`, for example from `1.0.0` to `1.0.1`.
3. GitHub Actions builds the installer and publishes the release. Installed copies then update themselves.

## Feedback

Found a bug or have an idea? [Open an issue](https://github.com/hippo-sys/hippo-browser/issues).
