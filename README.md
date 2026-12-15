# Yugen

A responsive anime discovery and streaming interface backed by a server-side API proxy so upstream endpoints stay in `.env` / hosting environment variables and never appear in client code.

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

## Deploying to Vercel

1. In your Vercel project go to **Settings → Environment Variables**.
2. Add `ANIMEFEED_API_BASE` with your upstream API URL (because `.env` is gitignored and not pushed to GitHub).
3. Redeploy the project. [vercel.json](vercel.json) routes `/api/*` requests to [api/handler.js](api/handler.js).

## Tests

Run the unit, proxy-security, Vercel rewrite, and UI integrity tests with:

```powershell
npm test
```

## Features

- Animated welcome landing view, seasonal catalog, category shelves, and live search dropdown.
- Season-wise grouping (`Season 1`–`4`, `Final Season`, `Movies/OVAs`) across search results, details modal, and watch workspace.
- Custom themed HD HLS player with interactive scrubber, speed control, integrated quality and high-contrast subtitle overlay, plus `SUB`/`DUB` and server persistence across episodes.
- Server-side `/api/*` proxy with route allowlisting, per-IP rate limiting, security headers, static file allowlisting (blocking `.env` and server files), and upstream URL rewriting.
