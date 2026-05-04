# The Newport Open — Website & Live Leaderboard
## Complete Project Backup

**Live site:** https://thenewportopen.com  
**Live Leaderboard:** https://thenewportopen.com/scoring/  
**GitHub backup:** https://github.com/jacksongmarkey/newport-open-website-2.0  
**Domain registrar:** Squarespace (~$12/yr renewal)  
**Hosting:** Genspark VM (jackson.g.markey@gmail.com)  

---

## Project Structure

```
newport-open-project/
├── index.html                  ← Main website (single HTML file, all CSS/JS inline)
├── photos/                     ← All photos (copy from server or GitHub)
├── scoring-app/
│   ├── server.js               ← Node.js backend (Express + SSE)
│   ├── package.json            ← Dependencies (express, ws)
│   └── public/
│       └── index.html          ← Live leaderboard frontend
└── docs/
    ├── caddy-custom.caddy      ← Web server config
    └── README.md               ← This file
```

---

## How to Recreate from Scratch

### 1. Get a server
Any Linux VPS will work (DigitalOcean, Linode, AWS, etc.). Ubuntu 22.04 recommended.  
You need: **Node.js 18+**, **Caddy web server**, **pm2**

```bash
# Install Node.js
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs

# Install Caddy
sudo apt install -y caddy

# Install pm2
sudo npm install -g pm2
```

### 2. Deploy the main website

```bash
sudo mkdir -p /var/www/newport-open/photos
sudo cp index.html /var/www/newport-open/
sudo cp photos/* /var/www/newport-open/photos/
```

### 3. Deploy the scoring app

```bash
mkdir -p ~/scoring-app/public
cp scoring-app/server.js ~/scoring-app/
cp scoring-app/package.json ~/scoring-app/
cp scoring-app/public/index.html ~/scoring-app/public/

cd ~/scoring-app
npm install

pm2 start server.js --name newport-scoring
pm2 save
pm2 startup   # follow the instructions it prints
```

### 4. Configure Caddy (web server)

Copy `docs/caddy-custom.caddy` to `/etc/caddy/conf.d/custom.caddy`  
Update `thenewportopen.com` to your new server's IP in DNS first, then:

```bash
sudo systemctl reload caddy
```

Caddy will auto-issue a free SSL certificate from Let's Encrypt.

### 5. Point your domain

At Squarespace DNS (account.squarespace.com/domains):
- Delete existing A records
- Add: `A @ <your-new-server-ip>`
- Add: `A www <your-new-server-ip>`

---

## DNS Settings (Squarespace)

| Type | Host | Value |
|------|------|-------|
| A | @ | 20.225.251.235 (update if server changes) |
| A | www | 20.225.251.235 (update if server changes) |

---

## Caddy Config Summary

- `thenewportopen.com` → serves `/var/www/newport-open/` (main site)
- `thenewportopen.com/scoring/*` → proxies to `localhost:3000` (scoring app)
- SSL: Let's Encrypt (auto-renews every 90 days)

---

## Scoring App

- **Backend:** Node.js + Express, port 3000
- **Real-time updates:** Server-Sent Events (SSE) — no database needed
- **Data storage:** `scores.json` file in the scoring-app directory
- **Process manager:** pm2 (auto-restarts on crash, survives server reboots)

### Scoring App API

| Method | Path | Description |
|--------|------|-------------|
| GET | /api/state | Get all teams + scores |
| POST | /api/teams | Register a new team `{name, players}` |
| POST | /api/score | Submit a score `{teamId, hole, score}` |
| DELETE | /api/reset | Reset all data (admin) |
| GET | /events | SSE stream for real-time updates |

---

## Par Values (Meadow Brook CC)

Holes 1–18: `4,5,3,4,4,3,4,5,4, 4,3,5,4,4,3,5,4,4`  
Total par: **72**

To update pars, edit the `PARS` array in `scoring-app/server.js`.

---

## Photos

All photos are stored in `/var/www/newport-open/photos/` on the server  
and backed up at: https://github.com/jacksongmarkey/newport-open-website-2.0

Key photos:
- `Newport_Rhode_Island_Aerial_View.jpg` — hero header
- `Par5-Scenic.png` — venue photo
- `The Cup.png` — trophy
- `TraditionUnlikeAnyOther.jpg` — footer photo
- `20XX Champs.jpg/png` — champion carousel (2016–2025)
- `20XX Group Photo.jpg/png` — group photos (2017–2025)
- `Candid*.jpg` — candid gallery photos

---

## Annual Updates (each year)

1. Update the year and date in `index.html` (hero section)
2. Add new champion to the Hall of Champions carousel
3. Upload new champion + group photos to `/photos/`
4. Update the scoring app date in `scoring-app/public/index.html`
5. Run `git add . && git commit -m "2026 update" && git push` to back up to GitHub
