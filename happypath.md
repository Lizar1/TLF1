# Happy Path — Accounts Panel Simulator

A business simulation game based on my real automated trading business.
You start with €25 and no bots, rent accounts, protect them with proxies, and sell the coins your bots earn on a marketplace.

---

## 1. Launch locally

**Requirements:** Node.js (npm) and Python with `uv`.

**Backend** (terminal 1):
```bash
cd TLF1-backend
uv run main.py
```
Runs on `http://localhost:8000`.

**Frontend** (terminal 2):
```bash
cd TLF1
npm install
npm run dev
```
Open **http://localhost:5173**.
To open it from another laptop on the same Wi-Fi, use the `Network:` address that Vite prints (e.g. `http://10.2.226.153:5173`).

---

## 2. Happy path — click sequence

1. Open `http://localhost:5173` → landing page explains the business.
2. Click **Sign up** → create a username and password → you are redirected to **Log in**.
3. **Log in** → you land on the dashboard (`/app/dashboard`).
4. Press **Reset** → fresh game: Day 1, **€25 cash, 0 bots**, clock paused. The **Ops assistant** tour starts.
5. Set speed to **100×** → the game clock starts.
6. Click **Rent account** → choose 7 days (€3) → a bot appears in the Accounts table and starts trading.
7. Go to **Proxies** → **Buy proxy** → assign it to the account (without a proxy bans are 5× more likely).
8. Open **Live** → watch the bot's trades appear in real time.
9. Switch to **1000×** → one game day passes in ~86 seconds.
10. Open **Marketplace → Overview** → turn on **Auto-price**.
11. Open **Marketplace → Competitors** → see your rank among ~50 sellers.
12. Open **Marketplace → Sales** → see orders and revenue by day.
13. Open **Goals** → claim a completed goal (e.g. "Rent your first account") → cash goes up.
14. Back on **Accounts** → click the account row → account page with its own stats, inventory, lots X / 50, commands and rent.
15. **Reload the page** → the game is restored from the backend (time, cash, bots, goals).

---

## 3. Tech stack (in my own words)

- **Frontend:** React + Vite with shadcn/ui components. Charts are drawn by hand in SVG. Light and dark themes, works on phones.
- **Simulation engine:** plain JavaScript that runs outside React. Game time = real time × speed, so at 1000× one hour takes exactly 3.6 seconds. It models prices, competitors, orders, refunds, bans, rent and server load.
- **Backend:** Python (FastAPI) with SQLite. It handles sign up / log in and saves the whole game state per user every few seconds, so progress survives a reload.
- **How I built it:** I wrote the specs and reference material from my real panel, and used AI coding agents to write code. I tested every step in the browser and directed the changes.

---

## 4. The business idea in one paragraph

Inside one online game there are two markets: on one you can buy instantly but wait to sell, on the other you can sell instantly but wait to buy. That waiting creates a 10–20% gap between buy and sell prices. My bots take the waiting on themselves and make thousands of small trades a day; the coins are sold to players on a marketplace with instant automated delivery. In short: **people pay not to wait — machines wait for free.**
