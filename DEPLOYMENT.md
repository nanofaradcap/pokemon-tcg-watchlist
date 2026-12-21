# Deployment Guide for Pokemon TCG Watchlist

## Prerequisites

1. **Vercel Account**: Sign up at [vercel.com](https://vercel.com)
2. **GitHub Repository**: Push your code to GitHub
3. **Domain**: Your domain `chencat.com` should be configured in Namecheap

## Step 1: Set up PostgreSQL Database

### Option A: Vercel Postgres (Recommended)
1. Go to your Vercel dashboard
2. Create a new project
3. Go to Storage tab
4. Add a Postgres database
5. Copy the connection string

### Option B: Railway Postgres
1. Go to [railway.app](https://railway.app)
2. Create a new project
3. Add a PostgreSQL database
4. Copy the connection string

### Option C: Supabase
1. Go to [supabase.com](https://supabase.com)
2. Create a new project
3. Go to Settings > Database
4. Copy the connection string

## Step 2: Deploy to Vercel

1. **Connect GitHub Repository**:
   - Go to [vercel.com/new](https://vercel.com/new)
   - Import your GitHub repository
   - Select the repository

2. **Configure Environment Variables**:
   ```
   DATABASE_URL=postgresql://username:password@host:port/database
   SCRAPE_CONCURRENCY=2
   SCRAPE_TIMEOUT_MS=12000
   ENABLE_TCGPLAYER_API=false
   TCGPLAYER_PUBLIC_KEY=
   TCGPLAYER_PRIVATE_KEY=
   NODE_ENV=production
   NEXT_PUBLIC_APP_URL=https://cards.chencat.com
   ```

3. **Set the runtime**. Use Node.js 24 with Linux x64 functions for the bundled Chromium browser. Remove any obsolete `CHROMIUM_PACK_URL` setting.

4. **Configure access before deploying**. Generate two fresh independent values using `openssl rand -hex 32` twice. Set `WATCHLIST_EDITOR_KEY` for UI edits and `WATCHLIST_ADMIN_KEY` only if administrative API access is needed. Use separate values for each environment. Remove `NEXT_PUBLIC_API_SECRET` and `API_SECRET`. Never reuse an old key. Replace old credentials in any automation and restrict or retire old deployments that still accept them.

5. **Deploy**:
   - Click "Deploy"
   - Wait for the build to complete

## Step 3: Set up Custom Domain

1. **In Vercel Dashboard**:
   - Go to your project
   - Go to Settings > Domains
   - Add `cards.chencat.com`

2. **In Namecheap**:
   - Go to your domain management
   - Update DNS records:
     - Type: CNAME, Host: cards, Value: use the exact target shown in Vercel Domain Settings (often `*.vercel-dns-*.com`)
   - (Optional redirect setup)
     - Keep `@` and `www` connected in Vercel if you want redirects to `https://cards.chencat.com`

## Step 4: Database Migration

After deployment, run the database migration:

```bash
# Install Vercel CLI
npm i -g vercel

# Run migration
vercel env pull .env.local
npx prisma db push
```

## Step 5: Verify Deployment

1. Visit `https://cards.chencat.com`
2. Confirm public browsing works, unlock editing and test adding a card in a preview with a test database
3. Verify all functionality works

## Environment Variables Reference

| Variable | Description | Required | Default |
|----------|-------------|----------|---------|
| `WATCHLIST_EDITOR_KEY` | Shared key for watchlist editors | For browser edits | Disabled |
| `WATCHLIST_ADMIN_KEY` | Server-to-server administration | For API clients | Disabled |
| `DATABASE_URL` | PostgreSQL connection string | Yes | - |
| `SCRAPE_CONCURRENCY` | Number of concurrent scraping requests | No | 2 |
| `SCRAPE_TIMEOUT_MS` | Timeout for scraping requests (ms) | No | 12000 |
| `ENABLE_TCGPLAYER_API` | Enable TCGplayer API integration | No | false |
| `TCGPLAYER_PUBLIC_KEY` | TCGplayer API public key | No | - |
| `TCGPLAYER_PRIVATE_KEY` | TCGplayer API private key | No | - |
| `NODE_ENV` | Environment mode | Yes | production |
| `NEXT_PUBLIC_APP_URL` | Public app URL | Yes | https://cards.chencat.com |

## Troubleshooting

### Common Issues:

1. **Database Connection Error**:
   - Verify `DATABASE_URL` is correct
   - Check if database is accessible from Vercel

2. **Build Failures**:
   - Check that all dependencies are in `package.json`
   - Verify TypeScript compilation

3. **Domain Not Working**:
   - Check DNS propagation (can take up to 24 hours)
   - Verify domain is added in Vercel dashboard

### Support:
- Check Vercel logs in dashboard
- Check database logs
- Verify environment variables are set correctly
