# Velocity Paintball

A browser paintball game with a Node.js server for online 1v1 matchmaking, live chat, persistent profiles, owner commands, and credit transactions. The server uses Node built-ins only.

## Run on your server

Install Node.js 20 or newer and copy `.env.example` to `.env`. In Google Cloud, create an OAuth **Web application** client ID and add your game site's HTTPS origin to its authorized JavaScript origins. Set that public client ID as `GOOGLE_CLIENT_ID`. Replace `OWNER_ADMIN_KEY` with a private random secret of at least 32 characters. Generate the owner key with:

```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Start the app with `node --env-file=.env server.js`, then open the server URL in a browser. For a public deployment, put the Node server behind HTTPS; secure WebSockets (`wss:`) are selected automatically. The reverse proxy must set `X-Forwarded-Proto: https` so account cookies are marked `Secure`. Keep `.env` and the `data/` directory private and back up `data/game-state.json`.

## Deploy on Render

Use the [Render deployment blueprint](https://render.com/deploy?repo=https://github.com/davidorire348-star/velocity-paintball) after connecting your GitHub account. It creates a paid Starter web service and a 1 GB persistent disk so player profiles and credits survive restarts. Render charges for the service and disk.

Set `GOOGLE_CLIENT_ID` to a Google OAuth Web application client ID, then add the final `https://<your-service>.onrender.com` URL as an authorized JavaScript origin in Google Cloud. The blueprint generates a private owner key; only the Render service owner should use it.

## Play and owner tools

- Select **Online Duel** and search to find another connected player. A match uses the selected arena, lasts up to three minutes, and is first to 10 tags.
- **Team Skirmish** and **Practice Range** are local modes. Online duels are what award server-persisted online credits and career rewards.
- The lobby chat is public; during a duel, chat is private to that match. Messages are rate-limited.
- Players start with 850 credits. Online purchases and upgrades are checked by the server; credits spent on a paid item or upgrade transfer to the server's owner wallet.
- Press **Ctrl+Alt+O** to open the owner login. The private console appears only after the server validates `OWNER_ADMIN_KEY`. Commands: `/help`, `/balance`, `/grant <online-name> <credits>`, `/announce <message>`, `/mute <online-name>`, and `/unmute <online-name>`.
- There are eight selectable arenas, nine blasters, and three upgrades capped at level 30.
- Players can join as guests or use **Sign In** with Google. Google identity tokens are verified by the game server; only a hashed, HTTP-only, same-site session token is stored. Player profiles are keyed by Google's account ID; the game does not store email addresses.
- On touch screens, the left stick moves, the right stick aims, and FIRE/RELOAD are thumb-sized buttons. Optional aim assist gently steers toward visible targets without changing server-side hit checks.

Google sign-in remains unavailable until `GOOGLE_CLIENT_ID` is configured and the site's origin is authorized in Google Cloud. The owner console is separate from player sign-in: only the server operator who configures `OWNER_ADMIN_KEY` can unlock owner commands. The owner key must only be entered over a trusted HTTPS/WSS connection. This demo includes no real-money payment processing.
