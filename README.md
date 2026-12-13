# AETHERIA on Render — game + multiplayer in one place

This package runs the **whole game** and the **multiplayer server** at one Render address
(e.g. `https://aetheria-xxxx.onrender.com`). Multiplayer works automatically — no settings.

## 1. Deploy on Render (free)

Render deploys from GitHub (it can't take a zip upload directly):

1. Unzip this file.
2. Go to https://github.com/new → name it `aetheria` → **Create repository**.
3. On the new repo page click **uploading an existing file**, then drag in **everything** from the unzipped
   folder — including the `public` folder — and click **Commit changes**.
   (Tip: drag the files *and* the `public` folder together; GitHub keeps the folder structure.)
4. Go to https://dashboard.render.com → **New +** → **Web Service** → connect GitHub → pick `aetheria`.
   - Runtime **Node** · Build command `npm install` · Start command `npm start` · Instance type **Free**
   - (Or **New +** → **Blueprint** → pick the repo; `render.yaml` fills these in.)
5. Click **Create Web Service**. When it shows **Live**, open the address at the top — that's your game.

## 2. Move everyone's progress over — automatically

Use **aetheria-netlify-moving-page.zip** (separate download):
1. Open its `config.js` and put your Render address in `window.AETH_NEW_HOME`.
2. Deploy it to your **existing** Netlify site (Netlify → your site → Deploys → drag & drop).
3. On every device you and your friend played on, open the **old Netlify link once**, in the browser you played in.
   It forwards to Render with that browser's progress and loads it automatically:
   a fresh device gets the progress copied over; a device that already has Render progress gets it merged
   (credits/stats add up, best upgrade levels kept, properties & milestones combined). Re-visits never count twice.

Manual fallback: **SAVE CODES** on either site — REPLACE for the first device, MERGE for each other device.

## 3. Accounts, cloud saves, leaderboards and public rooms

The server also runs:

- `/api/register`, `/api/login`: player accounts (passwords are salted and hashed with scrypt)
- `/api/save`: cloud saves (the game uploads every 3 minutes while you're signed in)
- `/api/leaderboard?board=earned|level|kills|arena|stunt|season`: global top 25
- `/api/rooms`: public multiplayer rooms (used by **Quick Play**)

**Where accounts are stored:**

- If the `DATABASE_URL` environment variable is set to a Postgres database, accounts and saves go there and survive restarts and redeploys.
- If it isn't set, they go in `data/store.json`. Render's free plan has a temporary disk, so that file is wiped every time the service restarts, sleeps or redeploys.

To keep accounts for good:

1. Create a Postgres database (Render → New → Postgres).
2. Copy its **Internal Database URL**.
3. Add it to this web service as the environment variable `DATABASE_URL`.
4. Redeploy.

The table (`aeth_kv`) is created automatically.

## Good to know

- Free plan: Render sleeps after ~15 minutes with no visitors; the next visit takes ~1 minute to wake up.
- Your Render progress autosaves in the browser just like on Netlify. Keep a save code as a backup.
- Redeploying (new commits) keeps your progress, because the address stays the same.
- `/health` returns JSON status, `/status` shows a small server page, `/ws` is the multiplayer socket.
- Optional: environment variable `ALLOWED_ORIGINS=https://your-game.onrender.com` restricts who can use the socket.

## Source code

The game's source lives in `src/` (26 modules plus `shell.html`). See `src/DEVELOPING.md` for what each
module does and for how to build, test and deploy. `python3 src/build.py --test` rebuilds
`public/index.html` and runs the automatic smoke tests.

## Cloudflare (free, always on)

The same repo also deploys to Cloudflare Workers on the free plan, with no sleeping:

- `wrangler.jsonc`: the Worker config
- `cloudflare/worker.js`: multiplayer relay, accounts, cloud saves, leaderboards and the public room list, in one Durable Object
- `cf-public/`: the game files Cloudflare serves (`src/build.py` keeps them up to date)

To set it up:

1. Create a free Cloudflare account.
2. Go to Workers & Pages → Create → Import a repository and pick this repo.
3. Keep the deploy command as `npx wrangler deploy`.

After that, every push redeploys automatically. On the free plan, Cloudflare's daily request limits reset at 00:00 UTC.
