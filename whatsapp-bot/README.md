# Gym Town — Baileys WhatsApp Bot Microservice

Is microservice ka kaam aapke Gym Town website (`/admin` aur daily Vercel cron) se aane wale **Welcome Messages** aur **Expiry Reminders** ko **₹0 cost** par WhatsApp par bhejna hai.

---

## 1. Local Machine par Run Karein (Testing ke Liye)

```bash
cd whatsapp-bot
npm install
copy .env.example .env
npm start
```

1. `.env` me `BOT_SECRET` set karein (wahi secret main website ke `.env` me `WHATSAPP_BOT_SECRET` me daalein).
2. Terminal me ya website ke `/admin` -> **WhatsApp Bot & Reminders** tab me QR code dikhega.
3. Apne WhatsApp se **Linked Devices → Link a Device** par jaakar scan karein.

---

## 2. Render (Free Tier) + Supabase Persistent Session Setup

1. **Render Dashboard** me **New + → Web Service** banayein aur apna GitHub repo connect karein.
2. Settings:
   - **Root Directory:** `whatsapp-bot`
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Instance Type:** Free
3. **Environment Variables** me daalein:
   - `BOT_SECRET` = same secret as main website
   - `DATABASE_URL` = aapka **Supabase Postgres Pooler URL** *(taaki Render restart hone par WhatsApp logout na ho!)*
   - `MESSAGE_DELAY_MS` = `2500`
   - `KEEP_ALIVE_URL` = aapka Render service URL (e.g. `https://gymtown-bot.onrender.com`)
4. **Sleep se Bachane ke liye (Important):**
   - Free tier par **cron-job.org** ya **UptimeRobot** par ek free monitor banayein jo har **10 minutes** par `https://your-bot.onrender.com/health` ko ping kare.
