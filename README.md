# Pokémon TCG Watchlist

A modern web application for tracking Pokémon card prices from TCGplayer and PriceCharting.

## Features

- **Multi-Source Price Tracking**: Track prices from both TCGplayer and PriceCharting
- **Automatic Card Merging**: Cards from different sources are automatically merged when they represent the same physical card
- **Comprehensive Pricing Data**: 
  - TCGplayer market prices
  - PriceCharting graded prices (Ungraded, Grade 7, 8, 9, 9.5, 10)
- **Smart Duplicate Prevention**: Prevents adding the same card multiple times
- **Real-time Refresh**: Update prices from both sources with a single click
- **Profile Management**: Support for multiple user profiles
- **Modern UI**: Clean, responsive interface built with Next.js and Tailwind CSS

## Supported Sources

- **TCGplayer**: Market prices and card information
- **PriceCharting**: Graded card prices and condition-specific data

## Getting Started

### Database Setup

Use a separate PostgreSQL database for development. Copy `env.example` to `.env.local`, set `DATABASE_URL`, then run `npm ci`.

### Editing and administration

Reading watchlists is public. To enable adding and deleting cards across profiles, set `WATCHLIST_EDITOR_KEY` on the server. Choose **Edit watchlist**, enter the editor key, then select **Unlock**. The browser receives a signed HttpOnly cookie for eight hours. **Lock editing** clears it on this browser. Rotating the editor key invalidates all sessions.

For administrative API calls, send `WATCHLIST_ADMIN_KEY` in the `x-api-secret` header over HTTPS. Only trusted API clients need this key. It permits card edits, exports, scraping, refreshes, diagnostic checks and workflow dispatch. Neither query parameters nor an editor session grant administrative access.

Generate each key separately with `openssl rand -hex 32`. Missing keys disable the corresponding access method, including during development. Matching keys disable both. Do not put keys in Git, frontend variables, or URLs. See [deployment](DEPLOYMENT.md) for rotation.

### Development Server

Use Node.js 24. Install the matching local browser with `npx playwright-core install chromium`. The hosted Linux workers use the Chromium binary pinned in the lockfile. To run the batch script locally, compile the server library first with `npx tsc -p tsconfig.lib.json`.

Start the app with the following command.

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

## Development checks

After installing dependencies with `npm ci`, run:

```bash
npm test
npm run type-check
npm run lint
npm run build
node scripts/check-security.mjs
npm audit --audit-level=high
```

`npm test` compiles and runs the Node.js regression suite with mocked database and scraper dependencies. It overrides database/cache connection settings and does not require a live database, Redis, or browser. The separate security check starts the built app on loopback with ephemeral keys and runs a Chromium smoke test. It requires the browser setup above. These checks run on pushes and pull requests.

Set `REDIS_URL` for shared request limits and caching. Without a ready Redis connection, reads use PostgreSQL and rate limits apply per server process. Vercel supplies the client IP. Other deployments share one bucket per operation unless a trusted proxy is configured in `requestAddress`.

## Usage

1. **Add Cards**: Paste TCGplayer or PriceCharting URLs to add cards to your watchlist
2. **Automatic Merging**: Cards with the same name and number are automatically merged
3. **Track Prices**: Monitor both market prices and graded card values
4. **Refresh Data**: Click refresh to get the latest prices from both sources
5. **Manage Cards**: Unmerge cards if needed or remove them from your watchlist

## Technology Stack

- **Frontend**: Next.js 15, React 19, TypeScript
- **Styling**: Tailwind CSS
- **Database**: PostgreSQL with Prisma ORM
- **Web Scraping**: Playwright with Chromium
- **Deployment**: Vercel

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

## Database recovery

Use [Neon backup and restore](https://neon.com/docs/postgres/backup-restore/branch-restore) for the branch that actually serves production. Confirm the branch and its available restore window before changing or restarting a job that writes prices. To test a recovery point, use a separate recovery branch rather than restoring over production.

Keep any database exports out of Git and GitHub Actions artifacts. If an independent backup is needed, use encrypted, access-controlled storage and verify that it can be restored. The optional `npm run backup:json` export is not a full database backup and must be kept private.
