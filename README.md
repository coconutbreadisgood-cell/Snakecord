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
| Client | `src/lib/supabase.ts` |
| Auth | Supabase Auth; a username maps to a made-up email address |
| Messages and live updates | `src/middleware/supabaseMiddleware.ts` |
| Voice | `src/lib/voice.ts`: peer-to-peer audio, signalled over Supabase Realtime |
| Song search | Edge function `supabase/functions/youtube-search`; needs the secret `YOUTUBE_API_KEY` |
| Private messages | `src/lib/dm.ts`: peer-to-peer WebRTC, history kept on each device |
| Listen-along | `src/lib/music.ts`, `src/components/Music`: synced YouTube embeds |
| Server and channel management | `src/lib/api.ts` |

`socketMiddleware.ts` and `src/components/Api/api.ts` were deleted.

## Database

Schema lives in Supabase, not in this repo. Tables: `users`, `guilds`,
`guild_members`, `channels`, `messages`, all with row-level security limiting
reads and writes to members of the guild. A database trigger creates profiles and
sets up new servers, and `join_guild(code)` is the only way to join one.

In Supabase, **Confirm email** must be turned off.

## Environment

`.env.production` holds the public Supabase URL and publishable key used by builds.
For local development, copy `.env.example` to `.env`.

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
- Node 16 (set by `.nvmrc`)

## Names and hyphens

The UI keys servers and channels as `name-id`, so names have hyphens replaced
with spaces and ids are written without hyphens inside keys.
