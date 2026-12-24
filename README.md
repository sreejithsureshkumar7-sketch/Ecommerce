# Sree Shop — Full-Stack E-Commerce Web Application

Features: user/admin login, product catalog, cart, checkout, order tracking,
admin product/order management, search, category filter, wishlist, dark mode,
toast notifications.

The frontend (`index.html`, `style.css`, `app.js`) talks to the same-origin
`/api` backend in `server.js` (Express, JWT auth, JSON file database) when it
is reachable. On static hosting with no backend (for example GitHub Pages) it
falls back to a localStorage demo database and shows a visible banner:
"Demo mode: data saved on this device only · டெமோ: தரவு இந்த சாதனத்தில் மட்டும்".
In demo mode nothing is sent to a server; accounts, products and orders exist
only in that browser on that device.

## Environment variables

Names only — set real values in your host's environment settings, never in code:

- `PORT` — port the server listens on (defaults to `5000` locally).
- `JWT_SECRET` — secret used to sign login tokens. Always set a strong,
  private value in production; the built-in fallback is for local use only.

## Run locally

1. Install Node.js.
2. Open a terminal in this project folder (the repo root).
3. Run: `npm install`
4. Optionally set `PORT` and `JWT_SECRET` in your shell.
5. Run: `npm start`
6. Open: http://localhost:5000 (or your chosen `PORT`).

Seed logins (created on first run):

- Admin: admin@shop.com / admin123
- User: user@shop.com / user123

## Health check

`GET /health` returns simple JSON, for example `{"ok":true,"service":"sree-shop"}`.
Use it to confirm the backend (not just the static page) is running:
http://localhost:5000/health

## Deploy

### Vercel (backend + frontend)

`vercel.json` already routes all requests to `server.js`.

1. Import this repository into Vercel.
2. In the Vercel project settings, add the `JWT_SECRET` environment variable
   (do not commit its value). `PORT` is provided by the host.
3. Deploy, then open `/health` on the deployed URL to confirm the API is up.

Note: on Vercel the JSON database lives in `/tmp`, which is ephemeral — data
can reset when the instance restarts. For lasting production data, move the
database to a hosted database service.

### Static hosting only (demo mode)

Serving only `index.html`, `style.css` and `app.js` (for example GitHub Pages)
runs the localStorage demo described above, with the demo-mode banner shown.
That is a demo, not a real store backend.
