# Business Reader

Installable PWA that browses and reads the private markdown knowledge base [`abdelrahmangasser555/business`](https://github.com/abdelrahmangasser555/business) (`main`). Content is fetched live from GitHub on every visit (with ~60s server cache), so pushes to the repo appear without redeploying the reader.

## Stack

- React + Vite + TypeScript
- Vercel serverless functions (`/api`) for GitHub access
- [`vite-plugin-pwa`](https://vite-pwa-org.netlify.app/) (manifest, icons, service worker + offline cache for recently read files)

## Local setup

```bash
npm install
cp .env.example .env.local
```

Edit `.env.local` and set **`GITHUB_TOKEN`** — a GitHub personal access token (classic or fine-grained) with **read access** to the `business` repo. The token is used only in `/api` on the server and in the Vite dev middleware; it is never sent to the browser.

Optional overrides (defaults shown):

| Variable | Default |
|----------|---------|
| `GITHUB_OWNER` | `abdelrahmangasser555` |
| `GITHUB_REPO` | `business` |
| `GITHUB_BRANCH` | `main` |

```bash
npm run dev
```

Open [http://localhost:5173](http://localhost:5173). Use the refresh button in the header to bypass the 60s cache after pushing to `main`.

### Public repo mode (no token)

If `GITHUB_TOKEN` is unset, the API calls GitHub without authentication. That works only when `GITHUB_REPO` is **public**; private repos return 404.

## Deploy on Vercel

1. Import this repository in Vercel.
2. Framework preset: **Vite** (build: `npm run build`, output: `dist`).
3. Add environment variable **`GITHUB_TOKEN`** (same as above) in the Vercel project settings.
4. Optionally set `GITHUB_OWNER`, `GITHUB_REPO`, `GITHUB_BRANCH`.
5. Deploy.

Vercel automatically serves:

- Static assets from `dist`
- `api/tree.ts` → `GET /api/tree`
- `api/file.ts` → `GET /api/file?path=...` (markdown JSON)
- `api/raw.ts` → `GET /api/raw?path=...` (binary inline stream)

## API (used by the app)

| Endpoint | Description |
|----------|-------------|
| `GET /api/tree?refresh=1` | Recursive tree of `.md` files (Git trees API) |
| `GET /api/file?path=foo/bar.md&refresh=1` | Raw markdown (contents API, raw Accept header) |

Responses include `Cache-Control` (~60s). Passing `refresh=1` clears the in-memory cache for that resource.

## Reading UI

- Collapsible folder tree with filename search (drawer on mobile)
- Breadcrumbs and deep links: `/read/path/to/file.md#section`
- GFM: tables, task lists, fenced code; `mermaid` code blocks render diagrams
- Relative `.md` links and `#anchors` navigate inside the app
- Sketch-style typography (paper texture, hand-drawn headings, marker highlights) with readable body text

## Settings

Gear icon → themes, fonts, font size, line height, content width, heading-font toggle. Stored in `localStorage`.

Built-in themes: **Sketch Light**, **Sketch Dark**, **Clean Minimal**, **Sepia Paper**, **High Contrast**.

### Adding a theme

Themes are CSS variable sets on `[data-theme="your-id"]` in `src/styles/themes.css`:

1. Copy an existing block (e.g. `[data-theme='sketch-light']`).
2. Change the `data-theme` attribute value and adjust variables (`--bg-app`, `--bg-paper`, `--ink`, `--accent`, etc.).
3. Register the theme in `src/lib/settings.ts` (`ThemeId` union + `THEMES` array).

The settings provider applies `document.documentElement.dataset.theme` from the user’s choice — no extra wiring required.

## PWA / offline

- Install from the browser (manifest + icons in `public/icons/`).
- The service worker precaches the app shell and uses stale-while-revalidate for `/api/file` responses.
- Recently opened files are also stored in `localStorage` so the last-read content can display when the network fails.

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Vite dev server + `/api` middleware |
| `npm run build` | Production build |
| `npm run preview` | Preview `dist` |
| `node scripts/generate-icons.mjs` | Regenerate PNG icons from `public/favicon.svg` |

## License

Private / owner use.