import "./env";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import postgres from "postgres";
import {
  type GymMember,
  type GymPlan,
  type GymSettings,
  type MessageLog,
  getIstDateString,
  calculateExpiryDate,
} from "@/lib/gym-types";

const DEFAULT_PLANS: GymPlan[] = [
  {
    id: "monthly",
    name: "Monthly",
    price: 1499,
    durationMonths: 1,
    durationDays: 30,
    bonusDays: 0,
    perLabel: "/month",
    description: "Perfect for beginners starting their fitness journey",
    badge: null,
    hot: false,
    perks: [
      "Full gym & weights floor access",
      "Locker & shower room facilities",
      "1 Complimentary trainer orientation",
      "Basic fitness evaluation",
      "Free WiFi & parking",
    ],
    active: true,
    sortOrder: 1,
  },
  {
    id: "quarterly",
    name: "Quarterly",
    price: 3999,
    durationMonths: 3,
    durationDays: 90,
    bonusDays: 5,
    perLabel: "/3 months",
    description: "Most chosen by serious fitness seekers (+5 bonus days)",
    badge: "Most Popular",
    hot: true,
    perks: [
      "Everything in Monthly Plan",
      "Customized Nutrition & Diet Chart",
      "4 One-on-one personal trainer sessions",
      "Bi-weekly InBody composition analysis",
      "Cardio & Functional training zones",
      "15 Days membership freeze option",
    ],
    active: true,
    sortOrder: 2,
  },
  {
    id: "half-yearly",
    name: "Half Yearly",
    price: 6999,
    durationMonths: 6,
    durationDays: 180,
    bonusDays: 10,
    perLabel: "/6 months",
    description: "For consistent dedicated muscle building (+10 bonus days)",
    badge: null,
    hot: false,
    perks: [
      "Everything in Quarterly Plan",
      "Unlimited Zumba, Yoga & HIIT batches",
      "Monthly progress consultation with Head Coach",
      "Steam bath access (2x / week)",
      "Free Gym Town shaker bottle",
      "30 Days membership freeze option",
    ],
    active: true,
    sortOrder: 3,
  },
  {
    id: "yearly-elite",
    name: "Yearly Elite",
    price: 11999,
    durationMonths: 12,
    durationDays: 365,
    bonusDays: 15,
    perLabel: "/year",
    description: "Ultimate all-inclusive transformation plan (+15 bonus days)",
    badge: "Best Value",
    hot: false,
    perks: [
      "Full VIP 365-day all access",
      "8 Personal training sessions every month",
      "Clinical sports nutritionist consultation",
      "Complimentary Gym Town athletic kit & T-shirt",
      "Unlimited Steam bath & recovery lounge",
      "45 Days flexible membership freeze",
    ],
    active: true,
    sortOrder: 4,
  },
];

function getDefaultSettings(): GymSettings {
  return {
    ownerWhatsapp: process.env["OWNER_WHATSAPP"]?.replace(/\D/g, "") || "919876543210",
    gymName: "Gym Town Fitness Hub",
    reminderDaysBefore: 1,
    autoWelcomeEnabled: true,
    autoReminderEnabled: true,
    sessionVersion: 1,
  };
}

interface LocalDbSchema {
  plans: GymPlan[];
  members: GymMember[];
  logs: MessageLog[];
  settings: GymSettings & { adminPasswordHash?: string | null };
}

const DATA_DIR = join(process.cwd(), "data");
const LOCAL_DB_FILE = join(DATA_DIR, "gym-db.json");

let sqlClient: postgres.Sql | null = null;
let pgInitialized = false;

function getDatabaseUrl(): string {
  return (
    process.env["DATABASE_URL"]?.trim() ||
    process.env["POSTGRES_URL"]?.trim() ||
    process.env["POSTGRES_URL_NON_POOLING"]?.trim() ||
    process.env["SUPABASE_DB_URL"]?.trim() ||
    ""
  );
}

export function isPostgresConfigured(): boolean {
  return Boolean(getDatabaseUrl());
}

function getSql(): postgres.Sql {
  if (!sqlClient) {
    const url = getDatabaseUrl();
    if (!url) {
      throw new Error("DATABASE_URL is not configured");
    }
    sqlClient = postgres(url, {
      ssl: url.includes("localhost") || url.includes("127.0.0.1") ? false : "require",
      prepare: false,
      max: 5,
      idle_timeout: 20,
      connect_timeout: 15,
    });
  }
  return sqlClient;
}

async function ensurePgSchema(): Promise<postgres.Sql> {
  const sql = getSql();
  if (pgInitialized) return sql;

  await sql`
    CREATE TABLE IF NOT EXISTS gym_plans (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      price INTEGER NOT NULL,
      duration_months INTEGER,
      duration_days INTEGER NOT NULL DEFAULT 30,
      bonus_days INTEGER NOT NULL DEFAULT 0,
      per_label TEXT NOT NULL DEFAULT '/month',
      description TEXT NOT NULL DEFAULT '',
      badge TEXT,
      hot BOOLEAN NOT NULL DEFAULT FALSE,
      perks JSONB NOT NULL DEFAULT '[]'::jsonb,
      active BOOLEAN NOT NULL DEFAULT TRUE,
      sort_order INTEGER NOT NULL DEFAULT 0
    );
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS gym_members (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      phone TEXT NOT NULL,
      batch TEXT NOT NULL DEFAULT 'General',
      plan_id TEXT NOT NULL,
      plan_name TEXT NOT NULL,
      amount_paid INTEGER NOT NULL DEFAULT 0,
      payment_mode TEXT NOT NULL DEFAULT 'UPI',
      start_date TEXT NOT NULL,
      duration_months INTEGER,
      duration_days INTEGER NOT NULL DEFAULT 30,
      bonus_days INTEGER NOT NULL DEFAULT 0,
      expiry_date TEXT NOT NULL,
      notes TEXT NOT NULL DEFAULT '',
      referred_by TEXT NOT NULL DEFAULT '',
      reminder_sent_for_expiry TEXT,
      reminder_sent_at TEXT,
      welcome_sent_at TEXT,
      last_renewed_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `;

  await sql`ALTER TABLE gym_members ADD COLUMN IF NOT EXISTS reminder_sent_at TEXT;`;
  await sql`ALTER TABLE gym_members ADD COLUMN IF NOT EXISTS last_renewed_at TEXT;`;
  await sql`ALTER TABLE gym_members ADD COLUMN IF NOT EXISTS referred_by TEXT NOT NULL DEFAULT '';`;

  await sql`
    CREATE TABLE IF NOT EXISTS gym_settings (
      id INTEGER PRIMARY KEY,
      owner_whatsapp TEXT NOT NULL,
      gym_name TEXT NOT NULL,
      reminder_days_before INTEGER NOT NULL DEFAULT 1,
      auto_welcome_enabled BOOLEAN NOT NULL DEFAULT TRUE,
      auto_reminder_enabled BOOLEAN NOT NULL DEFAULT TRUE,
      session_version INTEGER NOT NULL DEFAULT 1,
      admin_password_hash TEXT
    );
  `;

  await sql`ALTER TABLE gym_settings ADD COLUMN IF NOT EXISTS admin_password_hash TEXT;`;

  await sql`
    CREATE TABLE IF NOT EXISTS message_logs (
      id TEXT PRIMARY KEY,
      member_id TEXT,
      member_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      type TEXT NOT NULL,
      status TEXT NOT NULL,
      message TEXT NOT NULL,
      error TEXT,
      created_at TEXT NOT NULL
    );
  `;

  const existingPlans = await sql<{ count: string }[]>`SELECT COUNT(*)::text AS count FROM gym_plans`;
  if (Number(existingPlans[0]?.count || 0) === 0) {
    for (const p of DEFAULT_PLANS) {
      await sql`
        INSERT INTO gym_plans (id, name, price, duration_months, duration_days, bonus_days, per_label, description, badge, hot, perks, active, sort_order)
        VALUES (${p.id}, ${p.name}, ${p.price}, ${p.durationMonths}, ${p.durationDays}, ${p.bonusDays}, ${p.perLabel}, ${p.description}, ${p.badge}, ${p.hot}, ${sql.json(p.perks)}, ${p.active}, ${p.sortOrder})
        ON CONFLICT (id) DO NOTHING;
      `;
    }
  }

  const existingSettings = await sql<{ count: string }[]>`SELECT COUNT(*)::text AS count FROM gym_settings WHERE id = 1`;
  if (Number(existingSettings[0]?.count || 0) === 0) {
    const s = getDefaultSettings();
    await sql`
      INSERT INTO gym_settings (id, owner_whatsapp, gym_name, reminder_days_before, auto_welcome_enabled, auto_reminder_enabled, session_version)
      VALUES (1, ${s.ownerWhatsapp}, ${s.gymName}, ${s.reminderDaysBefore}, ${s.autoWelcomeEnabled}, ${s.autoReminderEnabled}, ${s.sessionVersion})
      ON CONFLICT (id) DO NOTHING;
    `;
  }

  pgInitialized = true;
  return sql;
}

function assertLocalWritableFs(): void {
  if (process.env["VERCEL"] || process.cwd().startsWith("/var/task")) {
    throw new Error(
      "DATABASE_URL is missing in Vercel! Go to Vercel → Project Settings → Environment Variables, add DATABASE_URL (Supabase Pooler URI), and click Redeploy.",
    );
  }
}

function readLocalDb(): LocalDbSchema {
  assertLocalWritableFs();
  if (!existsSync(DATA_DIR)) {
    mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!existsSync(LOCAL_DB_FILE)) {
    const initial: LocalDbSchema = {
      plans: DEFAULT_PLANS,
      members: [],
      logs: [],
      settings: getDefaultSettings(),
    };
    writeFileSync(LOCAL_DB_FILE, JSON.stringify(initial, null, 2), "utf8");
    return initial;
  }
  const raw = readFileSync(LOCAL_DB_FILE, "utf8");
  const parsed = JSON.parse(raw) as Partial<LocalDbSchema>;
  return {
    plans: parsed.plans?.length ? parsed.plans : DEFAULT_PLANS,
    members: parsed.members ?? [],
    logs: parsed.logs ?? [],
    settings: { ...getDefaultSettings(), ...(parsed.settings ?? {}) },
  };
}

function writeLocalDb(db: LocalDbSchema): void {
  assertLocalWritableFs();
  if (!existsSync(DATA_DIR)) {
    mkdirSync(DATA_DIR, { recursive: true });
  }
  writeFileSync(LOCAL_DB_FILE, JSON.stringify(db, null, 2), "utf8");
}

function mapPgPlan(row: Record<string, unknown>): GymPlan {
  const perksRaw = row["perks"];
  const perks = Array.isArray(perksRaw)
    ? perksRaw.map(String)
    : typeof perksRaw === "string"
      ? (JSON.parse(perksRaw) as string[])
      : [];
  return {
    id: String(row["id"]),
    name: String(row["name"]),
    price: Number(row["price"]),
    durationMonths: row["duration_months"] != null ? Number(row["duration_months"]) : null,
    durationDays: Number(row["duration_days"]),
    bonusDays: Number(row["bonus_days"] ?? 0),
    perLabel: String(row["per_label"]),
    description: String(row["description"] ?? ""),
    badge: row["badge"] != null ? String(row["badge"]) : null,
    hot: Boolean(row["hot"]),
    perks,
    active: Boolean(row["active"]),
    sortOrder: Number(row["sort_order"] ?? 0),
  };
}

function mapPgMember(row: Record<string, unknown>): GymMember {
  return {
    id: String(row["id"]),
    name: String(row["name"]),
    phone: String(row["phone"]),
    batch: (String(row["batch"]) as GymMember["batch"]) || "General",
    planId: String(row["plan_id"]),
    planName: String(row["plan_name"]),
    amountPaid: Number(row["amount_paid"]),
    paymentMode: (String(row["payment_mode"]) as GymMember["paymentMode"]) || "UPI",
    startDate: String(row["start_date"]),
    durationMonths: row["duration_months"] != null ? Number(row["duration_months"]) : null,
    durationDays: Number(row["duration_days"]),
    bonusDays: Number(row["bonus_days"] ?? 0),
    expiryDate: String(row["expiry_date"]),
    notes: String(row["notes"] ?? ""),
    referredBy: String(row["referred_by"] ?? ""),
    reminderSentForExpiry: row["reminder_sent_for_expiry"] ? String(row["reminder_sent_for_expiry"]) : null,
    reminderSentAt: row["reminder_sent_at"] ? String(row["reminder_sent_at"]) : null,
    welcomeSentAt: row["welcome_sent_at"] ? String(row["welcome_sent_at"]) : null,
    lastRenewedAt: row["last_renewed_at"] ? String(row["last_renewed_at"]) : null,
    createdAt: String(row["created_at"]),
    updatedAt: String(row["updated_at"]),
  };
}

function mapPgLog(row: Record<string, unknown>): MessageLog {
  return {
    id: String(row["id"]),
    memberId: row["member_id"] ? String(row["member_id"]) : null,
    memberName: String(row["member_name"]),
    phone: String(row["phone"]),
    type: String(row["type"]) as MessageLog["type"],
    status: String(row["status"]) as MessageLog["status"],
    message: String(row["message"]),
    error: row["error"] ? String(row["error"]) : null,
    createdAt: String(row["created_at"]),
  };
}

// ---------- Public / Plans ----------

export async function listPlans(activeOnly = false): Promise<GymPlan[]> {
  if (!isPostgresConfigured()) {
    const db = readLocalDb();
    const plans = [...db.plans].sort((a, b) => a.sortOrder - b.sortOrder);
    return activeOnly ? plans.filter((p) => p.active) : plans;
  }
  const sql = await ensurePgSchema();
  const rows = activeOnly
    ? await sql`SELECT * FROM gym_plans WHERE active = TRUE ORDER BY sort_order ASC, price ASC`
    : await sql`SELECT * FROM gym_plans ORDER BY sort_order ASC, price ASC`;
  return rows.map((r) => mapPgPlan(r));
}

export async function upsertPlan(planInput: Omit<GymPlan, "id"> & { id?: string | undefined }): Promise<GymPlan> {
  const id =
    planInput.id?.trim() ||
    planInput.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") ||
    randomUUID().slice(0, 8);

  const plan: GymPlan = { ...planInput, id };

  if (!isPostgresConfigured()) {
    const db = readLocalDb();
    const idx = db.plans.findIndex((p) => p.id === id);
    if (idx >= 0) {
      db.plans[idx] = plan;
    } else {
      db.plans.push(plan);
    }
    writeLocalDb(db);
    return plan;
  }

  const sql = await ensurePgSchema();
  await sql`
    INSERT INTO gym_plans (id, name, price, duration_months, duration_days, bonus_days, per_label, description, badge, hot, perks, active, sort_order)
    VALUES (${plan.id}, ${plan.name}, ${plan.price}, ${plan.durationMonths}, ${plan.durationDays}, ${plan.bonusDays}, ${plan.perLabel}, ${plan.description}, ${plan.badge}, ${plan.hot}, ${sql.json(plan.perks)}, ${plan.active}, ${plan.sortOrder})
    ON CONFLICT (id) DO UPDATE SET
      name = EXCLUDED.name,
      price = EXCLUDED.price,
      duration_months = EXCLUDED.duration_months,
      duration_days = EXCLUDED.duration_days,
      bonus_days = EXCLUDED.bonus_days,
      per_label = EXCLUDED.per_label,
      description = EXCLUDED.description,
      badge = EXCLUDED.badge,
      hot = EXCLUDED.hot,
      perks = EXCLUDED.perks,
      active = EXCLUDED.active,
      sort_order = EXCLUDED.sort_order;
  `;
  return plan;
}

export async function deletePlan(id: string): Promise<void> {
  if (!isPostgresConfigured()) {
    const db = readLocalDb();
    db.plans = db.plans.filter((p) => p.id !== id);
    writeLocalDb(db);
    return;
  }
  const sql = await ensurePgSchema();
  await sql`DELETE FROM gym_plans WHERE id = ${id}`;
}

// ---------- Members ----------

export async function listMembers(): Promise<GymMember[]> {
  if (!isPostgresConfigured()) {
    const db = readLocalDb();
    return [...db.members].sort((a, b) => a.expiryDate.localeCompare(b.expiryDate));
  }
  const sql = await ensurePgSchema();
  const rows = await sql`SELECT * FROM gym_members ORDER BY expiry_date ASC, created_at DESC`;
  return rows.map((r) => mapPgMember(r));
}

export async function getMemberById(id: string): Promise<GymMember | null> {
  if (!isPostgresConfigured()) {
    const db = readLocalDb();
    return db.members.find((m) => m.id === id) ?? null;
  }
  const sql = await ensurePgSchema();
  const rows = await sql`SELECT * FROM gym_members WHERE id = ${id} LIMIT 1`;
  return rows[0] ? mapPgMember(rows[0]) : null;
}

export async function createMember(
  input: Omit<
    GymMember,
    | "id"
    | "expiryDate"
    | "reminderSentForExpiry"
    | "reminderSentAt"
    | "welcomeSentAt"
    | "lastRenewedAt"
    | "createdAt"
    | "updatedAt"
  >,
): Promise<GymMember> {
  const nowIso = new Date().toISOString();
  const expiryDate = calculateExpiryDate(
    input.startDate,
    input.durationDays,
    input.durationMonths,
    input.bonusDays,
  );
  const member: GymMember = {
    ...input,
    id: randomUUID(),
    expiryDate,
    reminderSentForExpiry: null,
    reminderSentAt: null,
    welcomeSentAt: null,
    lastRenewedAt: null,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  if (!isPostgresConfigured()) {
    const db = readLocalDb();
    db.members.push(member);
    writeLocalDb(db);
    return member;
  }

  const sql = await ensurePgSchema();
  await sql`
    INSERT INTO gym_members (
      id, name, phone, batch, plan_id, plan_name, amount_paid, payment_mode,
      start_date, duration_months, duration_days, bonus_days, expiry_date, notes, referred_by,
      reminder_sent_for_expiry, reminder_sent_at, welcome_sent_at, last_renewed_at, created_at, updated_at
    ) VALUES (
      ${member.id}, ${member.name}, ${member.phone}, ${member.batch}, ${member.planId},
      ${member.planName}, ${member.amountPaid}, ${member.paymentMode}, ${member.startDate},
      ${member.durationMonths}, ${member.durationDays}, ${member.bonusDays}, ${member.expiryDate},
      ${member.notes}, ${member.referredBy ?? ""}, ${member.reminderSentForExpiry}, ${member.reminderSentAt ?? null},
      ${member.welcomeSentAt}, ${member.lastRenewedAt ?? null},
      ${member.createdAt}, ${member.updatedAt}
    );
  `;
  return member;
}

export async function updateMember(id: string, patch: Partial<GymMember>): Promise<GymMember | null> {
  const existing = await getMemberById(id);
  if (!existing) return null;

  const updated: GymMember = {
    ...existing,
    ...patch,
    id,
    updatedAt: new Date().toISOString(),
  };

  if (!isPostgresConfigured()) {
    const db = readLocalDb();
    const idx = db.members.findIndex((m) => m.id === id);
    if (idx >= 0) {
      db.members[idx] = updated;
      writeLocalDb(db);
    }
    return updated;
  }

  const sql = await ensurePgSchema();
  await sql`
    UPDATE gym_members SET
      name = ${updated.name},
      phone = ${updated.phone},
      batch = ${updated.batch},
      plan_id = ${updated.planId},
      plan_name = ${updated.planName},
      amount_paid = ${updated.amountPaid},
      payment_mode = ${updated.paymentMode},
      start_date = ${updated.startDate},
      duration_months = ${updated.durationMonths},
      duration_days = ${updated.durationDays},
      bonus_days = ${updated.bonusDays},
      expiry_date = ${updated.expiryDate},
      notes = ${updated.notes},
      referred_by = ${updated.referredBy ?? ""},
      reminder_sent_for_expiry = ${updated.reminderSentForExpiry},
      reminder_sent_at = ${updated.reminderSentAt ?? null},
      welcome_sent_at = ${updated.welcomeSentAt},
      last_renewed_at = ${updated.lastRenewedAt ?? null},
      updated_at = ${updated.updatedAt}
    WHERE id = ${id};
  `;
  return updated;
}

export async function deleteMember(id: string): Promise<void> {
  if (!isPostgresConfigured()) {
    const db = readLocalDb();
    db.members = db.members.filter((m) => m.id !== id);
    writeLocalDb(db);
    return;
  }
  const sql = await ensurePgSchema();
  await sql`DELETE FROM gym_members WHERE id = ${id}`;
}

// ---------- Settings ----------

export async function getSettings(): Promise<GymSettings> {
  if (!isPostgresConfigured()) {
    return readLocalDb().settings;
  }
  const sql = await ensurePgSchema();
  const rows = await sql`SELECT * FROM gym_settings WHERE id = 1 LIMIT 1`;
  if (!rows[0]) return getDefaultSettings();
  const r = rows[0];
  return {
    ownerWhatsapp: String(r["owner_whatsapp"]),
    gymName: String(r["gym_name"]),
    reminderDaysBefore: Number(r["reminder_days_before"] ?? 1),
    autoWelcomeEnabled: Boolean(r["auto_welcome_enabled"]),
    autoReminderEnabled: Boolean(r["auto_reminder_enabled"]),
    sessionVersion: Number(r["session_version"] ?? 1),
  };
}

export async function getAdminPasswordHash(): Promise<string | null> {
  if (!isPostgresConfigured()) {
    return readLocalDb().settings.adminPasswordHash ?? null;
  }
  const sql = await ensurePgSchema();
  const rows = await sql`SELECT admin_password_hash FROM gym_settings WHERE id = 1 LIMIT 1`;
  const val = rows[0]?.["admin_password_hash"];
  return val ? String(val) : null;
}

export async function setAdminPasswordHash(hash: string): Promise<void> {
  if (!isPostgresConfigured()) {
    const db = readLocalDb();
    db.settings = { ...db.settings, adminPasswordHash: hash };
    writeLocalDb(db);
    return;
  }
  const sql = await ensurePgSchema();
  await getSettings();
  await sql`UPDATE gym_settings SET admin_password_hash = ${hash} WHERE id = 1`;
}

export async function updateSettings(patch: Partial<GymSettings>): Promise<GymSettings> {
  const current = await getSettings();
  const updated: GymSettings = { ...current, ...patch };

  if (!isPostgresConfigured()) {
    const db = readLocalDb();
    db.settings = { ...db.settings, ...updated };
    writeLocalDb(db);
    return updated;
  }

  const sql = await ensurePgSchema();
  await sql`
    INSERT INTO gym_settings (id, owner_whatsapp, gym_name, reminder_days_before, auto_welcome_enabled, auto_reminder_enabled, session_version)
    VALUES (1, ${updated.ownerWhatsapp}, ${updated.gymName}, ${updated.reminderDaysBefore}, ${updated.autoWelcomeEnabled}, ${updated.autoReminderEnabled}, ${updated.sessionVersion})
    ON CONFLICT (id) DO UPDATE SET
      owner_whatsapp = EXCLUDED.owner_whatsapp,
      gym_name = EXCLUDED.gym_name,
      reminder_days_before = EXCLUDED.reminder_days_before,
      auto_welcome_enabled = EXCLUDED.auto_welcome_enabled,
      auto_reminder_enabled = EXCLUDED.auto_reminder_enabled,
      session_version = EXCLUDED.session_version;
  `;
  return updated;
}

// ---------- Message Logs ----------

export async function appendMessageLog(
  entry: Omit<MessageLog, "id" | "createdAt">,
): Promise<MessageLog> {
  const log: MessageLog = {
    ...entry,
    id: randomUUID(),
    createdAt: new Date().toISOString(),
  };

  if (!isPostgresConfigured()) {
    const db = readLocalDb();
    db.logs.unshift(log);
    db.logs = db.logs.slice(0, 400);
    writeLocalDb(db);
    return log;
  }

  const sql = await ensurePgSchema();
  await sql`
    INSERT INTO message_logs (id, member_id, member_name, phone, type, status, message, error, created_at)
    VALUES (${log.id}, ${log.memberId}, ${log.memberName}, ${log.phone}, ${log.type}, ${log.status}, ${log.message}, ${log.error}, ${log.createdAt});
  `;
  return log;
}

export async function listMessageLogs(limit = 200): Promise<MessageLog[]> {
  if (!isPostgresConfigured()) {
    return readLocalDb().logs.slice(0, limit);
  }
  const sql = await ensurePgSchema();
  const rows = await sql`SELECT * FROM message_logs ORDER BY created_at DESC LIMIT ${limit}`;
  return rows.map((r) => mapPgLog(r));
}

export async function clearMessageLogs(memberId?: string): Promise<void> {
  if (!isPostgresConfigured()) {
    const db = readLocalDb();
    db.logs = memberId ? db.logs.filter((l) => l.memberId !== memberId) : [];
    writeLocalDb(db);
    return;
  }
  const sql = await ensurePgSchema();
  if (memberId) {
    await sql`DELETE FROM message_logs WHERE member_id = ${memberId}`;
  } else {
    await sql`DELETE FROM message_logs`;
  }
}

export async function getTodayAndTomorrowIst(): Promise<{ todayIst: string; tomorrowIst: string }> {
  return {
    todayIst: getIstDateString(0),
    tomorrowIst: getIstDateString(1),
  };
}
