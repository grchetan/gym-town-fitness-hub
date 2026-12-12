import { addDaysToDateString, diffDaysIst, getIstDateString } from "@/lib/gym-types";
import { getSettings, listMembers, updateMember } from "./db";
import {
  buildMemberExpiryReminder,
  buildOwnerExpirySummary,
  sendWhatsAppViaBot,
} from "./whatsapp";

export interface ReminderRunDetail {
  memberId: string;
  name: string;
  phone: string;
  planName: string;
  expiryDate: string;
  daysLeft: number;
  alreadyReminded: boolean;
  status: string;
}

export interface ReminderRunSummary {
  checkedAt: string;
  todayIst: string;
  targetExpiryDate: string;
  mode: "exact" | "within";
  daysAhead: number;
  dryRun: boolean;
  expiringCount: number;
  alreadyRemindedSkipped: number;
  memberRemindersSent: number;
  memberRemindersFailed: number;
  ownerAlertSent: boolean;
  details: ReminderRunDetail[];
}

export interface ReminderRunOptions {
  daysAhead?: number | undefined;
  mode?: "exact" | "within" | undefined;
  force?: boolean | undefined;
  notifyOwner?: boolean | undefined;
  todayIstOverride?: string | undefined;
  dryRun?: boolean | undefined;
  ignoreAutoToggle?: boolean | undefined;
}

let lastAutoCheckAt = 0;
let localSchedulerStarted = false;

export async function runDailyExpiryReminders(
  input: boolean | ReminderRunOptions = false,
): Promise<ReminderRunSummary> {
  const opts: ReminderRunOptions = typeof input === "boolean" ? { force: input } : input;
  const settings = await getSettings();
  const members = await listMembers();
  const todayIst = opts.todayIstOverride || getIstDateString(0);
  const daysAhead = Math.max(0, Math.min(30, opts.daysAhead ?? (settings.reminderDaysBefore || 1)));
  const mode: "exact" | "within" = opts.mode ?? "exact";
  const force = Boolean(opts.force);
  const dryRun = Boolean(opts.dryRun);
  const notifyOwner = opts.notifyOwner ?? true;
  const targetExpiryDate = addDaysToDateString(todayIst, daysAhead);

  const windowMatches = members.filter((m) => {
    const daysLeft = diffDaysIst(todayIst, m.expiryDate);
    if (mode === "exact") {
      return m.expiryDate === targetExpiryDate;
    }
    return daysLeft >= 0 && daysLeft <= daysAhead;
  });

  const dueMembers = windowMatches.filter((m) => force || m.reminderSentForExpiry !== m.expiryDate);
  const alreadyRemindedSkipped = windowMatches.length - dueMembers.length;
  const expiringToday = members.filter((m) => m.expiryDate === todayIst);

  const details: ReminderRunDetail[] = windowMatches.map((m) => {
    const alreadyReminded = m.reminderSentForExpiry === m.expiryDate;
    return {
      memberId: m.id,
      name: m.name,
      phone: m.phone,
      planName: m.planName,
      expiryDate: m.expiryDate,
      daysLeft: diffDaysIst(todayIst, m.expiryDate),
      alreadyReminded,
      status: alreadyReminded && !force ? "already_reminded" : "due",
    };
  });

  if (dryRun) {
    return {
      checkedAt: new Date().toISOString(),
      todayIst,
      targetExpiryDate,
      mode,
      daysAhead,
      dryRun: true,
      expiringCount: dueMembers.length,
      alreadyRemindedSkipped,
      memberRemindersSent: 0,
      memberRemindersFailed: 0,
      ownerAlertSent: false,
      details,
    };
  }

  let sentCount = 0;
  let failedCount = 0;
  const shouldSend = opts.ignoreAutoToggle || settings.autoReminderEnabled;

  if (shouldSend) {
    for (const member of dueMembers) {
      const text = buildMemberExpiryReminder(member, settings.gymName, todayIst);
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

      const row = details.find((d) => d.memberId === member.id);
      if (row) row.status = log.status;
    }
  }

  let ownerAlertSent = false;
  if (shouldSend && notifyOwner && settings.ownerWhatsapp && dueMembers.length > 0) {
    const summaryText = buildOwnerExpirySummary(dueMembers, expiringToday, settings.gymName, todayIst);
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
    mode,
    daysAhead,
    dryRun: false,
    expiringCount: dueMembers.length,
    alreadyRemindedSkipped,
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
