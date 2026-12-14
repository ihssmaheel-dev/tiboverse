<div align="center">

<img src="public/tibos/prime.webp" alt="Tibo Prime" width="180" />

# tiboverse.

**One Tibo. Infinite possibilities.**  
An unofficial, community-built internet experiment exploring variations of a single photograph.

Live site: **[tiboverse.vercel.app](https://tiboverse.vercel.app)**

</div>

---

## How It Works

There is no database—**Git is the backend**:

1. Every approved Tibo lives in [`src/data/tibos.json`](src/data/tibos.json) with a `640×640` WebP portrait in `public/tibos/`.
2. Community members sign in with GitHub on the web app, upload a variation (auto-cropped `1:1` to WebP in-browser and sanitized server-side with `sharp`), and slide to open a Pull Request.
3. Each PR writes only `public/tibos/<slug>.webp` and `src/data/submissions/<slug>.json`, preventing merge conflicts across concurrent submissions.
4. Merging PRs into `staging` triggers a GitHub Action (`compile-tibos.yml`) that compiles `src/data/tibos.json`, and `batch-release.yml` promotes `staging → main` on schedule (or manually) so Vercel builds only once per batch.

## Features

- **14× Dense Gallery Grid** (adjustable `5×`–`16×` on desktop) filled cleanly with open silhouette slots
- **Waiting & Queued Status Tiles** synced from open PRs and `staging`
- **Find Prime Mini-Game**, **Shuffle**, **Random**, live **Search**, and **Seen Discovery Counter**
- **Dynamic Tab Favicon** matching the currently inspected Tibo
- **Standalone Permalink Pages** (`/tibo/[slug]`) with auto-generated `1200×630` Open Graph cards
- **Security & Anti-Abuse**: HMAC-signed sessions, strict same-origin CSRF checks, `sharp` WebP sanitization, per-IP/user rate limits, Upstash Redis & Cloudflare Turnstile support, CSP + HSTS headers

---

## Local Development

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env.local` and fill in your GitHub OAuth & repo token credentials:
   ```bash
   cp .env.example .env.local
   ```
3. Run the development server:
   ```bash
   npm run dev
   ```
4. Open [http://localhost:3000](http://localhost:3000).

## Useful Scripts

- `npm run dev` — Start Next.js dev server
- `npm run build` — Build production bundle
- `npm run lint` — Run ESLint
- `npm run compile-tibos` — Compile `src/data/submissions/*.json` into `src/data/tibos.json`
- `npm run validate-catalog` — Verify catalog integrity and WebP files

## License

MIT — see [LICENSE](LICENSE).  
Not affiliated with Thibault Sottiaux or OpenAI.
