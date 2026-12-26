# BLACK TIDE: playing with friends

This folder is a tiny server. It does two jobs: it hands out the game page, and it passes messages between the players. Your friends need Chrome and a link. No accounts, no installs, nothing stored about them.

**You do not need a droplet.** The free Render plan runs this whole thing: the page, the multiplayer, `https://`, and your own domain name. A $4 droplet would add three things: it never falls asleep (Render's free plan sleeps after 15 quiet minutes and needs about a minute to wake), it has 100 times the monthly traffic, and it can keep files, which matters once you want accounts or saved worlds on the server. Start on Render. If you outgrow it, you copy the same five files to a droplet or press Upgrade on Render ($7 a month at the time of writing, never sleeps).

**Playing alone needs no server.** `black-tide.html` opened from disk is single player. Everybody can press **Go online** at any moment (Crew and friends, Online), type your address, for example `black-tide-noah.onrender.com`, and sail into the shared world with the ship, gold and quests he has. **Go offline** takes him out again the same way. Opened from your link, the game goes online by itself.

**Up to 8 people per room.** Everyone who opens the plain link lands in the same room. For a second group, add a code: `https://your-link/?room=ANNE`.

## Which way to host

Checked on 22 December 2026.

| | Price | Sleeps? | WebSockets | Good for |
|---|---|---|---|---|
| **Render, free** (recommended) | $0. 5 GB traffic a month | After 15 minutes with nobody playing. The next visit takes about a minute | Yes | A link that always works, no server to look after |
| **DigitalOcean droplet** | $4 a month, 500 GB traffic | Never | Yes | Playing often, or if you already have a droplet |
| **Your own PC + Cloudflare quick tunnel** | $0, no account | Works while your PC and two windows are open | Yes | One evening, tonight |

Sources: [Render free plan](https://render.com/docs/free), [Render pricing](https://render.com/pricing), [Render WebSockets](https://render.com/docs/websocket), [Render custom domains](https://render.com/docs/custom-domains), [DNS records for Render](https://render.com/docs/configure-other-dns), [DigitalOcean prices](https://www.digitalocean.com/pricing/droplets), [Cloudflare quick tunnels](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/), [Cloudflare tunnel and WebSockets](https://developers.cloudflare.com/cloudflare-one/faq/cloudflare-tunnels-faq/).

**Is 5 GB enough?** A full room of 8 uses about 270 MB an hour in game messages (measured), plus roughly 1.2 MB each time someone loads the page. Allow for some overhead and you get about 14 hours of full 8-player play a month, more with fewer people. If you have not added a card, Render pauses the service when it runs out; it does not bill you.

---

## Before anything: put the game in this folder

Copy your finished `black-tide.html` into this folder and rename it **`game.html`**. The folder should hold:

`server.js`  `package.json`  `package-lock.json`  `Dockerfile`  `game.html`

Leave out `node_modules` if it is there.

---

## Route 1: Render (recommended)

You need a free GitHub account and a free Render account.

**Put the files on GitHub**
1. Go to github.com and sign in. Click **+** (top right), **New repository**.
2. Name it `black-tide`. Choose **Private**. Click **Create repository**.
3. On the next page click **uploading an existing file**.
4. Drag in the five files listed above. Click **Commit changes**.

**Start it on Render**
1. Go to dashboard.render.com and sign up with your GitHub account.
2. Click **New**, then **Web Service**.
3. Under **Git Provider**, connect GitHub if asked, and pick `black-tide`.
4. Fill in:
   - **Name**: whatever you want in the link, for example `black-tide-noah`
   - **Region**: the one closest to you and your friends
   - **Language**: Node
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
   - **Compute plan / Instance type**: **Free**
5. Click **Deploy web service** and wait until the log says `Black Tide is up`.
6. Your link is at the top of the page, like `https://black-tide-noah.onrender.com`. Send it to your friends.

Do not set a PORT. Render does that itself.

**Tip:** open the link yourself a minute before everybody else, so it is awake.

**Your own domain, like `game.yourname.com`** (works on the free plan, the `https://` certificate is included and made for you; the Hobby workspace has 2 domains)
1. Buy the name anywhere (Cloudflare, Namecheap, Porkbun: about $10 a year for a .com).
2. In Render open your service, **Settings**, scroll to **Custom Domains**, click **+ Add Custom Domain**, type the name, **Save**.
3. At the place where you bought the name, open its DNS settings and add one record:
   - for `game.yourname.com` or `www.yourname.com`: type **CNAME**, name `game` (or `www`), value `black-tide-noah.onrender.com`
   - for the bare `yourname.com`: type **ANAME** or **ALIAS** with the same value; if your provider has neither, type **A** with value `216.24.57.1`
   - delete any **AAAA** record for that name
4. Back in Render click **Verify**. If it fails, wait ten minutes and click again. The certificate follows by itself.

Progress is saved per address, so choose the final name before your friends start playing.

**Updating the game:** on GitHub open the repository, click **Add file**, **Upload files**, drop in the new `game.html`, click **Commit changes**. Render rebuilds by itself in a minute or two. People who are playing are cut off for a moment, reconnect, and see a note asking them to reload.

---

## Route 2: tonight, from your own PC, no account

1. Install Node.js from nodejs.org (the button marked **LTS**). Click Next until it is done.
2. Open this folder in File Explorer. Click the address bar, type `cmd`, press Enter. A black window opens.
3. Type `npm install` and press Enter. Once is enough, ever.
4. Type `npm start` and press Enter. It says `Black Tide is up: http://localhost:8080`. Open that address: you should be playing. Leave the window open.
5. Install the tunnel. Open a second black window and type:
   `winget install --id Cloudflare.cloudflared`
   Close that window and open a new one so it finds the new program. (On a Mac: `brew install cloudflared`.)
6. Type: `cloudflared tunnel --url http://localhost:8080`
7. It prints a link ending in `.trycloudflare.com`. Send that to your friends. **Open that link yourself too**, not localhost, so you all have the same kind of connection.

To stop, press Ctrl+C in both windows. Anyone with the link can reach the game while it runs, and only the game.

**Know this:** the link is new every time. Saved progress belongs to the link, so gold and ships start over with a new one. Cloudflare gives no promise that quick tunnels stay up. For anything lasting use Route 1 or 3.

**Updating the game:** replace `game.html`. No restart. Everyone reloads.

---

## Route 3: DigitalOcean droplet

1. In DigitalOcean click **Create**, **Droplets**. Pick the region closest to you, **Ubuntu 24.04**, **Basic**, the **$4** size (the $6 one if it will do other jobs too). Set a password or SSH key. Click **Create Droplet**.
2. Copy its IP address, for example `203.0.113.10`.
3. On your PC, open a black window in this folder and copy the files over (type your own IP):

   `scp server.js package.json package-lock.json game.html root@203.0.113.10:/root/`

4. In DigitalOcean open the droplet and click **Console**. Paste this whole block:

```
apt update && apt install -y nodejs npm
useradd --system --create-home --home-dir /opt/blacktide blacktide
mv /root/server.js /root/package.json /root/package-lock.json /root/game.html /opt/blacktide/
cd /opt/blacktide && npm install --omit=dev && chown -R blacktide: /opt/blacktide
cat > /etc/systemd/system/blacktide.service <<'END'
[Unit]
Description=Black Tide
After=network.target
[Service]
User=blacktide
WorkingDirectory=/opt/blacktide
Environment=PORT=80
AmbientCapabilities=CAP_NET_BIND_SERVICE
ExecStart=/usr/bin/node server.js
Restart=always
[Install]
WantedBy=multi-user.target
END
systemctl enable --now blacktide
systemctl status blacktide --no-pager
```

5. Open `http://203.0.113.10` (your IP). That is the link. It starts again by itself after a crash or reboot.

Chrome will write "Not secure" next to a bare IP. The game works anyway. If you own a domain and want `https://`, point it at the IP, change `PORT=80` to `PORT=8080` in the file above, then `systemctl daemon-reload && systemctl restart blacktide`, `apt install -y caddy`, and `caddy reverse-proxy --from game.yourdomain.com --to localhost:8080` (put that into a service or `/etc/caddy/Caddyfile` to keep it).

**Updating the game:** `scp game.html root@203.0.113.10:/opt/blacktide/game.html`. No restart.

---

## It does not connect. What now?

Work down the list.

1. **Add `/health` to the link.** You should see `{"ok":true,...}` with the number of players. If not, the server is down or still waking up: wait a minute, then read its log (Render: **Logs**. Droplet: `journalctl -u blacktide -n 50`).
2. **"The game file is missing".** `game.html` is not next to `server.js`, or it has another name.
3. **You can play but see nobody.** Are you all on the same link and the same `?room=`? Does Crew and friends, Online, say "Online" for both? Is one of you on his home island? You only see people on the same map.
4. **"A newer version is up".** Reload.
5. **"That crew is full".** Eight are in. Use `?room=TWO`.
6. **Somebody cannot connect at all.** School and office networks sometimes block WebSockets. Try a phone hotspot.
7. **Other ships jump about.** Look at the ping in the debug panel (Multiplayer test, Connection). Over about 250 ms you will see it. Host in a region closer to the players.
8. **`Port 8080 is already in use`.** It is already running in another window.
9. **Render log says the build failed.** Check that `package.json` is at the top of the repository, not inside a folder.

## Good to know

- Your ship, gold and gear are saved in your own browser, per link. The server saves nothing. What the room shares (opened chests, taken islands) lasts while people play and ten minutes after; a sleep, update or restart clears it. Your islands are also in your own save: they come along when you join, and if somebody else already holds one there, yours waits in single player.
- Friends are recognised by a number made from a secret in their browser. Clearing the browser's data makes somebody a new person.
- Chat goes through the server but is not stored. It cuts off people who flood it. `/mute name` silences one person for you.
- One player's game steers the merchant and navy ships. If he leaves or switches to another tab, the server hands that to someone else within a moment.
- This is made for friends. A player who tampers with his own copy can cheat. The server stops nonsense, floods and people moving other players, not a clever cheater.
- Settings, if you ever need them: `PORT`, `GAME_FILE`, `MAX_PLAYERS` (8, at most 16), `MAX_ROOMS` (30), `CAP_MIN_MS` (15000: how long somebody must have stood on an island before the server lets him take it from its owner).
