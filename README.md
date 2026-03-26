# 🏦 Shri Ram M&A Conquest — Finance Wordle

Real-time multiplayer Finance Wordle for 10 teams across 3 rounds.  
Built with Node.js · Express · Socket.IO · Vanilla JS

---

## 📁 File Structure

```
shriram-ma-conquest/
├── package.json
├── README.md
├── server/
│   └── server.js          ← Node.js + Express + Socket.IO backend
└── client/
    ├── index.html          ← Main game UI
    ├── styles.css          ← Premium dark navy theme
    ├── script.js           ← Client-side game logic
    └── admin.html          ← Admin control panel
```

---

## 🚀 Run Locally

### Prerequisites
- Node.js v16+ installed ([nodejs.org](https://nodejs.org))

### Steps

```bash
# 1. Install dependencies
npm install

# 2. Start the server
npm start

# 3. Open in browser
# Game:  http://localhost:3000
# Admin: http://localhost:3000/admin
```

For live-reload during development:
```bash
npm run dev   # uses nodemon
```

---

## 🎮 How to Run a Game

### Setup (takes 2 minutes)
1. **Host** opens the admin panel: `http://your-server/admin`
2. **All 10 teams** open the game URL on their devices
3. Each team enters their team name and clicks "Enter the Arena"
4. Wait until all teams have joined (visible in admin panel)

### Starting Rounds
1. In admin panel, click **▶ Start / Countdown** — a 5-second countdown appears on all screens
2. All teams play simultaneously — same word, same time
3. When everyone finishes (or 2-minute timer expires), round ends automatically
4. Admin clicks **⏭ Advance to Next Round** to proceed
5. After Round 3, final leaderboard is shown

### Admin Controls
| Button | Action |
|--------|--------|
| ▶ Start / Countdown | Start Round 1 (or trigger next if in lobby) |
| ⏭ Advance to Next Round | Move to next round after round ends |
| ⏹ End Current Round Early | Force end round now |
| 🔄 Reset Entire Game | Wipe scores, start fresh |

**Admin Key:** `conquest2025` (change via `ADMIN_KEY` env variable)

---

## 🧮 Scoring

```
Score = 100 - (extra_guesses × 10) - seconds_taken

Example:
  Solved in 3 guesses, 20 seconds
  = 100 - (2 × 10) - 20 = 60 pts
```

Leaderboard tiebreakers:
1. Higher total score wins
2. Fewer guesses (if tied on score)
3. Faster time (if still tied)

---

## 🔒 Security

- **Answer word is NEVER sent to the client** — only the hint/category
- All guess validation happens server-side
- Invalid/non-dictionary words are rejected on the server
- Client cannot inspect or manipulate the answer
- Admin actions require an `adminKey` parameter

---

## ☁️ Deploy to Production

### Option A: Render (Recommended — Free tier available)

1. Push code to a GitHub repo
2. Go to [render.com](https://render.com) → New Web Service
3. Connect your GitHub repo
4. Settings:
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Environment:** Node
5. Add environment variables:
   - `ADMIN_KEY` = `your-secret-key`
   - `PORT` = (Render sets this automatically)
6. Click Deploy

Your game will be live at `https://your-app.onrender.com`

---

### Option B: Railway

1. Go to [railway.app](https://railway.app) → New Project → Deploy from GitHub
2. Select your repo
3. Add environment variable: `ADMIN_KEY=your-secret-key`
4. Railway auto-detects Node.js and runs `npm start`
5. Get your domain from the Railway dashboard

---

### Option C: VPS / EC2 (Production)

```bash
# Install Node.js (Ubuntu/Debian)
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs

# Clone and install
git clone <your-repo>
cd shriram-ma-conquest
npm install

# Run with PM2 (process manager)
npm install -g pm2
pm2 start server/server.js --name conquest
pm2 startup
pm2 save

# Nginx reverse proxy (optional, for port 80/443)
# Point nginx to localhost:3000
```

---

### Option D: Frontend on Vercel + Backend on Render

Since the client needs Socket.IO (WebSocket), the frontend **must** connect to the backend URL.

1. Deploy backend to Render (as above)
2. In `client/script.js`, change the Socket.IO connection to use your backend URL:
   ```js
   // Replace: const socket = io();
   const socket = io('https://your-backend.onrender.com');
   ```
3. Deploy the `client/` folder to Vercel/Netlify as a static site

---

## ⚙️ Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | `3000` | Server port |
| `ADMIN_KEY` | `conquest2025` | Admin panel password |

Set in a `.env` file locally or in your cloud provider's dashboard.

---

## 🎨 Customisation

### Change Round Words
Edit `ROUND_WORDS` array in `server/server.js`:
```js
const ROUND_WORDS = [
  { word: 'STOCK', hint: 'Your hint here', category: 'Category' },
  // ...
];
```
Words must be 5 letters and present in `VALID_GUESSES` set.

### Change Number of Rounds
```js
const TOTAL_ROUNDS = 3;  // Change to 6 for more rounds
```

### Change Round Timer
```js
const ROUND_DURATION_MS = 120000;  // 2 minutes — change to 180000 for 3 min
```

### Change Scoring Formula
In `calcScore()` function:
```js
function calcScore(guesses, timeMs) {
  const timeSecs = Math.floor(timeMs / 1000);
  const extraGuesses = Math.max(0, guesses - 1);
  return Math.max(0, 100 - (extraGuesses * 10) - timeSecs);
}
```

---

## 🐛 Troubleshooting

**Teams can't connect:**
- Check firewall allows port 3000 (or your PORT)
- Ensure server is running (`npm start`)
- Check browser console for WebSocket errors

**Admin panel says "Room not found":**
- Make sure admin key matches `ADMIN_KEY` env variable or default `conquest2025`

**Teams join but game doesn't start:**
- Use Admin Panel → "Start / Countdown" button
- Game does NOT auto-start — host must manually trigger

**Deployed on Render but sleeping:**
- Free Render instances sleep after 15 mins of inactivity
- Use a paid plan or set up an uptime monitor (UptimeRobot)
