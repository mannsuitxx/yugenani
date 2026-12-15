# Yugen

A responsive anime discovery and streaming interface backed by a lightweight server-side API proxy so upstream endpoints stay in `.env` and never appear in client code.

## Setup & Run Locally

1. Copy `.env.example` to `.env` and set your upstream API URL:

```powershell
Copy-Item .env.example .env
```

2. Start the Node server:

```powershell
npm start
```

3. Open `http://localhost:4173`.

> Note: Running with a plain static file server (such as `python -m http.server`) will not load `.env` or proxy `/api/*` requests. Use `npm start` locally or deploy with the included `api/[...path].js` serverless proxy (with `ANIMEFEED_API_BASE` configured in your hosting environment variables).

## Tests

Run the unit, proxy-security, and UI integrity tests with:

```powershell
npm test
```

## Features

- Animated welcome landing view, seasonal catalog, category shelves, and live search dropdown.
- Season-wise grouping (`Season 1`–`4`, `Final Season`, `Movies/OVAs`) across search results, details modal, and watch workspace.
- Custom themed HD HLS player with interactive scrubber, speed control, integrated quality and high-contrast subtitle overlay, plus `SUB`/`DUB` and server persistence across episodes.
- Server-side `/api/*` proxy with route allowlisting, per-IP rate limiting, security headers, static file allowlisting (blocking `.env` and server files), and upstream URL rewriting.
