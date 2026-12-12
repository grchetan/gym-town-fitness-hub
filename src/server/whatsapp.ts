import "./env";
import {
  type GymMember,
  type MessageLog,
  addDaysToDateString,
  diffDaysIst,
  formatDisplayDate,
  formatInr,
  getIstDateString,
  normalizeIndianPhone,
} from "@/lib/gym-types";
import { appendMessageLog, listMessageLogs } from "./db";

const DEDUP_WINDOW_MS = 15_000;
const inFlightSends = new Map<string, Promise<MessageLog>>();
const recentSentCache = new Map<string, { log: MessageLog; at: number }>();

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
  const bonusLine = member.bonusDays > 0 ? `\nBonus Days: +${member.bonusDays} Extra Days` : "";
  const reminderDate = addDaysToDateString(member.expiryDate, -1);
  return [
    `*Welcome to ${gymName.toUpperCase()}!*`,
    ``,
    `Hi *${member.name}*,`,
    `Your gym membership is now *ACTIVE*. Thank you for joining ${gymName}!`,
    ``,
    `_Official Membership Receipt_`,
    `--------------------------------`,
    `Member: *${member.name}*`,
    `Plan: *${member.planName}*`,
    `Batch: ${member.batch}`,
    `Amount Paid: *${formatInr(member.amountPaid)}* (${member.paymentMode})`,
    `Start Date: ${formatDisplayDate(member.startDate)}${bonusLine}`,
    `Valid Till: *${formatDisplayDate(member.expiryDate)}*`,
    `--------------------------------`,
    `Auto-Reminder: ${formatDisplayDate(reminderDate)} (1 day prior)`,
    `Address: Silicon City / Rajendra Nagar, Indore`,
    ``,
    `Train hard and stay consistent. See you on the gym floor!`,
  ].join("\n");
}

export function buildRenewalMessage(member: GymMember, gymName: string): string {
  const bonusLine = member.bonusDays > 0 ? `\nBonus Days: +${member.bonusDays} Extra Days` : "";
  const reminderDate = addDaysToDateString(member.expiryDate, -1);
  return [
    `*${gymName.toUpperCase()}*`,
    `_Membership Renewal Receipt_`,
    `--------------------------------`,
    `Member: *${member.name}*`,
    `Plan: *${member.planName}*`,
    `Amount Paid: *${formatInr(member.amountPaid)}* (${member.paymentMode})`,
    `Valid From: ${formatDisplayDate(member.startDate)}${bonusLine}`,
    `New Expiry Date: *${formatDisplayDate(member.expiryDate)}*`,
    `--------------------------------`,
    `Next Reminder: ${formatDisplayDate(reminderDate)} (1 day prior)`,
    `Address: Silicon City / Rajendra Nagar, Indore`,
    ``,
    `Thank you for renewing with ${gymName}.`,
  ].join("\n");
}

export function buildBonusMessage(member: GymMember, extraDays: number, gymName: string): string {
  return [
    `*${gymName.toUpperCase()}*`,
    `_Bonus Validity Update_`,
    `--------------------------------`,
    `Member: *${member.name}*`,
    `Plan: ${member.planName}`,
    `Bonus Credited: *+${extraDays} Extra Days*`,
    `Updated Valid Till: *${formatDisplayDate(member.expiryDate)}*`,
    `--------------------------------`,
    `Address: Silicon City / Rajendra Nagar, Indore`,
  ].join("\n");
}

export function buildMemberExpiryReminder(
  member: GymMember,
  gymName: string,
  todayIst = getIstDateString(0),
): string {
  const daysLeft = diffDaysIst(todayIst, member.expiryDate);
  const formattedExpiry = formatDisplayDate(member.expiryDate);

  let statusSentence: string;
  if (daysLeft === 1) {
    statusSentence = `Your *${member.planName}* gym membership expires *tomorrow* (*${formattedExpiry}*).`;
  } else if (daysLeft === 0) {
    statusSentence = `Your *${member.planName}* gym membership expires *today* (*${formattedExpiry}*).`;
  } else if (daysLeft > 1) {
    statusSentence = `Your *${member.planName}* gym membership is expiring in *${daysLeft} days* (*${formattedExpiry}*).`;
  } else {
    const overdue = Math.abs(daysLeft);
    statusSentence = `Your *${member.planName}* gym membership expired *${overdue} ${overdue === 1 ? "day" : "days"} ago* (*${formattedExpiry}*).`;
  }

  return [
    `*${gymName.toUpperCase()}*`,
    `_Membership Expiry Reminder_`,
    `--------------------------------`,
    `Hi *${member.name}*,`,
    statusSentence,
    ``,
    `Plan: *${member.planName}* (${formatInr(member.amountPaid)})`,
    `Expiry Date: *${formattedExpiry}*`,
    ``,
    `Please renew on time at the front desk or reply to this message to continue uninterrupted workouts.`,
    `--------------------------------`,
    `Team ${gymName} · Silicon City / Rajendra Nagar, Indore`,
  ].join("\n");
}

export function buildOwnerExpirySummary(
  dueMembers: GymMember[],
  expiredToday: GymMember[],
  gymName: string,
  todayIst = getIstDateString(0),
): string {
  const lines: string[] = [`*${gymName.toUpperCase()} — EXPIRY REMINDER REPORT*`, `--------------------------------`, ``];

  if (dueMembers.length > 0) {
    lines.push(`*Members Reminded (${dueMembers.length}):*`);
    for (const m of dueMembers) {
      const daysLeft = diffDaysIst(todayIst, m.expiryDate);
      const timing =
        daysLeft === 0
          ? "Today"
          : daysLeft === 1
            ? "Tomorrow"
            : daysLeft > 1
              ? `in ${daysLeft}d`
              : `${Math.abs(daysLeft)}d overdue`;
      lines.push(
        `- *${m.name}* (+${m.phone}) | ${m.planName} (${formatInr(m.amountPaid)}) | Ends: ${formatDisplayDate(m.expiryDate)} (${timing})`,
      );
    }
    lines.push(``);
  }

  if (expiredToday.length > 0) {
    lines.push(`*Expiring Today (${expiredToday.length}):*`);
    for (const m of expiredToday) {
      lines.push(`- *${m.name}* (+${m.phone}) | ${m.planName}`);
    }
    lines.push(``);
  }

  lines.push(`All matching members have been processed from the database.`);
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
  const dedupKey = `${params.memberId ?? phone}:${params.type}`;

  // Coalesce simultaneous clicks/calls for the same member + message type
  const existingFlight = inFlightSends.get(dedupKey);
  if (existingFlight) {
    return existingFlight;
  }

  const cached = recentSentCache.get(dedupKey);
  if (cached && Date.now() - cached.at < DEDUP_WINDOW_MS) {
    return cached.log;
  }

  const run = (async (): Promise<MessageLog> => {
    if (params.type !== "owner_alert") {
      try {
        const recentLogs = await listMessageLogs(25);
        const now = Date.now();
        const duplicate = recentLogs.find(
          (l) =>
            (params.memberId ? l.memberId === params.memberId : l.phone === phone) &&
            l.type === params.type &&
            (l.status === "sent" || l.status === "queued") &&
            now - Date.parse(l.createdAt) < DEDUP_WINDOW_MS,
        );
        if (duplicate) {
          recentSentCache.set(dedupKey, { log: duplicate, at: now });
          return duplicate;
        }
      } catch {
        // Proceed if recent-log lookup fails
      }
    }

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
      const timer = setTimeout(() => controller.abort(), 30000);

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
        selfChat?: boolean;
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

      const log = await appendMessageLog({
        memberId: params.memberId,
        memberName: params.memberName,
        phone,
        type: params.type,
        status: data.queued ? "queued" : "sent",
        message: params.message,
        error: data.selfChat
          ? "Sent to the same linked WhatsApp number (open 'Message Yourself' chat on WhatsApp to view)."
          : null,
      });
      recentSentCache.set(dedupKey, { log, at: Date.now() });
      return log;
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
  })();

  inFlightSends.set(dedupKey, run);
  try {
    return await run;
  } finally {
    inFlightSends.delete(dedupKey);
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
    const timer = setTimeout(() => controller.abort(), 15000);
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
