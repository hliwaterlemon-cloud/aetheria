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

## Good to know

- Free plan: Render sleeps after ~15 minutes with no visitors; the next visit takes ~1 minute to wake up.
- Your Render progress autosaves in the browser just like on Netlify. Keep a save code as a backup.
- Redeploying (new commits) keeps your progress, because the address stays the same.
- `/health` returns JSON status, `/status` shows a small server page, `/ws` is the multiplayer socket.
- Optional: environment variable `ALLOWED_ORIGINS=https://your-game.onrender.com` restricts who can use the socket.
