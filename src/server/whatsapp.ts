import "./env";
import {
  type GymMember,
  type MessageLog,
  addDaysToDateString,
  formatDisplayDate,
  formatInr,
  normalizeIndianPhone,
} from "@/lib/gym-types";
import { appendMessageLog } from "./db";

export interface BotStatusResult {
  configured: boolean;
  connected: boolean;
  phoneNumber: string | null;
  qrDataUrl: string | null;
  pairingCode: string | null;
  queueLength: number;
  error?: string;
}

function getBotConfig() {
  const url = process.env["WHATSAPP_BOT_URL"]?.trim().replace(/\/$/, "") || "";
  const secret = process.env["WHATSAPP_BOT_SECRET"]?.trim() || "";
  return { url, secret, configured: Boolean(url) };
}

export function isBotConfigured(): boolean {
  return Boolean(process.env["WHATSAPP_BOT_URL"]?.trim());
}

export function buildWelcomeMessage(member: GymMember, gymName: string): string {
  const bonusLine = member.bonusDays > 0 ? `\n🎁 *Bonus Days:* +${member.bonusDays} Extra Days` : "";
  const reminderDate = addDaysToDateString(member.expiryDate, -1);
  return [
    `🏋️‍♂️ *Welcome to ${gymName}!*`,
    ``,
    `Hi *${member.name}*, your membership is now *ACTIVE*.`,
    ``,
    `📋 *Membership Receipt:*`,
    `• *Plan:* ${member.planName}`,
    `• *Batch:* ${member.batch}`,
    `• *Paid Amount:* ${formatInr(member.amountPaid)} (${member.paymentMode})`,
    `• *Start Date:* ${formatDisplayDate(member.startDate)}${bonusLine}`,
    `• *Valid Till:* *${formatDisplayDate(member.expiryDate)}*`,
    ``,
    `⏰ Auto-reminder scheduled for *${formatDisplayDate(reminderDate)}* (1 day prior).`,
    `📍 Vijay Nagar, Indore · Let's crush your fitness goals! 💪`,
  ].join("\n");
}

export function buildRenewalMessage(member: GymMember, gymName: string): string {
  const bonusLine = member.bonusDays > 0 ? `\n🎁 *Bonus Days:* +${member.bonusDays} Extra Days` : "";
  const reminderDate = addDaysToDateString(member.expiryDate, -1);
  return [
    `🔥 *Membership Renewed — ${gymName}*`,
    ``,
    `Hi *${member.name}*, your payment is received & membership has been renewed!`,
    ``,
    `🧾 *Renewal Receipt:*`,
    `• *Plan:* ${member.planName}`,
    `• *Paid Amount:* ${formatInr(member.amountPaid)} (${member.paymentMode})${bonusLine}`,
    `• *Valid From:* ${formatDisplayDate(member.startDate)}`,
    `• *New Expiry Date:* *${formatDisplayDate(member.expiryDate)}*`,
    ``,
    `⏰ Next renewal reminder: *${formatDisplayDate(reminderDate)}*.`,
    `Keep training hard! 💪`,
  ].join("\n");
}

export function buildBonusMessage(member: GymMember, extraDays: number, gymName: string): string {
  return [
    `🎁 *Bonus Days Credited — ${gymName}*`,
    ``,
    `Hi *${member.name}*,`,
    `You have received *+${extraDays} Bonus Days* on your active *${member.planName}* membership!`,
    ``,
    `• *Updated Valid Till:* *${formatDisplayDate(member.expiryDate)}*`,
    ``,
    `See you on the gym floor! 💪`,
  ].join("\n");
}

export function buildMemberExpiryReminder(member: GymMember, gymName: string): string {
  return [
    `⏳ *Membership Renewal Reminder — ${gymName}*`,
    ``,
    `Hi *${member.name}*,`,
    `Your *${member.planName}* gym subscription is ending tomorrow (*${formatDisplayDate(member.expiryDate)}*).`,
    ``,
    `Renew today at the front desk or reply here on WhatsApp to continue uninterrupted workouts & keep your streak going! 🔥`,
    ``,
    `Thank you,`,
    `*Team ${gymName}* · Indore 💪`,
  ].join("\n");
}

export function buildOwnerExpirySummary(
  expiringTomorrow: GymMember[],
  expiredToday: GymMember[],
  gymName: string,
): string {
  const lines: string[] = [`📊 *${gymName} — Daily Subscription Alert*`, ``];

  if (expiringTomorrow.length > 0) {
    lines.push(`⚠️ *Expiring Tomorrow (${expiringTomorrow.length}):*`);
    for (const m of expiringTomorrow) {
      lines.push(
        `• *${m.name}* (+${m.phone}) — ${m.planName} (${formatInr(m.amountPaid)}) | Ends: ${formatDisplayDate(m.expiryDate)}`,
      );
    }
    lines.push(``);
  }

  if (expiredToday.length > 0) {
    lines.push(`🔴 *Expiring Today (${expiredToday.length}):*`);
    for (const m of expiredToday) {
      lines.push(`• *${m.name}* (+${m.phone}) — ${m.planName}`);
    }
    lines.push(``);
  }

  lines.push(`Reminder messages have been queued to members automatically. ✅`);
  return lines.join("\n");
}

export async function sendWhatsAppViaBot(params: {
  to: string;
  message: string;
  memberId: string | null;
  memberName: string;
  type: MessageLog["type"];
  instant?: boolean;
}): Promise<MessageLog> {
  const phone = normalizeIndianPhone(params.to);
  const { url, secret, configured } = getBotConfig();

  if (!configured) {
    return appendMessageLog({
      memberId: params.memberId,
      memberName: params.memberName,
      phone,
      type: params.type,
      status: "bot_offline",
      message: params.message,
      error: "WHATSAPP_BOT_URL is not configured in environment variables.",
    });
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20000);

    const res = await fetch(`${url}/send`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(secret ? { "x-bot-secret": secret } : {}),
      },
      body: JSON.stringify({
        to: phone,
        message: params.message,
        instant: Boolean(params.instant),
      }),
      signal: controller.signal,
    });

    clearTimeout(timer);

    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      queued?: boolean;
      error?: string;
    };

    if (!res.ok || data.ok === false) {
      const errMsg = data.error || `Bot HTTP ${res.status}`;
      return appendMessageLog({
        memberId: params.memberId,
        memberName: params.memberName,
        phone,
        type: params.type,
        status: res.status === 503 ? "bot_offline" : "failed",
        message: params.message,
        error: errMsg,
      });
    }

    return appendMessageLog({
      memberId: params.memberId,
      memberName: params.memberName,
      phone,
      type: params.type,
      status: data.queued ? "queued" : "sent",
      message: params.message,
      error: null,
    });
  } catch (err) {
    return appendMessageLog({
      memberId: params.memberId,
      memberName: params.memberName,
      phone,
      type: params.type,
      status: "bot_offline",
      message: params.message,
      error: err instanceof Error ? err.message : "Failed to reach WhatsApp bot service",
    });
  }
}

export async function getBotStatus(): Promise<BotStatusResult> {
  const { url, secret, configured } = getBotConfig();
  if (!configured) {
    return {
      configured: false,
      connected: false,
      phoneNumber: null,
      qrDataUrl: null,
      pairingCode: null,
      queueLength: 0,
      error: "WHATSAPP_BOT_URL not set in .env",
    };
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(`${url}/status`, {
      headers: secret ? { "x-bot-secret": secret } : {},
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (!res.ok) {
      return {
        configured: true,
        connected: false,
        phoneNumber: null,
        qrDataUrl: null,
        pairingCode: null,
        queueLength: 0,
        error: `Bot server responded with HTTP ${res.status}`,
      };
    }

    const data = (await res.json()) as Partial<BotStatusResult>;
    return {
      configured: true,
      connected: Boolean(data.connected),
      phoneNumber: data.phoneNumber ?? null,
      qrDataUrl: data.qrDataUrl ?? null,
      pairingCode: data.pairingCode ?? null,
      queueLength: Number(data.queueLength ?? 0),
    };
  } catch (err) {
    return {
      configured: true,
      connected: false,
      phoneNumber: null,
      qrDataUrl: null,
      pairingCode: null,
      queueLength: 0,
      error: err instanceof Error ? err.message : "Bot service unreachable",
    };
  }
}

export async function requestBotPairingCode(
  phone: string,
): Promise<{ ok: boolean; pairingCode?: string; error?: string }> {
  const { url, secret, configured } = getBotConfig();
  if (!configured) return { ok: false, error: "WHATSAPP_BOT_URL not configured" };

  try {
    const res = await fetch(`${url}/pair`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(secret ? { "x-bot-secret": secret } : {}),
      },
      body: JSON.stringify({ phone: normalizeIndianPhone(phone) }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      pairingCode?: string;
      error?: string;
    };
    if (!res.ok || data.ok === false || !data.pairingCode) {
      return { ok: false, error: data.error || `HTTP ${res.status}` };
    }
    return { ok: true, pairingCode: data.pairingCode };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Bot unreachable" };
  }
}

export async function logoutBotSession(): Promise<{ ok: boolean; error?: string | undefined }> {
  const { url, secret, configured } = getBotConfig();
  if (!configured) return { ok: false, error: "Bot URL not configured" };

  try {
    const res = await fetch(`${url}/logout`, {
      method: "POST",
      headers: secret ? { "x-bot-secret": secret } : {},
    });
    const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
    return data.error ? { ok: res.ok && data.ok !== false, error: data.error } : { ok: res.ok && data.ok !== false };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Failed to logout bot" };
  }
}
