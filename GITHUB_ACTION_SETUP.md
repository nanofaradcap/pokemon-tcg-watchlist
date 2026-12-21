# Weekly refresh

The `daily-refresh.yml` workflow runs Mondays at 06:00 UTC and supports **Run workflow** in GitHub Actions. Store `DATABASE_URL` as a repository secret. Scheduled and manual GitHub runs do not need any Vercel token.

## Optional dispatch API

Leave `GITHUB_TOKEN` unset in Vercel if external dispatch is unnecessary. Otherwise, use a short-lived fine-grained token restricted to this repository with [Actions write permission](https://docs.github.com/en/rest/actions/workflows#create-a-workflow-dispatch-event). Revoke any superseded broad token. Set a separate `WATCHLIST_ADMIN_KEY` as described in [deployment](DEPLOYMENT.md).

Send an HTTPS POST to `/api/trigger-github-action` from a trusted client with the admin key in the `x-api-secret` header and a JSON body. GET does not trigger a workflow. Use `{}` for defaults or specify the following fields.

| Field | Allowed values | Default |
| --- | --- | --- |
| batch_size | 1–50 | 10 |
| delay_minutes | 1–60 | 2 |
| max_cards | 1–10000 or an empty string for all cards | Empty string |
| dry_run | true to skip database writes, false to update prices | false |

Monitor the **Weekly Card Refresh** run in GitHub Actions. Treat the repository and workflow logs as public. Keep credentials and database exports out of both.
