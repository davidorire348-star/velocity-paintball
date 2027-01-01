# Velocity Paintball

A browser paintball game with a Node.js server for online 1v1 matchmaking, live chat, persistent profiles, owner commands, and credit transactions. The server uses Node built-ins only.

## Run on your server

Install Node.js 20 or newer and copy `.env.example` to `.env`. In the Roblox Creator Hub, create an OAuth application with the `openid` and `profile` scopes. Register the exact callback URL as `ROBLOX_REDIRECT_URI`, then set `ROBLOX_CLIENT_ID` and `ROBLOX_CLIENT_SECRET` on the server. Never expose the client secret in browser code. Replace `OWNER_ADMIN_KEY` with a private random secret of at least 32 characters. Generate the owner key with:

```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Start the app with `node --env-file=.env server.js`, then open the server URL in a browser. For a public deployment, put the Node server behind HTTPS; secure WebSockets (`wss:`) are selected automatically. The reverse proxy must set `X-Forwarded-Proto: https` so account cookies are marked `Secure`. Keep `.env` and the `data/` directory private and back up `data/game-state.json`.

## Deploy on Render

Use the [Render deployment blueprint](https://render.com/deploy?repo=https://github.com/davidorire348-star/velocity-paintball) after connecting your GitHub account. It creates a paid Starter web service and a 1 GB persistent disk so player profiles and credits survive restarts. Render charges for the service and disk.

Set `ROBLOX_CLIENT_ID`, `ROBLOX_CLIENT_SECRET`, and `ROBLOX_REDIRECT_URI` in the Render service environment. The callback must exactly match the one registered in the Roblox Creator Hub: `https://<your-service>.onrender.com/auth/roblox/callback`. The blueprint generates a private owner key; only the Render service owner should use it.

## Play from GitHub Pages

The GitHub Actions workflow publishes the static game to `https://davidorire348-star.github.io/velocity-paintball/`. If Pages is not enabled for the repository, open **Settings → Pages** and select **GitHub Actions** as the build source. The Pages build includes only the browser files and supports local bot/practice matches with progress saved in that browser. Roblox sign-in, chat, online matchmaking, and server-backed purchases require the Node.js server deployed on Render.

## Play and owner tools

- Select **Online Duel** and search to find another connected player. A match uses the selected arena, lasts up to three minutes, and is first to 10 tags.
- On the **5th day of each month (UTC)**, select **Admin Abuse** to queue for the monthly online event. Both duelists get the same temporary 2.5-second speed dash, with a 14-second cooldown; the server enforces the event schedule and power cooldowns.
- **Team Skirmish** and **Practice Range** are local modes. Online duels are what award server-persisted online credits and career rewards.
- The lobby chat is public; during a duel, chat is private to that match. Messages are rate-limited.
- Players start with 850 credits. Online purchases and upgrades are checked by the server; credits spent on a paid item or upgrade transfer to the server's owner wallet.
- Press **Ctrl+Alt+O** to open the owner login. The private console appears only after the server validates `OWNER_ADMIN_KEY`. Commands: `/help`, `/balance`, `/grant <online-name> <credits>`, `/announce <message>`, `/mute <online-name>`, and `/unmute <online-name>`.
- There are eight selectable arenas, nine blasters, and three upgrades capped at level 30.
- Players can join as guests or use **Sign In** with Roblox. Roblox OAuth uses authorization code flow with PKCE; the server exchanges codes and queries Roblox user info. Only the Roblox user ID, a sanitized display name, and a hashed, HTTP-only session token are stored; OAuth client secrets and tokens are not persisted.
- On touch screens, the left stick moves, the right stick aims, and FIRE/RELOAD are thumb-sized buttons. Optional aim assist gently steers toward visible targets without changing server-side hit checks.

Roblox sign-in remains unavailable until the Roblox OAuth client credentials and exact HTTPS callback URL are configured. The owner console is separate from player sign-in: only the server operator who configures `OWNER_ADMIN_KEY` can unlock owner commands. The owner key must only be entered over a trusted HTTPS/WSS connection. This demo includes no real-money payment processing.
