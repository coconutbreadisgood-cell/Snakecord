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
| Direct calls | `src/lib/call.ts`: peer-to-peer, no media server |
| Screen sharing | voice channels and direct calls, with sound where the browser offers it (`src/lib/mic.ts`); `src/lib/voice.ts`, `src/lib/call.ts` |
| Friends | `src/lib/friends.ts`: lets people without a shared server message and call |
| Themes and animations | `src/lib/theme.ts`, `src/components/App/theme.css` |
| Profiles | `src/lib/profiles.ts`; uploads go to the `avatars` storage bucket |
| Build mode (128 blocks) | `src/lib/blocks.ts`, `src/components/Builder`; layouts stay in each browser |
| GIFs | `src/lib/gif.ts`; needs `REACT_APP_GIPHY_KEY` |
| Voice changer blocking | `src/lib/mic.ts` |

`socketMiddleware.ts` and `src/components/Api/api.ts` were deleted.

## Database

Schema lives in Supabase, not in this repo. Tables: `users`, `guilds`,
`guild_members`, `channels`, `messages`, `friends`, `dm_signals`, all with row-level security limiting
reads and writes to members of the guild. A database trigger creates profiles and
sets up new servers, and `join_guild(code)` is the only way to join one.

In Supabase, **Confirm email** must be turned off.

## Environment

`.env.production` holds the public Supabase URL and publishable key used by builds.
For local development, copy `.env.example` to `.env`.

GIF search needs a free key from developers.giphy.com, set as
`REACT_APP_GIPHY_KEY` in the host's build settings (Cloudflare Pages: Settings,
Environment variables), followed by a new deploy.

## Limits

- Calls use public STUN servers and no relay, so a few strict networks cannot connect.
- The voice changer block checks microphone names in the speaker's browser. It stops
  ordinary use of Voicemod, not someone who edits the code or renames the device.
- A free GIPHY key allows about 100 searches an hour.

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
