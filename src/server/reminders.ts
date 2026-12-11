import { getIstDateString } from "@/lib/gym-types";
import { getSettings, listMembers, updateMember } from "./db";
import {
  buildMemberExpiryReminder,
  buildOwnerExpirySummary,
  sendWhatsAppViaBot,
} from "./whatsapp";

export interface ReminderRunSummary {
  checkedAt: string;
  todayIst: string;
  targetExpiryDate: string;
  expiringCount: number;
  memberRemindersSent: number;
  memberRemindersFailed: number;
  ownerAlertSent: boolean;
  details: Array<{ memberId: string; name: string; phone: string; status: string }>;
}

let lastAutoCheckAt = 0;
let localSchedulerStarted = false;

export async function runDailyExpiryReminders(forceAllTomorrow = false): Promise<ReminderRunSummary> {
  const settings = await getSettings();
  const members = await listMembers();
  const todayIst = getIstDateString(0);
  const daysBefore = Math.max(1, settings.reminderDaysBefore || 1);
  const targetExpiryDate = getIstDateString(daysBefore);

  const dueMembers = members.filter((m) => {
    if (m.expiryDate !== targetExpiryDate) return false;
    if (!forceAllTomorrow && m.reminderSentForExpiry === m.expiryDate) return false;
    return true;
  });

  const expiringToday = members.filter((m) => m.expiryDate === todayIst);

  let sentCount = 0;
  let failedCount = 0;
  const details: ReminderRunSummary["details"] = [];

  if (settings.autoReminderEnabled) {
    for (const member of dueMembers) {
      const text = buildMemberExpiryReminder(member, settings.gymName);
      const log = await sendWhatsAppViaBot({
        to: member.phone,
        message: text,
        memberId: member.id,
        memberName: member.name,
        type: "expiry_reminder",
      });

      if (log.status === "sent" || log.status === "queued") {
        sentCount++;
        await updateMember(member.id, {
          reminderSentForExpiry: member.expiryDate,
          reminderSentAt: new Date().toISOString(),
        });
      } else {
        failedCount++;
      }

      details.push({
        memberId: member.id,
        name: member.name,
        phone: member.phone,
        status: log.status,
      });
    }
  }

  let ownerAlertSent = false;
  if (
    settings.autoReminderEnabled &&
    settings.ownerWhatsapp &&
    dueMembers.length > 0
  ) {
    const summaryText = buildOwnerExpirySummary(dueMembers, expiringToday, settings.gymName);
    const ownerLog = await sendWhatsAppViaBot({
      to: settings.ownerWhatsapp,
      message: summaryText,
      memberId: null,
      memberName: "Gym Owner Alert",
      type: "owner_alert",
    });
    ownerAlertSent = ownerLog.status === "sent" || ownerLog.status === "queued";
  }

  return {
    checkedAt: new Date().toISOString(),
    todayIst,
    targetExpiryDate,
    expiringCount: dueMembers.length,
    memberRemindersSent: sentCount,
    memberRemindersFailed: failedCount,
    ownerAlertSent,
    details,
  };
}

/**
 * Throttled background check so even without external cron hitting localhost,
 * opening dashboard or local dev server running past 9 AM IST auto-triggers reminders.
 */
export async function maybeAutoCheckReminders(): Promise<void> {
  const now = Date.now();
  if (now - lastAutoCheckAt < 15 * 60 * 1000) return;
  lastAutoCheckAt = now;

  try {
    const istHour = new Date(now + 5.5 * 60 * 60 * 1000).getUTCHours();
    if (istHour >= 9) {
      await runDailyExpiryReminders(false);
    }
  } catch {
    // Non-fatal background check
  }
}

export function ensureLocalReminderScheduler(): void {
  if (localSchedulerStarted || process.env["VERCEL"]) return;
  localSchedulerStarted = true;
  setInterval(() => {
    void maybeAutoCheckReminders();
  }, 15 * 60 * 1000);
}
