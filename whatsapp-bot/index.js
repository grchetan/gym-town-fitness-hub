import http from "node:http";
import { createHash, timingSafeEqual } from "node:crypto";
import { existsSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import makeWASocket, {
  DisconnectReason,
  fetchLatestBaileysVersion,
  useMultiFileAuthState,
} from "@whiskeysockets/baileys";
import pino from "pino";
import QRCode from "qrcode";
import qrcodeTerminal from "qrcode-terminal";
import { usePostgresAuthState } from "./pg-auth.js";

// Load local .env if present
const envPath = join(process.cwd(), ".env");
if (existsSync(envPath)) {
  const lines = readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq > 0) {
      const k = trimmed.slice(0, eq).trim();
      const v = trimmed.slice(eq + 1).trim();
      if (!(k in process.env)) process.env[k] = v;
    }
  }
}

const PORT = Number(process.env.PORT || 4000);
const BOT_SECRET = process.env.BOT_SECRET?.trim() || "";
const MESSAGE_DELAY_MS = Math.max(0, Number(process.env.MESSAGE_DELAY_MS ?? 2500));
const DATABASE_URL = process.env.DATABASE_URL?.trim() || "";
const KEEP_ALIVE_URL = (process.env.KEEP_ALIVE_URL || process.env.RENDER_EXTERNAL_URL || "").trim();
const KEEP_ALIVE_INTERVAL_MS = 12 * 60 * 1000; // 12 mins (before Render's 15-min idle sleep)
const AUTH_DIR = join(process.cwd(), "auth_info");

const logger = pino({ level: "warn" });

let sock = null;
let isConnected = false;
let connectedPhone = null;
let latestQrDataUrl = null;
let latestPairingCode = null;
let reconnecting = false;
let authSessionStore = null;

const messageQueue = [];
let processingQueue = false;

function safeEqual(a, b) {
  const ha = createHash("sha256").update(a).digest();
  const hb = createHash("sha256").update(b).digest();
  return timingSafeEqual(ha, hb);
}

function isAuthorized(req) {
  if (!BOT_SECRET) return true;
  const header = String(req.headers["x-bot-secret"] || "");
  return Boolean(header && safeEqual(header, BOT_SECRET));
}

function formatJid(phoneRaw) {
  let digits = String(phoneRaw || "").replace(/\D/g, "");
  if (digits.length === 10) digits = `91${digits}`;
  if (digits.length === 11 && digits.startsWith("0")) digits = `91${digits.slice(1)}`;
  return `${digits}@s.whatsapp.net`;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function resolveRecipientJid(to) {
  let digits = String(to || "").replace(/\D/g, "");
  if (digits.length === 10) digits = `91${digits}`;
  if (digits.length === 11 && digits.startsWith("0")) digits = `91${digits.slice(1)}`;
  let jid = `${digits}@s.whatsapp.net`;
  try {
    const results = await sock.onWhatsApp(digits);
    const first = Array.isArray(results) ? results[0] : results;
    if (first && first.exists === false) {
      throw new Error(`+${digits} is not registered on WhatsApp.`);
    }
    if (first?.exists && first?.jid) {
      jid = first.jid;
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes("not registered on WhatsApp")) {
      throw err;
    }
    // Fallback to formatted JID if lookup timed out
  }
  return jid;
}

async function processQueue() {
  if (processingQueue) return;
  processingQueue = true;

  while (messageQueue.length > 0) {
    const item = messageQueue.shift();
    if (!item) continue;

    if (!sock || !isConnected) {
      console.warn(`[Queue] Bot offline, skipped message to ${item.to}`);
      continue;
    }

    try {
      const jid = await resolveRecipientJid(item.to);
      if (MESSAGE_DELAY_MS > 0) {
        await sock.sendPresenceUpdate("composing", jid).catch(() => {});
        await sleep(Math.min(1500, Math.floor(MESSAGE_DELAY_MS / 2)));
      }
      await sock.sendMessage(jid, { text: item.message });
      if (MESSAGE_DELAY_MS > 0) {
        await sock.sendPresenceUpdate("paused", jid).catch(() => {});
        const jitter = Math.floor(Math.random() * 800);
        await sleep(MESSAGE_DELAY_MS + jitter);
      }
      console.log(`[Sent] -> ${jid}`);
    } catch (err) {
      console.error(`[Send Error] -> ${item.to}:`, err?.message || err);
    }
  }

  processingQueue = false;
}

async function clearStoredSession() {
  if (authSessionStore?.clearAll) {
    await authSessionStore.clearAll().catch(() => {});
  }
  if (existsSync(AUTH_DIR)) {
    rmSync(AUTH_DIR, { recursive: true, force: true });
  }
}

async function startWhatsAppSocket() {
  if (reconnecting) return;
  reconnecting = true;

  try {
    if (DATABASE_URL) {
      if (!authSessionStore) {
        authSessionStore = await usePostgresAuthState(DATABASE_URL);
        console.log("🗄️ Using PostgreSQL (Supabase) for persistent WhatsApp auth session.");
      }
    } else {
      authSessionStore = await useMultiFileAuthState(AUTH_DIR);
      console.log("📁 Using local ./auth_info folder for WhatsApp auth session.");
    }

    const { state, saveCreds } = authSessionStore;
    const { version } = await fetchLatestBaileysVersion();

    sock = makeWASocket({
      version,
      logger,
      auth: state,
      syncFullHistory: false,
      markOnlineOnConnect: false,
      connectTimeoutMs: 60000,
      defaultQueryTimeoutMs: 20000,
      browser: ["Gym Town Fitness Hub", "Chrome", "1.0.0"],
    });

    sock.ev.on("creds.update", saveCreds);

    sock.ev.on("connection.update", async (update) => {
      const { connection, lastDisconnect, qr } = update;

      if (qr) {
        latestQrDataUrl = await QRCode.toDataURL(qr, { width: 320, margin: 2 });
        console.log("\n📱 Scan this QR code in WhatsApp (or open /admin -> WhatsApp Bot tab):");
        qrcodeTerminal.generate(qr, { small: true });
      }

      if (connection === "open") {
        isConnected = true;
        latestQrDataUrl = null;
        latestPairingCode = null;
        const rawId = sock.user?.id || "";
        connectedPhone = rawId.split(":")[0]?.split("@")[0] || null;
        console.log(`✅ WhatsApp Connected! Number: +${connectedPhone || "unknown"}`);
        if (messageQueue.length > 0) void processQueue();
      }

      if (connection === "close") {
        isConnected = false;
        connectedPhone = null;
        const statusCode = lastDisconnect?.error?.output?.statusCode;
        const loggedOut = statusCode === DisconnectReason.loggedOut;
        console.warn(`⚠️ WhatsApp disconnected (code: ${statusCode}). LoggedOut: ${loggedOut}`);

        if (loggedOut) {
          await clearStoredSession();
          if (DATABASE_URL) {
            authSessionStore = await usePostgresAuthState(DATABASE_URL);
          }
        }

        reconnecting = false;
        setTimeout(() => {
          void startWhatsAppSocket();
        }, 3000);
      }
    });
  } catch (err) {
    console.error("Failed to initialize Baileys socket:", err);
  } finally {
    reconnecting = false;
  }
}

function startKeepAlivePinger() {
  if (!KEEP_ALIVE_URL) return;
  const target = `${KEEP_ALIVE_URL.replace(/\/$/, "")}/health`;
  console.log(`💓 Keep-Alive pinger active every 12 mins -> ${target}`);

  setInterval(async () => {
    try {
      const res = await fetch(target);
      console.log(`[Keep-Alive] Ping ${target} -> HTTP ${res.status}`);
    } catch (err) {
      console.warn(`[Keep-Alive] Ping failed:`, err?.message || err);
    }
  }, KEEP_ALIVE_INTERVAL_MS);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", (chunk) => {
      raw += chunk;
      if (raw.length > 1024 * 1024) {
        reject(new Error("Payload too large"));
      }
    });
    req.on("end", () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error("Invalid JSON"));
      }
    });
    req.on("error", reject);
  });
}

function sendJson(res, status, data) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(data));
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);

  if (req.method === "GET" && (url.pathname === "/health" || url.pathname === "/")) {
    return sendJson(res, 200, {
      ok: true,
      service: "gym-town-whatsapp-bot",
      connected: isConnected,
      uptimeSec: Math.floor(process.uptime()),
    });
  }

  if (!isAuthorized(req)) {
    return sendJson(res, 401, { ok: false, error: "Invalid x-bot-secret" });
  }

  if (req.method === "GET" && url.pathname === "/status") {
    return sendJson(res, 200, {
      ok: true,
      connected: isConnected,
      phoneNumber: connectedPhone,
      qrDataUrl: latestQrDataUrl,
      pairingCode: latestPairingCode,
      queueLength: messageQueue.length,
    });
  }

  if (req.method === "POST" && url.pathname === "/pair") {
    try {
      const body = await readJsonBody(req);
      let digits = String(body.phone || "").replace(/\D/g, "");
      if (digits.length === 10) digits = `91${digits}`;
      if (digits.length === 11 && digits.startsWith("0")) digits = `91${digits.slice(1)}`;

      if (digits.length < 11) {
        return sendJson(res, 400, { ok: false, error: "Valid 10-digit WhatsApp number required." });
      }

      if (isConnected) {
        return sendJson(res, 400, {
          ok: false,
          error: "Bot is already connected. Disconnect first to link a new number.",
        });
      }

      if (!sock) {
        await startWhatsAppSocket();
        await sleep(1500);
      }

      if (!sock) {
        return sendJson(res, 503, { ok: false, error: "Bot socket not ready yet. Try again in 3s." });
      }

      const rawCode = await sock.requestPairingCode(digits);
      const formatted = rawCode?.length === 8 ? `${rawCode.slice(0, 4)}-${rawCode.slice(4)}` : rawCode;
      latestPairingCode = formatted;
      console.log(`🔑 Pairing Code generated for +${digits}: ${formatted}`);
      return sendJson(res, 200, { ok: true, pairingCode: formatted, phone: digits });
    } catch (err) {
      console.error("[Pairing Error]", err);
      return sendJson(res, 500, { ok: false, error: err?.message || "Failed to generate pairing code" });
    }
  }

  if (req.method === "POST" && url.pathname === "/send") {
    if (!isConnected || !sock) {
      return sendJson(res, 503, {
        ok: false,
        error: "WhatsApp bot is not connected yet. Scan QR code in /admin.",
      });
    }

    try {
      const body = await readJsonBody(req);
      const to = String(body.to || "").trim();
      const message = String(body.message || "").trim();
      const instant = Boolean(body.instant);

      if (!to || !message) {
        return sendJson(res, 400, { ok: false, error: "Both 'to' and 'message' are required." });
      }

      if (instant) {
        const jid = await resolveRecipientJid(to);
        await sock.presenceSubscribe(jid).catch(() => {});
        await sock.sendPresenceUpdate("composing", jid).catch(() => {});
        await sleep(180);
        let sentMsg = await sock.sendMessage(jid, { text: message });
        if (!sentMsg?.key?.id) {
          await sleep(400);
          sentMsg = await sock.sendMessage(jid, { text: message });
        }
        await sock.sendPresenceUpdate("paused", jid).catch(() => {});
        if (!sentMsg?.key?.id) {
          throw new Error("WhatsApp did not acknowledge delivery yet.");
        }
        const toDigits = jid.split("@")[0]?.split(":")[0] || "";
        const selfChat = Boolean(connectedPhone && toDigits === connectedPhone);
        console.log(`[Instant Sent] -> ${jid} (id: ${sentMsg.key.id}, selfChat: ${selfChat})`);
        return sendJson(res, 200, {
          ok: true,
          sent: true,
          queued: false,
          selfChat,
          messageId: sentMsg.key.id,
          queueLength: messageQueue.length,
        });
      }

      messageQueue.push({ to, message });
      void processQueue();

      return sendJson(res, 200, {
        ok: true,
        sent: false,
        queued: true,
        queueLength: messageQueue.length,
      });
    } catch (err) {
      console.error("[Instant Send Error]", err);
      return sendJson(res, 500, { ok: false, error: err?.message || "Failed to send message" });
    }
  }

  if (req.method === "POST" && url.pathname === "/logout") {
    try {
      if (sock) {
        await sock.logout().catch(() => {});
      }
      await clearStoredSession();
      if (DATABASE_URL) {
        authSessionStore = await usePostgresAuthState(DATABASE_URL);
      }
      isConnected = false;
      connectedPhone = null;
      latestQrDataUrl = null;
      latestPairingCode = null;
      setTimeout(() => void startWhatsAppSocket(), 1000);
      return sendJson(res, 200, { ok: true });
    } catch (err) {
      return sendJson(res, 500, { ok: false, error: err?.message || "Logout failed" });
    }
  }

  return sendJson(res, 404, { ok: false, error: "Not found" });
});

server.listen(PORT, () => {
  console.log(`🤖 Gym Town Baileys Bot API running on http://localhost:${PORT}`);
  void startWhatsAppSocket();
  startKeepAlivePinger();
});
