import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
  type DashboardData,
  type GymMember,
  type GymPlan,
  addDaysToDateString,
  calculateExpiryDate,
  getIstDateString,
  normalizeIndianPhone,
} from "@/lib/gym-types";
import {
  checkLoginRateLimit,
  clearFailedLogins,
  clearOwnerSessionCookie,
  createOwnerSession,
  hashPassword,
  isOwnerAuthenticated,
  isUsingDefaultDevPassword,
  recordFailedLogin,
  requireOwnerSession,
  revokeAllOwnerSessions,
  verifyOwnerPassword,
} from "./auth";
import {
  clearMessageLogs,
  createMember,
  deleteMember,
  deletePlan,
  getMemberById,
  getSettings,
  getTodayAndTomorrowIst,
  isPostgresConfigured,
  listMembers,
  listMessageLogs,
  listPlans,
  setAdminPasswordHash,
  updateMember,
  updateSettings,
  upsertPlan,
} from "./db";
import {
  buildBonusMessage,
  buildMemberExpiryReminder,
  buildRenewalMessage,
  buildWelcomeMessage,
  getBotStatus,
  isBotConfigured,
  logoutBotSession,
  requestBotPairingCode,
  sendWhatsAppViaBot,
} from "./whatsapp";
import { ensureLocalReminderScheduler, maybeAutoCheckReminders, runDailyExpiryReminders } from "./reminders";

// ---------- Public ----------

export const getPublicPlansFn = createServerFn({ method: "GET" }).handler(async (): Promise<GymPlan[]> => {
  return listPlans(true);
});

// ---------- Auth ----------

export const checkAuthFn = createServerFn({ method: "GET" }).handler(async () => {
  const authenticated = await isOwnerAuthenticated();
  return {
    authenticated,
    usingDefaultPassword: isUsingDefaultDevPassword(),
    storageMode: isPostgresConfigured() ? ("postgres" as const) : ("local-json" as const),
  };
});

export const loginOwnerFn = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      password: z.string().min(1).max(200),
      rememberDevice: z.boolean().default(true),
    }),
  )
  .handler(async ({ data }) => {
    const rate = checkLoginRateLimit();
    if (!rate.allowed) {
      return {
        ok: false,
        error: `Too many wrong attempts. Try again in ${rate.waitMinutes} minute(s).`,
      };
    }

    const check = await verifyOwnerPassword(data.password);
    if (!check.ok) {
      const fail = recordFailedLogin();
      const extra = fail.locked
        ? " Locked for 15 minutes."
        : ` (${fail.remaining} attempt(s) left)`;
      return {
        ok: false,
        error: `${check.error || "Invalid password"}${extra}`,
      };
    }

    clearFailedLogins();
    await createOwnerSession(data.rememberDevice);
    return {
      ok: true,
      usingDefaultPassword: isUsingDefaultDevPassword(),
    };
  });

export const logoutOwnerFn = createServerFn({ method: "POST" }).handler(async () => {
  clearOwnerSessionCookie();
  return { ok: true };
});

export const logoutAllDevicesFn = createServerFn({ method: "POST" }).handler(async () => {
  await requireOwnerSession();
  const nextVersion = await revokeAllOwnerSessions();
  return { ok: true, sessionVersion: nextVersion };
});

// ---------- Dashboard ----------

export const getDashboardDataFn = createServerFn({ method: "GET" }).handler(
  async (): Promise<DashboardData> => {
    await requireOwnerSession();
    ensureLocalReminderScheduler();
    await maybeAutoCheckReminders();
    const [members, plans, logs, settings, dates] = await Promise.all([
      listMembers(),
      listPlans(false),
      listMessageLogs(250),
      getSettings(),
      getTodayAndTomorrowIst(),
    ]);
    return {
      members,
      plans,
      logs,
      settings,
      storageMode: isPostgresConfigured() ? "postgres" : "local-json",
      usingDefaultPassword: isUsingDefaultDevPassword(),
      botConfigured: isBotConfigured(),
      todayIst: dates.todayIst,
      tomorrowIst: dates.tomorrowIst,
    };
  },
);

// ---------- Members ----------

export const addMemberFn = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      name: z.string().trim().min(2).max(100),
      phone: z.string().trim().min(10).max(20),
      batch: z.enum(["General", "Ladies Batch", "Personal Training"]).default("General"),
      planId: z.string().min(1),
      planName: z.string().min(1),
      amountPaid: z.number().min(0).max(500000),
      paymentMode: z.enum(["UPI", "Cash", "Card"]).default("UPI"),
      startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      durationMonths: z.number().int().min(1).max(36).nullable(),
      durationDays: z.number().int().min(1).max(1095),
      bonusDays: z.number().int().min(0).max(365).default(0),
      notes: z.string().max(400).default(""),
      referredBy: z.string().max(120).default(""),
      sendWelcome: z.boolean().default(true),
    }),
  )
  .handler(async ({ data }) => {
    await requireOwnerSession();
    const phone = normalizeIndianPhone(data.phone);
    if (phone.length < 10) {
      throw new Error("Please enter a valid 10-digit WhatsApp mobile number.");
    }

    const member = await createMember({
      name: data.name,
      phone,
      batch: data.batch,
      planId: data.planId,
      planName: data.planName,
      amountPaid: data.amountPaid,
      paymentMode: data.paymentMode,
      startDate: data.startDate,
      durationMonths: data.durationMonths,
      durationDays: data.durationDays,
      bonusDays: data.bonusDays,
      notes: data.notes,
      referredBy: data.referredBy.trim(),
    });

    const settings = await getSettings();
    let welcomeLog = null;

    if (data.sendWelcome && settings.autoWelcomeEnabled) {
      const text = buildWelcomeMessage(member, settings.gymName);
      welcomeLog = await sendWhatsAppViaBot({
        to: member.phone,
        message: text,
        memberId: member.id,
        memberName: member.name,
        type: "welcome",
        instant: true,
      });
      if (welcomeLog.status === "sent" || welcomeLog.status === "queued") {
        await updateMember(member.id, { welcomeSentAt: new Date().toISOString() });
      }
    }

    const latest = (await getMemberById(member.id)) ?? member;
    return { member: latest, welcomeLog };
  });

export const renewMemberFn = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      memberId: z.string().min(1),
      planId: z.string().min(1),
      planName: z.string().min(1),
      amountPaid: z.number().min(0).max(500000),
      paymentMode: z.enum(["UPI", "Cash", "Card"]).default("UPI"),
      durationMonths: z.number().int().min(1).max(36).nullable(),
      durationDays: z.number().int().min(1).max(1095),
      bonusDays: z.number().int().min(0).max(365).default(0),
      startFrom: z.enum(["today", "expiry"]).default("expiry"),
      sendWhatsapp: z.boolean().default(true),
    }),
  )
  .handler(async ({ data }) => {
    await requireOwnerSession();
    const existing = await getMemberById(data.memberId);
    if (!existing) throw new Error("Member not found");

    const today = getIstDateString(0);
    const baseStart =
      data.startFrom === "expiry" && existing.expiryDate >= today ? existing.expiryDate : today;

    const newExpiry = calculateExpiryDate(
      baseStart,
      data.durationDays,
      data.durationMonths,
      data.bonusDays,
    );

    const updated = await updateMember(existing.id, {
      planId: data.planId,
      planName: data.planName,
      amountPaid: data.amountPaid,
      paymentMode: data.paymentMode,
      startDate: baseStart,
      durationMonths: data.durationMonths,
      durationDays: data.durationDays,
      bonusDays: data.bonusDays,
      expiryDate: newExpiry,
      reminderSentForExpiry: null,
      reminderSentAt: null,
      lastRenewedAt: new Date().toISOString(),
    });

    if (!updated) throw new Error("Failed to renew member");

    const settings = await getSettings();
    let log = null;
    if (data.sendWhatsapp && settings.autoWelcomeEnabled) {
      const msg = buildRenewalMessage(updated, settings.gymName);
      log = await sendWhatsAppViaBot({
        to: updated.phone,
        message: msg,
        memberId: updated.id,
        memberName: updated.name,
        type: "renewal",
        instant: true,
      });
    }

    return { member: updated, log };
  });

export const addBonusDaysFn = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      memberId: z.string().min(1),
      extraDays: z.number().int().min(1).max(180),
      notifyWhatsapp: z.boolean().default(true),
    }),
  )
  .handler(async ({ data }) => {
    await requireOwnerSession();
    const existing = await getMemberById(data.memberId);
    if (!existing) throw new Error("Member not found");

    const newExpiry = addDaysToDateString(existing.expiryDate, data.extraDays);
    const updated = await updateMember(existing.id, {
      bonusDays: existing.bonusDays + data.extraDays,
      expiryDate: newExpiry,
      reminderSentForExpiry: null,
      reminderSentAt: null,
    });

    let log = null;
    if (updated && data.notifyWhatsapp) {
      const settings = await getSettings();
      const msg = buildBonusMessage(updated, data.extraDays, settings.gymName);
      log = await sendWhatsAppViaBot({
        to: updated.phone,
        message: msg,
        memberId: updated.id,
        memberName: updated.name,
        type: "bonus",
        instant: true,
      });
    }

    return { member: updated, log };
  });

export const updateMemberFn = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      memberId: z.string().min(1),
      name: z.string().trim().min(2).max(100),
      phone: z.string().trim().min(10).max(20),
      batch: z.enum(["General", "Ladies Batch", "Personal Training"]),
      amountPaid: z.number().min(0).max(500000),
      expiryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      notes: z.string().max(400),
      referredBy: z.string().max(120).optional(),
    }),
  )
  .handler(async ({ data }) => {
    await requireOwnerSession();
    const existing = await getMemberById(data.memberId);
    if (!existing) throw new Error("Member not found");

    const phone = normalizeIndianPhone(data.phone);
    const updated = await updateMember(data.memberId, {
      name: data.name,
      phone,
      batch: data.batch,
      amountPaid: data.amountPaid,
      expiryDate: data.expiryDate,
      notes: data.notes,
      referredBy: data.referredBy?.trim() ?? existing.referredBy ?? "",
      reminderSentForExpiry:
        existing.expiryDate !== data.expiryDate ? null : existing.reminderSentForExpiry,
    });
    return { member: updated };
  });

export const deleteMemberFn = createServerFn({ method: "POST" })
  .inputValidator(z.object({ memberId: z.string().min(1) }))
  .handler(async ({ data }) => {
    await requireOwnerSession();
    await deleteMember(data.memberId);
    return { ok: true };
  });

export const sendMemberWhatsAppFn = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      memberId: z.string().min(1),
      kind: z.enum(["welcome", "reminder"]),
    }),
  )
  .handler(async ({ data }) => {
    await requireOwnerSession();
    const member = await getMemberById(data.memberId);
    if (!member) throw new Error("Member not found");
    const settings = await getSettings();

    const message =
      data.kind === "welcome"
        ? buildWelcomeMessage(member, settings.gymName)
        : buildMemberExpiryReminder(member, settings.gymName);

    const log = await sendWhatsAppViaBot({
      to: member.phone,
      message,
      memberId: member.id,
      memberName: member.name,
      type: data.kind === "welcome" ? "welcome" : "expiry_reminder",
      instant: true,
    });

    if (log.status === "sent" || log.status === "queued") {
      if (data.kind === "welcome") {
        await updateMember(member.id, { welcomeSentAt: new Date().toISOString() });
      } else {
        await updateMember(member.id, {
          reminderSentForExpiry: member.expiryDate,
          reminderSentAt: new Date().toISOString(),
        });
      }
    }

    return { log };
  });

// ---------- Plans & Pricing ----------

export const upsertPlanFn = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      id: z.string().optional(),
      name: z.string().trim().min(2).max(60),
      price: z.number().int().min(0).max(500000),
      durationMonths: z.number().int().min(1).max(36).nullable(),
      durationDays: z.number().int().min(1).max(1095),
      bonusDays: z.number().int().min(0).max(365),
      perLabel: z.string().trim().min(1).max(30),
      description: z.string().trim().max(200),
      badge: z.string().trim().max(40).nullable(),
      hot: z.boolean(),
      perks: z.array(z.string().trim().min(1)).min(1).max(12),
      active: z.boolean(),
      sortOrder: z.number().int().min(0).max(100),
    }),
  )
  .handler(async ({ data }) => {
    await requireOwnerSession();
    const plan = await upsertPlan(data);
    return { plan };
  });

export const deletePlanFn = createServerFn({ method: "POST" })
  .inputValidator(z.object({ planId: z.string().min(1) }))
  .handler(async ({ data }) => {
    await requireOwnerSession();
    await deletePlan(data.planId);
    return { ok: true };
  });

// ---------- Settings, Bot & Reminders ----------

export const updateSettingsFn = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      ownerWhatsapp: z.string().trim().min(10).max(20),
      gymName: z.string().trim().min(2).max(80),
      reminderDaysBefore: z.number().int().min(1).max(7),
      autoWelcomeEnabled: z.boolean(),
      autoReminderEnabled: z.boolean(),
    }),
  )
  .handler(async ({ data }) => {
    await requireOwnerSession();
    const settings = await updateSettings({
      ...data,
      ownerWhatsapp: normalizeIndianPhone(data.ownerWhatsapp),
    });
    return { settings };
  });

export const getBotStatusFn = createServerFn({ method: "GET" }).handler(async () => {
  await requireOwnerSession();
  return getBotStatus();
});

export const logoutBotFn = createServerFn({ method: "POST" }).handler(async () => {
  await requireOwnerSession();
  return logoutBotSession();
});

export const requestBotPairingCodeFn = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      phone: z.string().trim().min(10).max(20),
      alsoSetOwnerAlert: z.boolean().default(true),
    }),
  )
  .handler(async ({ data }) => {
    await requireOwnerSession();
    const res = await requestBotPairingCode(data.phone);
    if (res.ok && data.alsoSetOwnerAlert) {
      await updateSettings({ ownerWhatsapp: normalizeIndianPhone(data.phone) });
    }
    return res;
  });

export const changeOwnerPasswordFn = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      currentPassword: z.string().min(1).max(200),
      newPassword: z.string().min(6).max(200),
    }),
  )
  .handler(async ({ data }) => {
    await requireOwnerSession();
    const check = await verifyOwnerPassword(data.currentPassword);
    if (!check.ok) {
      return { ok: false, error: check.error || "Current password is incorrect" };
    }
    await setAdminPasswordHash(hashPassword(data.newPassword));
    await revokeAllOwnerSessions();
    await createOwnerSession(true);
    return { ok: true };
  });

export const runReminderCheckNowFn = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      daysAhead: z.number().int().min(0).max(30).optional(),
      mode: z.enum(["exact", "within"]).default("within"),
      forceAllTomorrow: z.boolean().default(false),
      force: z.boolean().optional(),
      dryRun: z.boolean().default(false),
      notifyOwner: z.boolean().default(true),
    }),
  )
  .handler(async ({ data }) => {
    await requireOwnerSession();
    const summary = await runDailyExpiryReminders({
      daysAhead: data.daysAhead,
      mode: data.mode,
      force: data.force ?? data.forceAllTomorrow,
      dryRun: data.dryRun,
      notifyOwner: data.notifyOwner,
      ignoreAutoToggle: true,
    });
    return summary;
  });

export const clearMessageLogsFn = createServerFn({ method: "POST" })
  .inputValidator(z.object({ memberId: z.string().min(1).optional() }))
  .handler(async ({ data }) => {
    await requireOwnerSession();
    await clearMessageLogs(data.memberId);
    return { ok: true };
  });

export type { GymMember, GymPlan };
