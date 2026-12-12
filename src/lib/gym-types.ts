export interface GymPlan {
  id: string;
  name: string;
  price: number;
  durationMonths: number | null;
  durationDays: number;
  bonusDays: number;
  perLabel: string;
  description: string;
  badge: string | null;
  hot: boolean;
  perks: string[];
  active: boolean;
  sortOrder: number;
}

export interface GymMember {
  id: string;
  name: string;
  phone: string; // normalized digits e.g. 919876543210
  batch: "General" | "Ladies Batch" | "Personal Training";
  planId: string;
  planName: string;
  amountPaid: number;
  paymentMode: "UPI" | "Cash" | "Card";
  startDate: string; // YYYY-MM-DD (IST)
  durationMonths: number | null;
  durationDays: number;
  bonusDays: number;
  expiryDate: string; // YYYY-MM-DD (IST)
  notes: string;
  referredBy?: string;
  reminderSentForExpiry: string | null;
  reminderSentAt?: string | null;
  welcomeSentAt: string | null;
  lastRenewedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface MessageLog {
  id: string;
  memberId: string | null;
  memberName: string;
  phone: string;
  type: "welcome" | "renewal" | "expiry_reminder" | "owner_alert" | "bonus" | "manual";
  status: "sent" | "failed" | "queued" | "bot_offline";
  message: string;
  error: string | null;
  createdAt: string;
}

export interface GymSettings {
  ownerWhatsapp: string;
  gymName: string;
  reminderDaysBefore: number;
  autoWelcomeEnabled: boolean;
  autoReminderEnabled: boolean;
  sessionVersion: number;
}

export interface DashboardData {
  members: GymMember[];
  plans: GymPlan[];
  logs: MessageLog[];
  settings: GymSettings;
  storageMode: "postgres" | "local-json";
  usingDefaultPassword: boolean;
  botConfigured: boolean;
  todayIst: string;
  tomorrowIst: string;
}

/**
 * Returns YYYY-MM-DD in Asia/Kolkata timezone (IST).
 */
export function getIstDateString(offsetDays = 0): string {
  const now = new Date();
  const istMs = now.getTime() + 5.5 * 60 * 60 * 1000 + offsetDays * 24 * 60 * 60 * 1000;
  return new Date(istMs).toISOString().slice(0, 10);
}

/**
 * Adds calendar months (clamped to end of month) and extra days to YYYY-MM-DD.
 */
export function calculateExpiryDate(
  startDate: string,
  durationDays: number,
  durationMonths: number | null = null,
  bonusDays = 0,
): string {
  const [yStr, mStr, dStr] = startDate.split("-");
  const y = Number(yStr);
  const m = Number(mStr);
  const d = Number(dStr);

  if (!y || !m || !d) return startDate;

  let targetDate: Date;

  if (durationMonths && durationMonths > 0) {
    const totalMonths = m - 1 + durationMonths;
    const targetYear = y + Math.floor(totalMonths / 12);
    const targetMonth = ((totalMonths % 12) + 12) % 12;
    const maxDaysInTargetMonth = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
    const clampedDay = Math.min(d, maxDaysInTargetMonth);
    targetDate = new Date(Date.UTC(targetYear, targetMonth, clampedDay));
  } else {
    targetDate = new Date(Date.UTC(y, m - 1, d + Math.max(1, durationDays)));
  }

  if (bonusDays && bonusDays !== 0) {
    targetDate.setUTCDate(targetDate.getUTCDate() + bonusDays);
  }

  return targetDate.toISOString().slice(0, 10);
}

export function addDaysToDateString(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  if (!y || !m || !d) return dateStr;
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

export function diffDaysIst(fromDate: string, toDate: string): number {
  const [y1, m1, d1] = fromDate.split("-").map(Number);
  const [y2, m2, d2] = toDate.split("-").map(Number);
  if (!y1 || !m1 || !d1 || !y2 || !m2 || !d2) return 0;
  const t1 = Date.UTC(y1, m1 - 1, d1);
  const t2 = Date.UTC(y2, m2 - 1, d2);
  return Math.round((t2 - t1) / (24 * 60 * 60 * 1000));
}

export function formatDisplayDate(dateStr: string): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  if (!y || !m || !d) return dateStr;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function formatInr(amount: number): string {
  return `₹${Math.round(amount).toLocaleString("en-IN")}`;
}

export function normalizeIndianPhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 11 && digits.startsWith("0")) return `91${digits.slice(1)}`;
  if (digits.length === 12 && digits.startsWith("91")) return digits;
  return digits;
}

export type MemberExpiryStatus = "active" | "expiring_tomorrow" | "expiring_soon" | "expired";

export function getMemberExpiryStatus(
  expiryDate: string,
  todayIst = getIstDateString(0),
): { status: MemberExpiryStatus; daysLeft: number } {
  const daysLeft = diffDaysIst(todayIst, expiryDate);
  if (daysLeft < 0) return { status: "expired", daysLeft };
  if (daysLeft === 0 || daysLeft === 1) return { status: "expiring_tomorrow", daysLeft };
  if (daysLeft <= 5) return { status: "expiring_soon", daysLeft };
  return { status: "active", daysLeft };
}

export function formatLogStatus(status: MessageLog["status"]): string {
  switch (status) {
    case "sent":
      return "Sent";
    case "queued":
      return "Queued";
    case "bot_offline":
      return "Not Sent";
    case "failed":
      return "Failed";
  }
}

export function formatLogType(type: MessageLog["type"]): string {
  switch (type) {
    case "welcome":
      return "Welcome Receipt";
    case "renewal":
      return "Renewal Receipt";
    case "expiry_reminder":
      return "Expiry Reminder";
    case "owner_alert":
      return "Owner Alert";
    case "bonus":
      return "Bonus Update";
    case "manual":
      return "Message";
  }
}
