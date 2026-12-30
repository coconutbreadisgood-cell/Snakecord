# Snakecord

A Discord-style chat app for two people, running on Supabase's free tier.

Snakecord is a fork of [ericellb/React-Discord-Clone](https://github.com/ericellb/React-Discord-Clone),
which is licensed under the GNU General Public License v3.0. Snakecord inherits
that license, so this repository is its published source — see `LICENSE`.

## What changed from upstream

Upstream talks to a separate Node + socket.io server over REST. That server is
gone. Everything now runs on Supabase:

| Concern | Where it lives now |
| --- | --- |
| Client | `src/lib/supabase.ts` — Supabase client, row types, `name-id` key helpers |
| Auth | `src/components/Auth/Auth.tsx` — Supabase email/password auth, username mapped to a synthetic email |
| Message history | `src/actions/index.ts` — `loadUserData` builds the same state shape from Postgres |
| Live messages | `src/middleware/supabaseMiddleware.ts` — inserts on send, `postgres_changes` on receive |
| Voice signalling | same middleware, over Supabase Realtime broadcast |
| Server / channel admin | `src/lib/api.ts` — replaces the old REST endpoints |

`socketMiddleware.ts` and `src/components/Api/api.ts` were deleted.

## Database

Schema lives in Supabase, not in this repo. Tables: `users`, `guilds`,
`guild_members`, `channels`, `messages`, all with row-level security limiting
reads and writes to members of the guild.

## Environment

Copy `.env.example` to `.env`:

```
REACT_APP_SUPABASE_URL=https://<project-ref>.supabase.co
REACT_APP_SUPABASE_ANON_KEY=<anon or publishable key>
```

## Run locally

Use Node 16 (see `.nvmrc`); the webpack 4 toolchain does not run on modern Node
without `NODE_OPTIONS=--openssl-legacy-provider`.

```
npm install
npm start
```

## Deploy

The build is a static bundle, so any static host works. For Cloudflare Pages:

- build command: `npm run build`
- output directory: `build`
- environment variables: the two `REACT_APP_SUPABASE_*` values above
- `NODE_VERSION`: `16`

## Usernames and hyphens

The UI keys servers and channels as `name-id` and recovers the id with
`split('-')[1]`, so Snakecord replaces hyphens in server and channel names with
spaces to keep those keys unambiguous.
