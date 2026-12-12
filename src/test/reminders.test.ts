import { beforeEach, describe, expect, it, vi } from "vitest";
import type { GymMember, GymSettings, MessageLog } from "@/lib/gym-types";

const mockState = vi.hoisted(() => ({
  members: [] as GymMember[],
  sentMessages: [] as Array<{ to: string; message: string; type: MessageLog["type"]; memberId: string | null }>,
  settings: {
    ownerWhatsapp: "918236022424",
    gymName: "Gym Town Fitness Hub",
    reminderDaysBefore: 1,
    autoWelcomeEnabled: true,
    autoReminderEnabled: true,
    sessionVersion: 1,
  } as GymSettings,
}));

vi.mock("../server/db", () => ({
  getSettings: vi.fn(async () => mockState.settings),
  listMembers: vi.fn(async () => mockState.members),
  updateMember: vi.fn(async (id: string, patch: Partial<GymMember>) => {
    const idx = mockState.members.findIndex((m) => m.id === id);
    if (idx === -1) return null;
    const updated = { ...mockState.members[idx]!, ...patch };
    mockState.members[idx] = updated;
    return updated;
  }),
  appendMessageLog: vi.fn(),
  listMessageLogs: vi.fn(async () => []),
}));

vi.mock("../server/whatsapp", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../server/whatsapp")>();
  return {
    ...actual,
    sendWhatsAppViaBot: vi.fn(async (params) => {
      mockState.sentMessages.push({
        to: params.to,
        message: params.message,
        type: params.type,
        memberId: params.memberId,
      });
      const log: MessageLog = {
        id: `log-${mockState.sentMessages.length}`,
        memberId: params.memberId,
        memberName: params.memberName,
        phone: params.to,
        type: params.type,
        status: "sent",
        message: params.message,
        error: null,
        createdAt: new Date().toISOString(),
      };
      return log;
    }),
  };
});

import { runDailyExpiryReminders } from "@/server/reminders";
import { buildMemberExpiryReminder, buildWelcomeMessage } from "@/server/whatsapp";

function makeMember(overrides: Partial<GymMember>): GymMember {
  return {
    id: "m-1",
    name: "Chetan",
    phone: "919179878521",
    batch: "General",
    planId: "monthly",
    planName: "Monthly",
    amountPaid: 1499,
    paymentMode: "UPI",
    startDate: "2026-11-12",
    durationMonths: 1,
    durationDays: 30,
    bonusDays: 0,
    expiryDate: "2026-12-13",
    notes: "",
    referredBy: "",
    reminderSentForExpiry: null,
    reminderSentAt: null,
    welcomeSentAt: null,
    lastRenewedAt: null,
    createdAt: "2026-11-12T10:00:00.000Z",
    updatedAt: "2026-11-12T10:00:00.000Z",
    ...overrides,
  };
}

describe("Advance Expiry Reminder System", () => {
  beforeEach(() => {
    mockState.sentMessages = [];
    mockState.settings.autoReminderEnabled = true;
    mockState.settings.reminderDaysBefore = 1;
    mockState.members = [
      makeMember({ id: "m-today", name: "Rohan", phone: "919800000001", expiryDate: "2026-12-12" }),
      makeMember({ id: "m-tomorrow", name: "Chetan", phone: "919179878521", expiryDate: "2026-12-13" }),
      makeMember({ id: "m-5days", name: "Aman", phone: "919800000005", expiryDate: "2026-12-17" }),
      makeMember({ id: "m-10days", name: "Vikram", phone: "919800000010", expiryDate: "2026-12-22" }),
    ];
  });

  it("formats accurate dynamic WhatsApp text based on real expiry date vs today", () => {
    const mTomorrow = makeMember({ expiryDate: "2026-12-13" });
    const m5Days = makeMember({ expiryDate: "2026-12-17" });
    const mToday = makeMember({ expiryDate: "2026-12-12" });

    expect(buildMemberExpiryReminder(mTomorrow, "Gym Town Fitness Hub", "2026-12-12")).toContain(
      "expires *tomorrow*",
    );
    expect(buildMemberExpiryReminder(m5Days, "Gym Town Fitness Hub", "2026-12-12")).toContain(
      "expiring in *5 days*",
    );
    expect(buildMemberExpiryReminder(mToday, "Gym Town Fitness Hub", "2026-12-12")).toContain(
      "expires *today*",
    );
  });

  it("auto daily 1-day-prior mode sends ONLY to tomorrow expiries + owner summary and skips duplicates", async () => {
    const first = await runDailyExpiryReminders({
      mode: "exact",
      daysAhead: 1,
      todayIstOverride: "2026-12-12",
    });

    expect(first.targetExpiryDate).toBe("2026-12-13");
    expect(first.expiringCount).toBe(1);
    expect(first.memberRemindersSent).toBe(1);
    expect(first.ownerAlertSent).toBe(true);
    expect(mockState.sentMessages).toHaveLength(2);
    expect(mockState.sentMessages[0]?.to).toBe("919179878521");
    expect(mockState.sentMessages[0]?.message).toContain("expires *tomorrow*");
    expect(mockState.sentMessages[1]?.type).toBe("owner_alert");
    expect(mockState.members.find((m) => m.id === "m-tomorrow")?.reminderSentForExpiry).toBe("2026-12-13");

    // Re-running without force must NOT double-send
    mockState.sentMessages = [];
    const second = await runDailyExpiryReminders({
      mode: "exact",
      daysAhead: 1,
      todayIstOverride: "2026-12-12",
    });
    expect(second.expiringCount).toBe(0);
    expect(second.alreadyRemindedSkipped).toBe(1);
    expect(second.memberRemindersSent).toBe(0);
    expect(mockState.sentMessages).toHaveLength(0);
  });

  it("manual 5-day window checks DB, previews accurately on dryRun, and sends tailored day-count messages", async () => {
    const preview = await runDailyExpiryReminders({
      mode: "within",
      daysAhead: 5,
      dryRun: true,
      todayIstOverride: "2026-12-12",
    });

    expect(preview.dryRun).toBe(true);
    expect(preview.expiringCount).toBe(3); // today (0d) + tomorrow (1d) + 5d (Aman), excludes 10d (Vikram)
    expect(mockState.sentMessages).toHaveLength(0);

    const run = await runDailyExpiryReminders({
      mode: "within",
      daysAhead: 5,
      dryRun: false,
      todayIstOverride: "2026-12-12",
    });

    expect(run.memberRemindersSent).toBe(3);
    expect(run.ownerAlertSent).toBe(true);

    const amanMsg = mockState.sentMessages.find((m) => m.to === "919800000005")?.message;
    const chetanMsg = mockState.sentMessages.find((m) => m.to === "919179878521")?.message;
    const rohanMsg = mockState.sentMessages.find((m) => m.to === "919800000001")?.message;
    const vikramMsg = mockState.sentMessages.find((m) => m.to === "919800000010");

    expect(amanMsg).toContain("expiring in *5 days*");
    expect(chetanMsg).toContain("expires *tomorrow*");
    expect(rohanMsg).toContain("expires *today*");
    expect(vikramMsg).toBeUndefined();
  });

  it("welcome message opens clearly with Welcome to GYM TOWN FITNESS HUB greeting", () => {
    const member = makeMember({ name: "Chetan", planName: "Monthly" });
    const msg = buildWelcomeMessage(member, "Gym Town Fitness Hub");
    expect(msg.startsWith("*Welcome to GYM TOWN FITNESS HUB!*")).toBe(true);
    expect(msg).toContain("Your gym membership is now *ACTIVE*");
  });
});
