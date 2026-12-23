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
This project uses PostgreSQL for both development and production environments:
- **Production**: Neon PostgreSQL (configured via Vercel environment variables)
- **Development**: Same Neon PostgreSQL database (shared for consistency)

### Environment Setup
1. Copy environment variables from Vercel:
   ```bash
   vercel env pull .env.local
   ```

2. Generate Prisma client:
   ```bash
   npx prisma generate
   ```

### Development Server
First, run the development server:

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
```

`npm test` compiles and runs the Node.js regression suite with mocked database and scraper dependencies. It overrides database/cache connection settings and does not require a live database, Redis, or browser. The same checks run on pushes and pull requests.

Redis is optional. Set `REDIS_URL` to enable caching and request limits; without it, the app reads directly from PostgreSQL. Unavailable Redis connections fall back without blocking requests, with a 500 ms limit on cache operations. Request limits also fail open during Redis outages.

## Usage

1. **Add Cards**: Paste TCGplayer or PriceCharting URLs to add cards to your watchlist
2. **Automatic Merging**: Cards with the same name and number are automatically merged
3. **Track Prices**: Monitor both market prices and graded card values
4. **Refresh Data**: Click refresh to get the latest prices from both sources
5. **Manage Cards**: Unmerge cards if needed or remove them from your watchlist

### Price data

The watchlist and CSV export prefer TCGplayer for market prices and PriceCharting for ungraded and graded prices. A valid quote from the other source fills a gap. The date on a card tracks the oldest quote among market, ungraded, grade 9 and grade 10 prices. Cards without any of these quotes show “not yet synced.”

The weekly job and the app both preserve existing prices when a source returns missing, zero or invalid quotes. An image-only update does not advance the price check time. The weekly job compiles the shared TypeScript modules with `npx tsc -p tsconfig.lib.json` before loading them from `dist/lib`.

## Technology Stack

- **Frontend**: Next.js 15, React 19, TypeScript
- **Styling**: Tailwind CSS
- **Database**: PostgreSQL with Prisma ORM
- **Web Scraping**: Puppeteer with Chromium
- **Deployment**: Vercel

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

## Database recovery

Use [Neon backup and restore](https://neon.com/docs/postgres/backup-restore/branch-restore) for the branch that actually serves production. Confirm the branch and its available restore window before changing or restarting a job that writes prices. To test a recovery point, use a separate recovery branch rather than restoring over production.

Keep any database exports out of Git and GitHub Actions artifacts. If an independent backup is needed, use encrypted, access-controlled storage and verify that it can be restored. The optional `npm run backup:json` export is not a full database backup and must be kept private.
