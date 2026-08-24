# Sect Tracker Bot

A Discord port of the Bastion Sect member tracker: registration, BR (battle
rating) leaderboards, growth-over-time charts, path/realm distribution
charts, and raffles/companion roulette — all as slash commands, with charts
rendered as images posted in-channel.

## What it stores

Only Discord user IDs and the game stats you type in (IGN, BR, path, realm,
stage, companion, F2P flag). No real names, emails, or IP addresses are
collected or logged anywhere in this codebase.

## Commands

| Command | Who | What it does |
|---|---|---|
| `/sect register` | anyone | Save/update your profile (ign, br, path, realm, stage, companion, f2p) |
| `/sect optout` | anyone | Opt in/out of raffles |
| `/sect profile [member]` | anyone | View a profile (defaults to yourself) |
| `/sect leaderboard` | anyone | BR leaderboard bar chart (approved members) |
| `/sect growth [member]` | anyone | Line chart of BR over time |
| `/sect stats` | anyone | Path + realm distribution pie/bar charts, sect totals |
| `/sect approve <member>` | admin | Approve a member so they show up in charts/raffles |
| `/sect remove <member>` | admin | Delete a member's profile |
| `/sect raffle [f2p_only]` | admin | Pick a random eligible winner |
| `/sect companion_roulette` | admin | Randomly assign the next companion among members without one |
| `/sect export` | admin | Download the roster as CSV (ephemeral, only you see it) |

Admin commands require either the **Administrator** server permission, or a
role matching `ADMIN_ROLE_NAME` in your `.env` (default `Sect Admin`).

## Setup

### 1. Create the Discord application (do this anonymously)

To keep your real identity out of this entirely:

- Sign up for Discord with an email alias (e.g. a Gmail `+` alias or a
  free service like SimpleLogin) if your main account is ever linked to
  your real name elsewhere.
- Go to https://discord.com/developers/applications → **New Application**.
  Give it a generic bot name/avatar unrelated to you personally.
- Under **Bot**, reset and copy the token → put it in `.env` as
  `DISCORD_TOKEN`. Never commit `.env` (it's already git-ignored).
- Under **OAuth2 → URL Generator**, check `bot` and `applications.commands`,
  give it `Send Messages`, `Use Slash Commands`, `Attach Files`, `Embed
  Links`, and invite it to your server with the generated URL.
- Copy the **Application ID** into `.env` as `CLIENT_ID`.

The bot's token is the only credential involved — Discord never shows your
personal account to server members through the bot.

### 2. Install and configure

```bash
npm install
cp .env.example .env
# fill in DISCORD_TOKEN, CLIENT_ID, and (optionally) GUILD_ID for instant
# command registration while testing
```

### 3. Register slash commands

```bash
npm run deploy-commands
```

### 4. Run it

```bash
npm start
```

## Deploying to Railway (free tier)

1. Push this folder to a **private** GitHub repo (public repos can leak
   incidental metadata about you via commit history — keep it private).
2. In Railway: **New Project → Deploy from GitHub repo**, pick the repo.
   Railway detects the `Dockerfile` automatically.
3. Add a **Volume** mounted at `/data`, and set the env var `DB_PATH=/data/sect.db`
   so your roster survives redeploys (container filesystems are otherwise
   wiped on every deploy).
4. Add the rest of the env vars from `.env.example` in Railway's
   **Variables** tab.
5. Railway's free trial doesn't require a card to start — no billing
   identity tied to the project while you're on the trial tier.
6. Deploy. Check logs for `Logged in as ...` to confirm it's live.

## Keeping your identity out of it, end to end

- **Bot owner anonymity**: use an aliased email for the Discord dev account
  and Railway account; generic bot name/avatar; private GitHub repo; no
  personal info in commit messages or the repo itself.
- **Member data**: the schema only ever keys on `discord_id` (a Discord
  snowflake) — never usernames-as-real-names, emails, or IPs. Discord
  itself is the only party that maps snowflakes to accounts, same as any
  bot.
- **No third-party data flows**: charts are rendered locally with
  `chartjs-node-canvas` — nothing is sent to an external charting API.
  The only network calls this bot makes are to Discord's own API.
- **Ephemeral replies**: profile views, registration confirmations, and
  CSV exports use ephemeral messages so they're only visible to the
  person who ran the command, not the whole channel.

## Customizing

- Chart colors/labels: `src/lib/charts.js`
- Paths/realms/stages/choices: `src/lib/constants.js`
- Admin role name: `ADMIN_ROLE_NAME` in `.env`
- Add fields (secondary path, stats block, etc.): extend the `members`
  table in `src/db.js` and the `register` options in `src/commands/sect.js`
