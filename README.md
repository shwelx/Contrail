# Contrail

Live planes and rocket launches on a 3D globe. Watch real aircraft move across the map. Click a plane to see the airline, aircraft type, where it's registered and what it's doing right now, e.g. "Cruising east at 37,000 ft, 909 km/h". Switch to rockets to see every upcoming launch and where it lifts off. Done mainly just for me to see them.

Live at **[contrail-web.vercel.app](https://contrail-web.vercel.app)**.

## What it does

There are two pages: a home page that explains the project with live numbers (planes in the air right now, launches this week, a countdown to the next one), and the map at `/app.html`.

Planes:

- Search for a city or just zoom in, and the planes around it show up within seconds.
- NYC is recorded all the time. There you get each plane's recent path, and the map updates as soon as new data comes in.
- Sign in with your email (magic link, no password) to keep a watchlist of airlines, specific planes or whole countries. Watched planes are drawn in white with a ring around them. Watching a country loads every plane flying over it, wherever the map is pointed.
- "Near me" lists the closest planes, nearest first.
- The map position is kept in the URL (`#zoom/lat/lon`), so a view can be bookmarked or shared.

Rockets:

- Upcoming launches worldwide with a live countdown, and the ones that just flew with how they went.
- Each launch pad is marked on the globe, and the next launch ripples. Click a launch or a pad to fly to it.
- `app.html?mode=rockets` opens the map straight in rockets mode.

At world view the globe turns slowly on its own and stops as soon as you touch it.

## Work in progress

I'm still working on this. Maybe I will add:

- Satellites: live positions of the ISS, Starlink and other satellites from public orbit data, including ground tracks and when they pass overhead.
- A cleaner mobile layout.
- Further simplifications for the code.
- Fix front-end bugs.

## How it works

Planes broadcast their position over radio (ADS-B). Volunteers run receivers that pick these signals up and share them through open networks. Contrail reads from two of them, [adsb.fi](https://adsb.fi) and [adsb.lol](https://adsb.lol), and optionally [OpenSky](https://opensky-network.org). Coverage is best where there are lots of receivers, so some planes over remote areas won't appear.

The frontend talking to a Supabase backend:

1. pg_cron calls the `ingest-flights` Edge Function every minute. It asks all sources for planes over New York at once, merges the results (newest position wins, missing fields filled in from the other sources) and writes them to Postgres.
2. `live_aircraft` holds one row per plane currently in the area. `aircraft_positions` keeps history, one point per plane every 3 minutes, and an hourly job deletes anything older than 24 hours.
3. After each run the function sends one Realtime broadcast, and open pages reload the live table in a single request.
4. Outside New York the map calls the `planes-near` Edge Function, which fetches planes around a point live without storing anything. Requests are rounded to a 1° grid so nearby visitors share upstream calls.
5. Row-level security keeps flight data read-only and each watchlist private to its owner.

Only one area is recorded because the whole world is 10,000+ planes a minute, which would blow past the free Supabase database and the data sources' rate limits.

Rocket launches come straight from [Launch Library 2](https://thespacedevs.com/llapi) in the browser, with no backend. Its free tier is rate-limited, so results are cached in the browser for 15 minutes and shared between the home page and the map.

## Stack

- [Supabase](https://supabase.com): Postgres + PostGIS, Edge Functions (Deno), Realtime, Auth, pg_cron, pg_net, Vault
- Plain HTML, CSS and JavaScript modules: no framework, no build step
- [MapLibre GL](https://maplibre.org) for the globe, with tiles from [OpenFreeMap](https://openfreemap.org)
- [Photon](https://photon.komoot.io) for city search
- [Natural Earth](https://www.naturalearthdata.com) country outlines (world-atlas, via jsDelivr)
- Flight data from adsb.fi, adsb.lol and OpenSky; launches from Launch Library 2 by The Space Devs
- Hosted on [Vercel](https://vercel.com)
- pgTAP and Deno tests

## Running it locally

The frontend is static files:

```bash
python3 -m http.server 5173 -d web
```

Then open http://localhost:5173 for the home page, or http://localhost:5173/app.html for the map. It uses the Supabase project set at the top of `web/js/core/supabase.js`.

## Setting up your own backend

You need a Supabase project and the Supabase CLI (`brew install supabase/tap/supabase`).

```bash
supabase login
supabase link --project-ref YOUR-PROJECT-REF
supabase db push --remote
```

Create a secret so only your cron job can call the ingest function, and keep a copy in `.env` (gitignored):

```bash
echo "CRON_SECRET=$(openssl rand -hex 24)" > .env
source .env
supabase secrets set CRON_SECRET=$CRON_SECRET
supabase functions deploy ingest-flights planes-near
```

Test it once:

```bash
curl -X POST https://YOUR-PROJECT-REF.supabase.co/functions/v1/ingest-flights \
  -H "x-cron-secret: $CRON_SECRET"
```

Then fill in your project URL and the cron secret in `supabase/setup/schedule.sql` and run it in the SQL editor.

For the frontend:

1. Put your project URL and publishable (anon) key at the top of `web/js/core/supabase.js`, and add the project URL to `connect-src` in the Content Security Policy in both `web/index.html` and `web/app.html`.
2. In the Supabase dashboard, add `http://localhost:5173/app.html` (and your live address, if you host it) under Authentication > URL Configuration > Redirect URLs so sign-in links come back to the map.

Optional: OpenSky can add planes the other networks miss. Create an API client on your opensky-network.org account page, then:

```bash
supabase secrets set OPENSKY_CLIENT_ID=... OPENSKY_CLIENT_SECRET=...
```

The ingest response lists how many planes each source returned, or why it failed.

## Hosting

The site is plain files, so any static host works. On Vercel: import the repo, set the Root Directory to `web`, choose "Other" as the framework and leave the build settings empty. Every push to `main` then deploys automatically. Add the live address to the Supabase redirect URLs as above.

## Tests

```bash
deno test supabase/functions/

supabase start       # this one needs Docker
supabase test db
```

## Cr.

Flight data from [adsb.fi](https://adsb.fi) and [adsb.lol](https://adsb.lol) (ODbL). Launch data from [Launch Library 2](https://thespacedevs.com/llapi) by The Space Devs. Map from [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, [OpenMapTiles](https://openmaptiles.org), tiles by [OpenFreeMap](https://openfreemap.org).
