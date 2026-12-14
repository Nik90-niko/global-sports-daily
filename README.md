# Global Sports Daily

A responsive, static-first international sports information site for GitHub Pages. Public pages never contain API credentials. Real match and table data is refreshed by GitHub Actions and published as a small JSON cache; when no provider data exists, the interface shows an explicit empty state rather than invented scores.

## What is included

- Responsive homepage and navigation, football match centre, fixtures, results, leagues, news, secondary-sport pages, team/player/article routes, advertising and legal pages.
- Local-time match display, team/competition/date fixture filters, headline search, dark mode and mobile menu.
- Scheduled football-data.org and RSS refresh workflow.
- Supabase schema with row-level security for content, ads, roles, settings and user favourites.
- Static admin routes with Supabase Auth and role checks. No service-role key is used in the browser.

## Local preview

Serve this directory over HTTP (ES modules do not work reliably from `file://`):

```sh
python3 -m http.server 8000
```

Open `http://localhost:8000`. With no generated data the site intentionally displays empty states. `data/sports.json` starts with an empty cache.

## Sports API and scheduled refresh

1. Register for a football-data.org account and obtain an API token. Check its current competition coverage, rate limits and terms; coverage varies by plan.
2. In repository **Settings → Secrets and variables → Actions**, add the token as `FOOTBALL_DATA_API_KEY`.
3. Run **Actions → Refresh sports data → Run workflow** once to verify access. The workflow then refreshes every 30 minutes. GitHub may delay scheduled jobs; this is not a guaranteed live-score SLA.
4. The updater requests football matches, selected competition tables and BBC Sport / Guardian football RSS headlines. It retains cached headlines if feeds temporarily fail. Unsupported sports remain empty rather than being fabricated.
5. To change RSS sources, edit `rssFeeds` in `scripts/update-sports-data.mjs`, obey publishers' feed terms, and only retain headline, source, timestamp and link metadata.

The football-data.org token is only available to the Actions runner. The resulting public JSON contains provider data intended for public display; confirm this use is allowed by your plan and attribution terms before publishing.

## Supabase and administration

1. Create a Supabase project and run `supabase/migrations/001_initial_schema.sql` in its SQL editor.
2. Set `SUPABASE_URL` and `SUPABASE_ANON_KEY` in `js/supabase-config.js` (the anon key is a public client key; RLS is mandatory).
3. Create an administrator via Supabase Auth, then insert that user's UUID and role into `public.admin_users` using the SQL editor. Never permit public role assignment.
4. RLS limits protected writes to authenticated admin/editor users. Never expose a service-role key. Public browser access may use only the URL and anon/publishable key after RLS has been validated.
5. To receive contact and advertising enquiries, set `CONTACT_EMAIL` in `js/app.js` to a verified site mailbox. Until then, the enquiry form creates a draft and asks the sender to add a recipient.

## GitHub Pages deployment

1. In **Settings → Pages**, set the build and deployment source to **GitHub Actions**.
2. Confirm Actions is enabled and permitted to write repository contents. The `Deploy GitHub Pages` workflow publishes code changes; the scheduled refresh workflow also deploys its updated cache.
3. If using a custom domain, set it in Pages and add the matching `CNAME` file. Update canonical URL and sitemap URLs after choosing a production domain.
4. GitHub Pages publishes over HTTPS. No backend/server-side code runs on Pages. GitHub Pages for a private repository may require a qualifying GitHub plan.

## Advertising and analytics

Ad placements are labelled containers and are not deceptive or click-incentivized. To use AdSense, obtain site approval, add the publisher-provided script and slot IDs to the approved layout, and publish the required consent/privacy disclosures for your audience. Direct sales can be managed as authenticated Supabase records. No analytics, ad network or newsletter provider is enabled by default.

## Administrator account and future expansion

Administrator credentials belong in Supabase Auth, not localStorage or source control. Add a user through the Supabase dashboard, then grant the `admin` role through the protected SQL editor. The schema includes editor roles and content tables. Add sports providers behind server-side scheduled functions and publish only verified fields those providers support.

Favourite teams are kept in the visitor's browser. Match reminders use browser notifications and require permission plus the page to remain open until the reminder fires; they are not background push notifications.

## Data sources and attribution

Football match and standings data: [football-data.org](https://www.football-data.org/). Headlines are link-only from publishers' RSS feeds. This site does not copy full news articles. Provider outages, plan limits and publisher feed changes may leave the last successful update visible or the relevant section empty.
