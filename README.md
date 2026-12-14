# Yugen

A responsive anime discovery and streaming interface powered by the [AnimeFeed API](https://animefeed-api.vercel.app/).

## Run locally

This is a static site. From this folder, start any local HTTP server; for example:

```powershell
python -m http.server 4173
```

Then open `http://localhost:4173`.

## Tests

Run the API and data-normalization tests with:

```powershell
npm test
```

## Features

- Seasonal catalog and live title search from AnimeFeed.
- Search results update as you type; the homepage groups the seasonal feed into swipeable category shelves.
- Anime details, episode lists, subtitle/dub choice, provider-server selection, HLS quality selection, and captions when supplied by the selected stream.
- HLS playback through AnimeFeed's CORS-enabled relay when available, with episode-specific embed fallbacks only (provider homepage URLs are rejected).
- A locally stored watchlist using browser `localStorage`.
- Responsive desktop, tablet, and mobile layouts, glass-style panels, motion effects, and reduced-motion support.

The AnimeFeed service and upstream stream availability are external dependencies. When the API supplies an HLS relay URL, the site uses it to load streams whose media host does not allow browser playback. If that relay or provider is unavailable, playback may still fail; the site does not run its own media relay.
