import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Users,
  UserCheck,
  AlertTriangle,
  IndianRupee,
  Search,
  Plus,
  RefreshCw,
  Gift,
  MessageCircle,
  Edit3,
  Trash2,
  LogOut,
  Copy,
  Check,
  QrCode,
  Wifi,
  WifiOff,
  Send,
  Settings,
  Tag,
  X,
  ExternalLink,
  Phone,
  History,
  CheckCircle2,
  Clock,
  Loader2,
  FileSpreadsheet,
  Download,
} from "lucide-react";
import {
  type DashboardData,
  type GymMember,
  type GymPlan,
  type MessageLog,
  addDaysToDateString,
  formatDisplayDate,
  formatInr,
  formatLogStatus,
  formatLogType,
  getMemberExpiryStatus,
} from "@/lib/gym-types";
import {
  changeOwnerPasswordFn,
  checkAuthFn,
  clearMessageLogsFn,
  deleteMemberFn,
  deletePlanFn,
  getBotStatusFn,
  getDashboardDataFn,
  logoutAllDevicesFn,
  logoutBotFn,
  logoutOwnerFn,
  requestBotPairingCodeFn,
  runReminderCheckNowFn,
  sendMemberWhatsAppFn,
  updateSettingsFn,
} from "@/server/admin-fns";
import type { BotStatusResult } from "@/server/whatsapp";
import type { ReminderRunSummary } from "@/server/reminders";
import { OwnerLoginCard } from "@/components/admin-auth";
import { QuickAddForm } from "@/components/quick-add-form";
import {
  BonusDaysModal,
  EditMemberModal,
  EditPlanModal,
  MemberHistoryModal,
  RenewMemberModal,
} from "@/components/admin-modals";

export const Route = createFileRoute("/admin/")({
  head: () => ({
    meta: [
      { title: "Owner Dashboard — Gym Town Fitness Hub" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: AdminDashboardPage,
});

type TabKey = "members" | "sheet" | "plans" | "bot";
type MemberFilter = "all" | "expiring_tomorrow" | "expiring_soon" | "expired" | "active";

function AdminDashboardPage() {
  const [authLoading, setAuthLoading] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [usingDefaultPassword, setUsingDefaultPassword] = useState(false);

  const [data, setData] = useState<DashboardData | null>(null);
  const [tab, setTab] = useState<TabKey>("members");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<MemberFilter>("all");
  const [copiedLink, setCopiedLink] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Modals
  const [showAddModal, setShowAddModal] = useState(false);
  const [renewTarget, setRenewTarget] = useState<GymMember | null>(null);
  const [bonusTarget, setBonusTarget] = useState<GymMember | null>(null);
  const [editTarget, setEditTarget] = useState<GymMember | null>(null);
  const [historyTarget, setHistoryTarget] = useState<GymMember | null>(null);
  const [planModal, setPlanModal] = useState<{ open: boolean; plan: GymPlan | null }>({
    open: false,
    plan: null,
  });

  // Bot & Settings state
  const [botStatus, setBotStatus] = useState<BotStatusResult | null>(null);
  const [botLoading, setBotLoading] = useState(false);
  const [reminderRunning, setReminderRunning] = useState(false);
  const [manualRemindDays, setManualRemindDays] = useState("5");
  const [manualRemindForce, setManualRemindForce] = useState(false);
  const [lastReminderRun, setLastReminderRun] = useState<ReminderRunSummary | null>(null);

  const [ownerWa, setOwnerWa] = useState("");
  const [gymName, setGymName] = useState("Gym Town Fitness Hub");
  const [reminderDays, setReminderDays] = useState("1");
  const [autoWelcome, setAutoWelcome] = useState(true);
  const [autoReminder, setAutoReminder] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);

  // Pairing Code & Password Change state
  const [pairPhone, setPairPhone] = useState("");
  const [alsoSetOwnerAlert, setAlsoSetOwnerAlert] = useState(true);
  const [pairLoading, setPairLoading] = useState(false);
  const [pairingCode, setPairingCode] = useState<string | null>(null);
  const [pairError, setPairError] = useState("");

  const [currPw, setCurrPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [pwLoading, setPwLoading] = useState(false);
  const [pwMessage, setPwMessage] = useState<{ ok: boolean; text: string } | null>(null);

  // Double-click protection & button feedback states
  const [sendingWaIds, setSendingWaIds] = useState<Record<string, boolean>>({});
  const [sentWaIds, setSentWaIds] = useState<Record<string, boolean>>({});
  const [clearingLogs, setClearingLogs] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const sendingWaLockRef = useRef<Set<string>>(new Set());
  const clearingLogsLockRef = useRef(false);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  }

  const refreshDashboard = useCallback(async () => {
    const dash = await getDashboardDataFn();
    setData(dash);
    setUsingDefaultPassword(dash.usingDefaultPassword);
    setOwnerWa(dash.settings.ownerWhatsapp);
    setGymName(dash.settings.gymName);
    setReminderDays(String(dash.settings.reminderDaysBefore));
    setAutoWelcome(dash.settings.autoWelcomeEnabled);
    setAutoReminder(dash.settings.autoReminderEnabled);
  }, []);

  async function handleManualRefresh() {
    if (refreshing) return;
    setRefreshing(true);
    try {
      await refreshDashboard();
      if (tab === "bot") {
        await refreshBot();
      }
      showToast("Records refreshed!");
    } finally {
      setRefreshing(false);
    }
  }

  function handleExportCsv() {
    if (!filteredMembers.length) {
      showToast("No member records to export.");
      return;
    }
    const escapeCsv = (val: string | number) => {
      const s = String(val ?? "").replace(/"/g, '""');
      return `"${s}"`;
    };
    const headers = [
      "Sr No",
      "Name",
      "Phone",
      "Batch",
      "Plan",
      "Fees (INR)",
      "Payment Mode",
      "Join Date",
      "Bonus Days",
      "Expiry Date",
      "Days Left",
      "Status",
      "Welcome Status",
      "Reminder Date",
      "Referred By",
      "Notes",
    ];
    const rows = filteredMembers.map((m, idx) => {
      const st = getMemberExpiryStatus(m.expiryDate, data?.todayIst);
      const statusText =
        st.status === "expired"
          ? `Expired (${Math.abs(st.daysLeft)}d ago)`
          : st.status === "expiring_tomorrow"
            ? "Expiring Tomorrow"
            : st.daysLeft === 0
              ? "Expires Today"
              : `Active (${st.daysLeft}d left)`;
      return [
        idx + 1,
        m.name,
        `+${m.phone}`,
        m.batch,
        m.planName,
        m.amountPaid,
        m.paymentMode,
        m.startDate,
        m.bonusDays,
        m.expiryDate,
        st.daysLeft,
        statusText,
        m.welcomeSentAt ? "Sent" : "Pending",
        addDaysToDateString(m.expiryDate, -1),
        m.referredBy || "",
        m.notes || "",
      ]
        .map(escapeCsv)
        .join(",");
    });
    const csvContent = "\uFEFF" + [headers.map(escapeCsv).join(","), ...rows].join("\r\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `gym-town-members-${data?.todayIst || "sheet"}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("Excel (.csv) sheet downloaded!");
  }

  const refreshBot = useCallback(async () => {
    setBotLoading(true);
    try {
      const status = await getBotStatusFn();
      setBotStatus(status);
    } finally {
      setBotLoading(false);
    }
  }, []);

  const boot = useCallback(async () => {
    setAuthLoading(true);
    try {
      const auth = await checkAuthFn();
      setAuthenticated(auth.authenticated);
      setUsingDefaultPassword(auth.usingDefaultPassword);
      if (auth.authenticated) {
        await refreshDashboard();
      }
    } finally {
      setAuthLoading(false);
    }
  }, [refreshDashboard]);

  useEffect(() => {
    void boot();
  }, [boot]);

  useEffect(() => {
    if (!authenticated || tab !== "bot") return;
    void refreshBot();
    const id = setInterval(() => {
      void refreshBot();
    }, 3000);
    return () => clearInterval(id);
  }, [authenticated, tab, refreshBot]);

  const stats = useMemo(() => {
    if (!data) {
      return { total: 0, active: 0, expiringTomorrow: 0, expired: 0, revenue: 0 };
    }
    let active = 0;
    let expiringTomorrow = 0;
    let expired = 0;
    let revenue = 0;

    for (const m of data.members) {
      revenue += m.amountPaid || 0;
      const st = getMemberExpiryStatus(m.expiryDate, data.todayIst);
      if (st.status === "expired") {
        expired++;
      } else {
        active++;
        if (st.status === "expiring_tomorrow") expiringTomorrow++;
      }
    }

    return {
      total: data.members.length,
      active,
      expiringTomorrow,
      expired,
      revenue,
    };
  }, [data]);

  const filteredMembers = useMemo(() => {
    if (!data) return [];
    const q = search.trim().toLowerCase();
    return data.members.filter((m) => {
      const matchesSearch =
        !q ||
        m.name.toLowerCase().includes(q) ||
        m.phone.includes(q) ||
        m.planName.toLowerCase().includes(q) ||
        (m.referredBy ?? "").toLowerCase().includes(q);
      if (!matchesSearch) return false;

      const st = getMemberExpiryStatus(m.expiryDate, data.todayIst);
      if (filter === "all") return true;
      if (filter === "active") return st.status !== "expired";
      if (filter === "expired") return st.status === "expired";
      if (filter === "expiring_tomorrow") return st.status === "expiring_tomorrow";
      if (filter === "expiring_soon")
        return st.status === "expiring_tomorrow" || st.status === "expiring_soon";
      return true;
    });
  }, [data, search, filter]);

  const logsByMemberId = useMemo(() => {
    const map = new Map<string, MessageLog[]>();
    if (!data) return map;
    for (const log of data.logs) {
      if (!log.memberId) continue;
      const list = map.get(log.memberId) ?? [];
      list.push(log);
      map.set(log.memberId, list);
    }
    return map;
  }, [data]);

  async function copyQuickAddLink() {
    const url = `${window.location.origin}/admin/add`;
    await navigator.clipboard.writeText(url);
    setCopiedLink(true);
    showToast("Quick-Add link copied! Save or bookmark on phone.");
    setTimeout(() => setCopiedLink(false), 2500);
  }

  async function handleLogout() {
    await logoutOwnerFn();
    setAuthenticated(false);
    setData(null);
  }

  async function handleLogoutAllDevices() {
    if (!window.confirm("Log out ALL saved phones/devices everywhere? Every device will need password again.")) {
      return;
    }
    await logoutAllDevicesFn();
    setAuthenticated(false);
    setData(null);
  }

  async function handleDeleteMember(m: GymMember) {
    if (!window.confirm(`Delete member ${m.name}? This cannot be undone.`)) return;
    await deleteMemberFn({ data: { memberId: m.id } });
    showToast(`Deleted ${m.name}`);
    await refreshDashboard();
  }

  async function handleSendWa(m: GymMember, kind: "welcome" | "reminder") {
    const lockKey = `${m.id}:${kind}`;
    if (sendingWaLockRef.current.has(lockKey)) return;
    sendingWaLockRef.current.add(lockKey);
    setSendingWaIds((prev) => ({ ...prev, [m.id]: true }));
    try {
      const res = await sendMemberWhatsAppFn({ data: { memberId: m.id, kind } });
      const ok = res.log.status === "sent" || res.log.status === "queued";
      if (ok) {
        setSentWaIds((prev) => ({ ...prev, [m.id]: true }));
        setTimeout(() => {
          setSentWaIds((prev) => ({ ...prev, [m.id]: false }));
        }, 2200);
      }
      showToast(
        ok
          ? `WhatsApp ${kind} sent to ${m.name}`
          : `WhatsApp ${formatLogStatus(res.log.status)}: ${res.log.error || "WhatsApp not linked"}`,
      );
      await refreshDashboard();
    } finally {
      sendingWaLockRef.current.delete(lockKey);
      setSendingWaIds((prev) => ({ ...prev, [m.id]: false }));
    }
  }

  async function handleClearAllLogs() {
    if (clearingLogsLockRef.current || !data?.logs.length) return;
    if (!window.confirm("Clear ALL WhatsApp message history? Member records stay safe.")) return;
    clearingLogsLockRef.current = true;
    setClearingLogs(true);
    try {
      await clearMessageLogsFn({ data: {} });
      showToast("WhatsApp message history cleared!");
      await refreshDashboard();
    } finally {
      clearingLogsLockRef.current = false;
      setClearingLogs(false);
    }
  }

  async function handleDeletePlan(p: GymPlan) {
    if (!window.confirm(`Delete plan "${p.name}"?`)) return;
    await deletePlanFn({ data: { planId: p.id } });
    showToast(`Deleted plan ${p.name}`);
    await refreshDashboard();
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSavingSettings(true);
    try {
      await updateSettingsFn({
        data: {
          ownerWhatsapp: ownerWa.trim(),
          gymName: gymName.trim(),
          reminderDaysBefore: Math.max(1, Math.min(7, Number(reminderDays) || 1)),
          autoWelcomeEnabled: autoWelcome,
          autoReminderEnabled: autoReminder,
        },
      });
      showToast("Settings saved!");
      await refreshDashboard();
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleRunReminders(options: {
    daysAhead?: number;
    mode?: "exact" | "within";
    force?: boolean;
    dryRun?: boolean;
  }) {
    if (reminderRunning) return;
    setReminderRunning(true);
    try {
      const summary = await runReminderCheckNowFn({
        data: {
          daysAhead: options.daysAhead,
          mode: options.mode ?? "within",
          force: options.force ?? false,
          dryRun: options.dryRun ?? false,
          notifyOwner: true,
        },
      });
      setLastReminderRun(summary);
      if (summary.dryRun) {
        showToast(
          summary.expiringCount > 0
            ? `Found ${summary.expiringCount} member(s) due within ${summary.daysAhead}d!`
            : `No pending reminders found within ${summary.daysAhead}d.`,
        );
      } else {
        showToast(
          `Checked DB! Due: ${summary.expiringCount}, Sent: ${summary.memberRemindersSent}`,
        );
        await refreshDashboard();
      }
    } finally {
      setReminderRunning(false);
    }
  }

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#09090b] text-white flex items-center justify-center">
        <div className="flex items-center gap-2 text-sm text-zinc-400">
          <RefreshCw className="h-4 w-4 animate-spin text-primary" />
          <span>Loading Owner Dashboard...</span>
        </div>
      </div>
    );
  }

  if (!authenticated) {
    return (
      <OwnerLoginCard
        usingDefaultPassword={usingDefaultPassword}
        onSuccess={() => void boot()}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#09090b] text-white pb-20">
      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-full border border-primary/40 bg-[#121217] px-5 py-2.5 text-xs font-semibold text-white shadow-2xl">
          {toast}
        </div>
      )}

      {/* Top Sticky Owner Bar */}
      <header className="sticky top-0 z-40 border-b border-zinc-800/80 bg-[#09090b]/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 py-3.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <Link
              to="/"
              className="flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-orange-500 to-orange-600 font-display text-lg sm:text-xl text-white shadow-lg shadow-orange-500/20"
            >
              GT
            </Link>
            <div className="min-w-0">
              <h1 className="font-display text-xl sm:text-2xl leading-none text-white whitespace-nowrap">
                Gym Town <span className="hidden sm:inline text-orange-400">Admin</span>
              </h1>
              <p className="hidden sm:block text-[11px] text-zinc-400 mt-0.5">Member Management & Billing</p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={refreshing}
              onClick={() => void handleManualRefresh()}
              title="Refresh"
              className="flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-[#15151c] p-2 sm:px-3 sm:py-2 text-xs font-semibold text-zinc-200 hover:border-zinc-700 hover:bg-zinc-800 active:scale-95 transition-all disabled:opacity-60"
            >
              <RefreshCw className={`h-4 w-4 sm:h-3.5 sm:w-3.5 text-orange-400 ${refreshing ? "animate-spin" : ""}`} />
              <span className="hidden lg:inline">{refreshing ? "Refreshing..." : "Refresh"}</span>
            </button>

            <button
              type="button"
              onClick={() => void copyQuickAddLink()}
              title="Copy Quick-Add Link"
              className="flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-[#15151c] p-2 sm:px-3 sm:py-2 text-xs font-semibold text-zinc-200 hover:border-zinc-700 hover:bg-zinc-800 transition-colors"
            >
              {copiedLink ? <Check className="h-4 w-4 sm:h-3.5 sm:w-3.5 text-emerald-400" /> : <Copy className="h-4 w-4 sm:h-3.5 sm:w-3.5 text-orange-400" />}
              <span className="hidden md:inline">Copy Quick-Add</span>
            </button>

            <Link
              to="/admin/add"
              title="Open Quick-Entry Page"
              className="hidden sm:flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-[#15151c] px-3 py-2 text-xs font-semibold text-zinc-200 hover:border-zinc-700 hover:bg-zinc-800 transition-colors"
            >
              <ExternalLink className="h-3.5 w-3.5 text-orange-400" />
              <span>Quick Entry</span>
            </Link>

            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              className="flex items-center gap-1.5 rounded-xl bg-orange-500 hover:bg-orange-600 px-3.5 sm:px-4 py-2 text-xs font-bold uppercase tracking-wider text-white shadow-lg shadow-orange-500/20 transition-colors"
            >
              <Plus className="h-4 w-4" />
              <span>Add</span>
              <span className="hidden sm:inline">Member</span>
            </button>

            <button
              type="button"
              onClick={() => void handleLogout()}
              title="Lock this device"
              className="rounded-xl border border-zinc-800 bg-[#15151c] p-2 text-zinc-400 hover:border-rose-500/40 hover:text-rose-300 transition-colors"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 pt-6 space-y-6">
        {/* 4 Key Stats */}
        <section className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          <button
            type="button"
            onClick={() => {
              setTab("members");
              setFilter("all");
            }}
            className="group rounded-2xl border border-zinc-800/90 bg-gradient-to-b from-[#16161d] to-[#111116] p-4 sm:p-5 text-left hover:border-zinc-700 transition-all"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                Total Members
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-orange-500/10 text-orange-400">
                <Users className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-2 font-display text-4xl sm:text-5xl text-white">{stats.total}</p>
            <p className="mt-1 text-[11px] text-zinc-500">View all members →</p>
          </button>

          <button
            type="button"
            onClick={() => {
              setTab("members");
              setFilter("active");
            }}
            className="group rounded-2xl border border-zinc-800/90 bg-gradient-to-b from-[#16161d] to-[#111116] p-4 sm:p-5 text-left hover:border-emerald-500/30 transition-all"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                Active Plans
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-400">
                <UserCheck className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-2 font-display text-4xl sm:text-5xl text-emerald-400">{stats.active}</p>
            <p className="mt-1 text-[11px] text-zinc-500">Currently valid →</p>
          </button>

          <button
            type="button"
            onClick={() => {
              setTab("members");
              setFilter("expiring_tomorrow");
            }}
            className={`group rounded-2xl border p-4 sm:p-5 text-left transition-all ${
              stats.expiringTomorrow > 0
                ? "border-amber-500/40 bg-gradient-to-b from-amber-500/15 to-[#111116] hover:border-amber-400"
                : "border-zinc-800/90 bg-gradient-to-b from-[#16161d] to-[#111116] hover:border-zinc-700"
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-amber-300">
                Ending Today/Tmrw
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/15 text-amber-400">
                <AlertTriangle className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-2 font-display text-4xl sm:text-5xl text-amber-300">
              {stats.expiringTomorrow}
            </p>
            <p className="mt-1 text-[11px] text-amber-300/70">Tap to follow up →</p>
          </button>

          <div className="rounded-2xl border border-zinc-800/90 bg-gradient-to-b from-[#16161d] to-[#111116] p-4 sm:p-5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                Collected
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-orange-500/10 text-orange-400">
                <IndianRupee className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-2 font-display text-3xl sm:text-5xl text-orange-400 truncate">
              {formatInr(stats.revenue)}
            </p>
            <p className="mt-1 text-[11px] text-zinc-500">Total fees recorded</p>
          </div>
        </section>

        {/* Segmented Pill Tab Bar */}
        <div className="grid grid-cols-2 sm:inline-flex sm:w-auto gap-1.5 rounded-2xl border border-zinc-800/90 bg-[#111116] p-1.5">
          {[
            { id: "members" as const, label: `Members (${stats.total})`, short: `Members`, icon: Users },
            { id: "sheet" as const, label: `Excel Sheet`, short: `Excel Sheet`, icon: FileSpreadsheet },
            { id: "plans" as const, label: `Prices & Plans (${data?.plans.length ?? 0})`, short: `Prices`, icon: Tag },
            { id: "bot" as const, label: "WhatsApp & Logs", short: "WhatsApp", icon: QrCode },
          ].map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`flex items-center justify-center gap-1.5 sm:gap-2 rounded-xl px-2.5 sm:px-4 py-2.5 text-[11px] sm:text-xs font-bold uppercase tracking-wider transition-all ${
                  active
                    ? "bg-orange-500 text-white shadow-md shadow-orange-500/20"
                    : "text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.03]"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="hidden sm:inline">{t.label}</span>
                <span className="sm:hidden truncate">{t.short}</span>
              </button>
            );
          })}
        </div>

        {/* TAB 1: MEMBERS */}
        {tab === "members" && (
          <section className="space-y-4">
            {/* Search & Filter Row */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center justify-between">
              <div className="relative flex-1">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search member by name, phone or plan..."
                  className="w-full rounded-xl border border-zinc-800 bg-[#111116] pl-10 pr-4 py-2.5 text-sm text-zinc-100 placeholder-zinc-500 outline-none focus:border-orange-500"
                />
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
                {(
                  [
                    ["all", "All"],
                    ["expiring_tomorrow", "Ending Tmrw/Today"],
                    ["expiring_soon", "Expiring ≤5d"],
                    ["expired", "Expired"],
                    ["active", "Active"],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setFilter(key)}
                    className={`shrink-0 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                      filter === key
                        ? "border-orange-500 bg-orange-500/15 text-orange-300"
                        : "border-zinc-800 bg-[#111116] text-zinc-400 hover:text-zinc-200"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {filteredMembers.length === 0 ? (
              <div className="rounded-2xl border border-zinc-800 bg-[#111116] p-10 text-center space-y-3">
                <p className="font-display text-3xl text-zinc-200">No Members Found</p>
                <p className="text-sm text-zinc-500">
                  {data?.members.length === 0
                    ? "Tap '+ Add Member' to add your first customer and send an automatic Welcome WhatsApp!"
                    : "No members match the selected search or filter."}
                </p>
                <button
                  type="button"
                  onClick={() => setShowAddModal(true)}
                  className="inline-flex items-center gap-2 rounded-xl bg-orange-500 hover:bg-orange-600 px-6 py-3 font-display text-lg uppercase text-white transition-colors"
                >
                  <Plus className="h-4 w-4" />
                  <span>Add First Member</span>
                </button>
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {filteredMembers.map((m) => {
                  const st = getMemberExpiryStatus(m.expiryDate, data?.todayIst);
                  const initials = m.name
                    .split(/\s+/)
                    .slice(0, 2)
                    .map((w) => w[0]?.toUpperCase() || "")
                    .join("");

                  const badgeClass =
                    st.status === "expired"
                      ? "bg-rose-500/15 text-rose-300 border-rose-500/30"
                      : st.status === "expiring_tomorrow"
                        ? "bg-amber-500/20 text-amber-300 border-amber-500/40"
                        : st.status === "expiring_soon"
                          ? "bg-orange-500/15 text-orange-300 border-orange-500/30"
                          : "bg-emerald-500/15 text-emerald-300 border-emerald-500/30";

                  const badgeLabel =
                    st.daysLeft < 0
                      ? `Expired ${Math.abs(st.daysLeft)}d ago`
                      : st.daysLeft === 0
                        ? "Expires Today!"
                        : st.daysLeft === 1
                          ? "Expiring Tomorrow!"
                          : `${st.daysLeft}d left`;

                  return (
                    <div
                      key={m.id}
                      className="rounded-2xl border border-zinc-800/85 bg-gradient-to-b from-[#14141b] to-[#0f0f14] p-4 sm:p-5 flex flex-col justify-between gap-3.5 shadow-lg shadow-black/25 hover:border-zinc-700/90 transition-all"
                    >
                      {/* Top Header: Identity + Expiry Badge + Edit/Delete */}
                      <div className="flex items-start justify-between gap-2.5">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-orange-500/30 bg-orange-500/10 font-display text-xl text-orange-400">
                            {initials || "GT"}
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <h3 className="font-display text-xl sm:text-2xl leading-none text-white truncate">
                                {m.name}
                              </h3>
                              <span className="rounded-md border border-zinc-800 bg-[#1a1a22] px-2 py-0.5 text-[10px] font-semibold text-zinc-300">
                                {m.batch}
                              </span>
                            </div>
                            <a
                              href={`tel:+${m.phone}`}
                              className="mt-1 inline-flex items-center gap-1 text-xs text-zinc-400 hover:text-orange-400 transition-colors"
                            >
                              <Phone className="h-3 w-3" /> +{m.phone}
                            </a>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className={`rounded-full border px-2.5 py-1 text-[11px] font-bold ${badgeClass}`}>
                            {badgeLabel}
                          </span>
                          <button
                            type="button"
                            onClick={() => setEditTarget(m)}
                            title="Edit Member"
                            className="rounded-lg border border-zinc-800 bg-[#18181f] p-1.5 text-zinc-400 hover:border-orange-500/50 hover:text-white active:scale-95 transition-all"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteMember(m)}
                            title="Delete Member"
                            className="rounded-lg border border-zinc-800 bg-[#18181f] p-1.5 text-zinc-400 hover:border-rose-500/40 hover:text-rose-400 active:scale-95 transition-all"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Plan / Join / Expiry Strip */}
                      <div className="grid grid-cols-3 divide-x divide-zinc-800/80 rounded-xl border border-zinc-800/80 bg-[#0b0b10] p-3 text-xs">
                        <div className="pr-2 min-w-0">
                          <p className="text-[10px] uppercase tracking-wider text-zinc-500">Plan & Fee</p>
                          <p className="mt-0.5 font-semibold text-zinc-100 truncate">{m.planName}</p>
                          <p className="text-orange-400 font-bold">{formatInr(m.amountPaid)}</p>
                        </div>
                        <div className="px-2.5 min-w-0">
                          <p className="text-[10px] uppercase tracking-wider text-zinc-500">Joined</p>
                          <p className="mt-0.5 font-medium text-zinc-200">{formatDisplayDate(m.startDate)}</p>
                          {m.bonusDays > 0 && (
                            <p className="text-[10px] text-emerald-400 font-semibold">+{m.bonusDays}d bonus</p>
                          )}
                        </div>
                        <div className="pl-2.5 min-w-0">
                          <p className="text-[10px] uppercase tracking-wider text-zinc-500">Expires On</p>
                          <p className="mt-0.5 font-semibold text-white">{formatDisplayDate(m.expiryDate)}</p>
                          <p className="text-[10px] text-zinc-500 truncate">
                            Alert: {formatDisplayDate(addDaysToDateString(m.expiryDate, -1))}
                          </p>
                        </div>
                      </div>

                      {/* Per-Member WhatsApp Automation Status */}
                      {(() => {
                        const memberLogs = logsByMemberId.get(m.id) ?? [];
                        const hasSentWelcome =
                          Boolean(m.welcomeSentAt) ||
                          memberLogs.some((l) => l.type === "welcome" && (l.status === "sent" || l.status === "queued"));
                        const hasSentReminder =
                          m.reminderSentForExpiry === m.expiryDate ||
                          memberLogs.some(
                            (l) => l.type === "expiry_reminder" && (l.status === "sent" || l.status === "queued"),
                          );
                        const lastLog = memberLogs[0];

                        return (
                          <div className="space-y-1.5">
                            <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-semibold">
                              <span
                                className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 ${
                                  hasSentWelcome
                                    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                                    : "border-zinc-800 bg-[#18181f] text-zinc-400"
                                }`}
                              >
                                {hasSentWelcome ? <CheckCircle2 className="h-3 w-3" /> : <Clock className="h-3 w-3" />}
                                {hasSentWelcome ? "Welcome Sent" : "Welcome Pending"}
                              </span>

                              <span
                                className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 ${
                                  hasSentReminder
                                    ? "border-sky-500/30 bg-sky-500/10 text-sky-300"
                                    : "border-zinc-800 bg-[#18181f] text-zinc-400"
                                }`}
                              >
                                {hasSentReminder ? <CheckCircle2 className="h-3 w-3" /> : <Clock className="h-3 w-3" />}
                                {hasSentReminder
                                  ? "Reminder Sent"
                                  : `Auto-Remind: ${formatDisplayDate(addDaysToDateString(m.expiryDate, -1))}`}
                              </span>

                              {m.lastRenewedAt && (
                                <span className="inline-flex items-center gap-1 rounded-full border border-orange-500/30 bg-orange-500/10 px-2 py-0.5 text-orange-300">
                                  <CheckCircle2 className="h-3 w-3" /> Renewed
                                </span>
                              )}
                            </div>

                            {lastLog && (
                              <p className="text-[11px] text-zinc-500 truncate">
                                Last Message:{" "}
                                <span className="text-zinc-300 font-medium">{formatLogType(lastLog.type)}</span> ·{" "}
                                <span
                                  className={
                                    lastLog.status === "sent" || lastLog.status === "queued"
                                      ? "text-emerald-400"
                                      : "text-amber-300"
                                  }
                                >
                                  {formatLogStatus(lastLog.status)}
                                </span>{" "}
                                · {new Date(lastLog.createdAt).toLocaleString("en-IN")}
                              </p>
                            )}
                          </div>
                        );
                      })()}

                      {(m.referredBy || m.notes) && (
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-400">
                          {m.referredBy && (
                            <span>
                              Ref: <strong className="text-zinc-200 font-medium">{m.referredBy}</strong>
                            </span>
                          )}
                          {m.notes && <span className="italic">Note: {m.notes}</span>}
                        </div>
                      )}

                      {/* Balanced 4-Button Action Bar */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2.5 border-t border-zinc-800/70">
                        <button
                          type="button"
                          onClick={() => setRenewTarget(m)}
                          className="flex items-center justify-center gap-1.5 rounded-xl bg-orange-500/15 border border-orange-500/35 px-2.5 py-2 text-xs font-bold text-orange-300 hover:bg-orange-500 hover:text-white active:scale-95 transition-all"
                        >
                          <RefreshCw className="h-3.5 w-3.5 shrink-0" />
                          <span>Renew</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setBonusTarget(m)}
                          className="flex items-center justify-center gap-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 px-2.5 py-2 text-xs font-bold text-emerald-300 hover:bg-emerald-500/20 active:scale-95 transition-all"
                        >
                          <Gift className="h-3.5 w-3.5 shrink-0" />
                          <span>+Bonus</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setHistoryTarget(m)}
                          className="flex items-center justify-center gap-1.5 rounded-xl border border-zinc-800 bg-[#18181f] px-2.5 py-2 text-xs font-semibold text-zinc-200 hover:border-orange-500/50 hover:text-white active:scale-95 transition-all"
                        >
                          <History className="h-3.5 w-3.5 shrink-0 text-orange-400" />
                          <span>History ({(logsByMemberId.get(m.id) ?? []).length})</span>
                        </button>

                        <button
                          type="button"
                          disabled={Boolean(sendingWaIds[m.id])}
                          onClick={() => void handleSendWa(m, st.daysLeft <= 2 ? "reminder" : "welcome")}
                          className={`flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-semibold transition-all active:scale-95 disabled:cursor-not-allowed ${
                            sendingWaIds[m.id]
                              ? "border-orange-500/50 bg-orange-500/15 text-orange-300 opacity-85"
                              : sentWaIds[m.id]
                                ? "animate-click-pop border-emerald-500/50 bg-emerald-500/15 text-emerald-300"
                                : "border-zinc-800 bg-[#18181f] text-zinc-200 hover:border-emerald-500/50 hover:text-emerald-300"
                          }`}
                        >
                          {sendingWaIds[m.id] ? (
                            <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-orange-400" />
                          ) : sentWaIds[m.id] ? (
                            <Check className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                          ) : (
                            <MessageCircle className="h-3.5 w-3.5 shrink-0" />
                          )}
                          <span>
                            {sendingWaIds[m.id]
                              ? "Sending..."
                              : sentWaIds[m.id]
                                ? "Sent!"
                                : st.daysLeft <= 2
                                  ? "Reminder"
                                  : "Welcome"}
                          </span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* TAB 2: EXCEL SHEET (SPREADSHEET DATA RECORD VIEW) */}
        {tab === "sheet" && (
          <section className="space-y-4">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center justify-between">
              <div className="relative flex-1">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filter sheet by name, phone, plan or referral..."
                  className="w-full rounded-xl border border-zinc-800 bg-[#111116] pl-10 pr-4 py-2.5 text-sm text-zinc-100 placeholder-zinc-500 outline-none focus:border-orange-500"
                />
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    ["all", `All (${stats.total})`],
                    ["active", `Active (${stats.active})`],
                    ["expiring_tomorrow", `Tmrw/Today (${stats.expiringTomorrow})`],
                    ["expiring_soon", "Expiring ≤5d"],
                    ["expired", `Expired (${stats.expired})`],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setFilter(key)}
                    className={`shrink-0 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                      filter === key
                        ? "border-orange-500 bg-orange-500/15 text-orange-300"
                        : "border-zinc-800 bg-[#111116] text-zinc-400 hover:text-zinc-200"
                    }`}
                  >
                    {label}
                  </button>
                ))}

                <button
                  type="button"
                  disabled={refreshing}
                  onClick={() => void handleManualRefresh()}
                  className="flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-[#18181f] px-3 py-2 text-xs font-semibold text-zinc-200 hover:border-zinc-700 active:scale-95 transition-all disabled:opacity-60"
                >
                  <RefreshCw className={`h-3.5 w-3.5 text-orange-400 ${refreshing ? "animate-spin" : ""}`} />
                  <span>Refresh</span>
                </button>

                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="flex items-center gap-1.5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3 py-2 text-xs font-bold text-emerald-300 hover:bg-emerald-500/20 active:scale-95 transition-all"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Export Excel</span>
                </button>
              </div>
            </div>

            {filteredMembers.length === 0 ? (
              <div className="rounded-2xl border border-zinc-800 bg-[#111116] p-10 text-center space-y-3">
                <p className="font-display text-3xl text-zinc-200">No Records Match</p>
                <p className="text-sm text-zinc-500">
                  Change filter or tap Add Member to add a new customer row.
                </p>
              </div>
            ) : (
              <div className="overflow-hidden rounded-2xl border border-zinc-800 bg-[#0d0d12] shadow-xl">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[1080px] border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-zinc-800 bg-[#171720] text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                        <th className="border-r border-zinc-800/80 px-3 py-3 w-10 text-center">#</th>
                        <th className="border-r border-zinc-800/80 px-3.5 py-3">Member Name</th>
                        <th className="border-r border-zinc-800/80 px-3.5 py-3">WhatsApp</th>
                        <th className="border-r border-zinc-800/80 px-3 py-3">Batch</th>
                        <th className="border-r border-zinc-800/80 px-3.5 py-3">Plan</th>
                        <th className="border-r border-zinc-800/80 px-3 py-3 text-right">Fees</th>
                        <th className="border-r border-zinc-800/80 px-3 py-3">Joined</th>
                        <th className="border-r border-zinc-800/80 px-3 py-3 text-center">Bonus</th>
                        <th className="border-r border-zinc-800/80 px-3 py-3">Expiry Date</th>
                        <th className="border-r border-zinc-800/80 px-3 py-3">Status</th>
                        <th className="border-r border-zinc-800/80 px-3 py-3">WhatsApp Msg</th>
                        <th className="border-r border-zinc-800/80 px-3 py-3">Referred By</th>
                        <th className="px-3.5 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-800/80 tabular-nums">
                      {filteredMembers.map((m, idx) => {
                        const st = getMemberExpiryStatus(m.expiryDate, data?.todayIst);
                        const memberLogs = logsByMemberId.get(m.id) ?? [];
                        const hasSentWelcome =
                          Boolean(m.welcomeSentAt) ||
                          memberLogs.some(
                            (l) => l.type === "welcome" && (l.status === "sent" || l.status === "queued"),
                          );
                        const statusBadge =
                          st.status === "expired"
                            ? "bg-rose-500/15 text-rose-300 border-rose-500/30"
                            : st.status === "expiring_tomorrow"
                              ? "bg-amber-500/20 text-amber-300 border-amber-500/40"
                              : st.status === "expiring_soon"
                                ? "bg-orange-500/15 text-orange-300 border-orange-500/30"
                                : "bg-emerald-500/15 text-emerald-300 border-emerald-500/30";
                        const statusText =
                          st.daysLeft < 0
                            ? `Expired (${Math.abs(st.daysLeft)}d)`
                            : st.daysLeft === 0
                              ? "Expires Today"
                              : st.daysLeft === 1
                                ? "Tomorrow (1d)"
                                : `Active (${st.daysLeft}d)`;

                        return (
                          <tr
                            key={m.id}
                            className="even:bg-[#111118] hover:bg-orange-500/[0.06] transition-colors"
                          >
                            <td className="border-r border-zinc-800/70 px-3 py-2.5 text-center text-zinc-500 font-semibold">
                              {idx + 1}
                            </td>
                            <td className="border-r border-zinc-800/70 px-3.5 py-2.5 font-semibold text-white whitespace-nowrap">
                              {m.name}
                            </td>
                            <td className="border-r border-zinc-800/70 px-3.5 py-2.5 whitespace-nowrap">
                              <a href={`tel:+${m.phone}`} className="text-zinc-300 hover:text-orange-400">
                                +{m.phone}
                              </a>
                            </td>
                            <td className="border-r border-zinc-800/70 px-3 py-2.5 text-zinc-300 whitespace-nowrap">
                              {m.batch}
                            </td>
                            <td className="border-r border-zinc-800/70 px-3.5 py-2.5 font-medium text-zinc-200 whitespace-nowrap">
                              {m.planName}
                            </td>
                            <td className="border-r border-zinc-800/70 px-3 py-2.5 text-right whitespace-nowrap">
                              <span className="font-bold text-orange-400">{formatInr(m.amountPaid)}</span>
                              <span className="ml-1 text-[10px] text-zinc-500">({m.paymentMode})</span>
                            </td>
                            <td className="border-r border-zinc-800/70 px-3 py-2.5 text-zinc-300 whitespace-nowrap">
                              {formatDisplayDate(m.startDate)}
                            </td>
                            <td className="border-r border-zinc-800/70 px-3 py-2.5 text-center whitespace-nowrap">
                              {m.bonusDays > 0 ? (
                                <span className="text-emerald-400 font-semibold">+{m.bonusDays}d</span>
                              ) : (
                                <span className="text-zinc-600">—</span>
                              )}
                            </td>
                            <td className="border-r border-zinc-800/70 px-3 py-2.5 font-semibold text-white whitespace-nowrap">
                              {formatDisplayDate(m.expiryDate)}
                            </td>
                            <td className="border-r border-zinc-800/70 px-3 py-2.5 whitespace-nowrap">
                              <span className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-bold ${statusBadge}`}>
                                {statusText}
                              </span>
                            </td>
                            <td className="border-r border-zinc-800/70 px-3 py-2.5 whitespace-nowrap">
                              <span
                                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                  hasSentWelcome
                                    ? "bg-emerald-500/15 text-emerald-300"
                                    : "bg-zinc-800 text-zinc-400"
                                }`}
                              >
                                {hasSentWelcome ? "Welcome Sent" : "Pending"}
                              </span>
                            </td>
                            <td className="border-r border-zinc-800/70 px-3 py-2.5 text-zinc-300 max-w-[140px] truncate">
                              {m.referredBy || <span className="text-zinc-600">—</span>}
                            </td>
                            <td className="px-3 py-2 whitespace-nowrap">
                              <div className="flex items-center justify-end gap-1">
                                <button
                                  type="button"
                                  onClick={() => setRenewTarget(m)}
                                  title="Renew"
                                  className="rounded-lg border border-orange-500/35 bg-orange-500/15 px-2 py-1 text-[10px] font-bold text-orange-300 hover:bg-orange-500 hover:text-white active:scale-95 transition-all"
                                >
                                  Renew
                                </button>
                                <button
                                  type="button"
                                  disabled={Boolean(sendingWaIds[m.id])}
                                  onClick={() => void handleSendWa(m, st.daysLeft <= 2 ? "reminder" : "welcome")}
                                  title="Send WhatsApp"
                                  className="rounded-lg border border-zinc-800 bg-[#18181f] p-1.5 text-zinc-300 hover:border-emerald-500/50 hover:text-emerald-300 active:scale-95 transition-all disabled:opacity-50"
                                >
                                  {sendingWaIds[m.id] ? (
                                    <Loader2 className="h-3 w-3 animate-spin text-orange-400" />
                                  ) : (
                                    <MessageCircle className="h-3 w-3" />
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setHistoryTarget(m)}
                                  title="History"
                                  className="rounded-lg border border-zinc-800 bg-[#18181f] p-1.5 text-zinc-300 hover:border-orange-500/50 hover:text-white active:scale-95 transition-all"
                                >
                                  <History className="h-3 w-3 text-orange-400" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditTarget(m)}
                                  title="Edit"
                                  className="rounded-lg border border-zinc-800 bg-[#18181f] p-1.5 text-zinc-300 hover:border-orange-500/50 hover:text-white active:scale-95 transition-all"
                                >
                                  <Edit3 className="h-3 w-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleDeleteMember(m)}
                                  title="Delete"
                                  className="rounded-lg border border-zinc-800 bg-[#18181f] p-1.5 text-zinc-400 hover:border-rose-500/40 hover:text-rose-400 active:scale-95 transition-all"
                                >
                                  <Trash2 className="h-3 w-3" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                    <tfoot>
                      <tr className="border-t border-zinc-800 bg-[#171720] text-xs font-bold text-zinc-200 tabular-nums">
                        <td colSpan={5} className="border-r border-zinc-800/80 px-3.5 py-3">
                          Total Shown: {filteredMembers.length} Members (Active: {stats.active} · Expired: {stats.expired})
                        </td>
                        <td className="border-r border-zinc-800/80 px-3 py-3 text-right text-orange-400">
                          {formatInr(filteredMembers.reduce((sum, m) => sum + (m.amountPaid || 0), 0))}
                        </td>
                        <td colSpan={7} className="px-3.5 py-3 text-[11px] font-normal text-zinc-400">
                          Click Export Excel to download as spreadsheet (.csv)
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
            )}
          </section>
        )}

        {/* TAB 2: PLANS & PRICES */}
        {tab === "plans" && (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-3xl text-white">Membership Plans & Bonus Offers</h2>
                <p className="text-xs text-zinc-400">
                  Changes saved here automatically update the public Pricing page & Quick Add form.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPlanModal({ open: true, plan: null })}
                className="flex items-center gap-1.5 rounded-xl bg-orange-500 hover:bg-orange-600 px-5 py-2.5 font-display text-lg uppercase text-white transition-colors"
              >
                <Plus className="h-4 w-4" />
                <span>New Plan</span>
              </button>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {data?.plans.map((p) => (
                <div
                  key={p.id}
                  className={`rounded-2xl border p-5 flex flex-col justify-between gap-4 transition-all ${
                    p.hot
                      ? "border-orange-500/60 bg-gradient-to-b from-orange-500/[0.08] to-[#111116]"
                      : "border-zinc-800/90 bg-[#111116] hover:border-zinc-700"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-display text-2xl text-white">{p.name}</h3>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${
                          p.active
                            ? "border-emerald-500/30 bg-emerald-500/15 text-emerald-300"
                            : "border-zinc-700 bg-zinc-800 text-zinc-400"
                        }`}
                      >
                        {p.active ? "Live" : "Hidden"}
                      </span>
                    </div>
                    <p className="mt-2 font-display text-4xl text-orange-400">
                      {formatInr(p.price)}
                      <span className="font-sans text-xs text-zinc-400">{p.perLabel}</span>
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px]">
                      <span className="rounded-md border border-zinc-800 bg-[#18181f] px-2 py-0.5 text-zinc-300">
                        {p.durationMonths ? `${p.durationMonths} Month(s)` : `${p.durationDays} Days`}
                      </span>
                      {p.bonusDays > 0 && (
                        <span className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-semibold text-emerald-300">
                          +{p.bonusDays}d bonus
                        </span>
                      )}
                    </div>
                    <p className="mt-2.5 text-xs text-zinc-400 leading-relaxed">{p.description}</p>
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setPlanModal({ open: true, plan: p })}
                      className="flex-1 rounded-xl border border-zinc-700 bg-[#18181f] py-2.5 text-xs font-bold text-zinc-100 hover:border-orange-500 hover:text-white transition-colors"
                    >
                      Edit Price / Bonus
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeletePlan(p)}
                      className="rounded-xl border border-zinc-800 bg-[#18181f] p-2.5 text-zinc-400 hover:border-rose-500/40 hover:text-rose-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* TAB 3: WHATSAPP BOT & REMINDERS */}
        {tab === "bot" && (
          <section className="grid gap-6 lg:grid-cols-2">
            {/* Left Column: Baileys Bot QR & Connection */}
            <div className="space-y-6">
              <div className="rounded-2xl border border-zinc-800/90 bg-[#111116] p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-orange-400">
                      Automated Messaging
                    </p>
                    <h3 className="font-display text-2xl text-white">WhatsApp Connection</h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => void refreshBot()}
                    className="rounded-xl border border-zinc-800 bg-[#18181f] px-3 py-1.5 text-xs text-zinc-300 hover:border-orange-500 flex items-center gap-1.5"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${botLoading ? "animate-spin" : ""}`} />
                    Refresh
                  </button>
                </div>

                {botStatus === null ? (
                  <div className="rounded-xl border border-zinc-800 bg-[#0c0c10] p-4 text-xs text-zinc-400 flex items-center gap-2">
                    <RefreshCw className="h-4 w-4 animate-spin text-orange-400" />
                    <span>Checking WhatsApp connection...</span>
                  </div>
                ) : !botStatus.configured ? (
                  <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-200 space-y-1.5">
                    <p className="font-bold flex items-center gap-1.5">
                      <WifiOff className="h-4 w-4" /> WhatsApp Service Unavailable
                    </p>
                    <p>
                      Automated WhatsApp messaging is not active right now. Please contact support or try refreshing shortly.
                    </p>
                  </div>
                ) : botStatus.connected ? (
                  <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-2 text-sm font-bold text-emerald-300">
                        <Wifi className="h-4 w-4" /> WhatsApp Connected!
                      </span>
                      <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
                        Active
                      </span>
                    </div>
                    {botStatus.phoneNumber && (
                      <p className="text-xs text-zinc-300">
                        Messages are sent from: <strong>+{botStatus.phoneNumber}</strong>
                      </p>
                    )}
                    <button
                      type="button"
                      onClick={async () => {
                        if (!window.confirm("Disconnect current WhatsApp number and link a new one?")) return;
                        setPairingCode(null);
                        await logoutBotFn();
                        await refreshBot();
                      }}
                      className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/20"
                    >
                      Disconnect / Switch Sender Number
                    </button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {/* Option A: Link via Phone Number (8-Digit Code - Works on Single Mobile!) */}
                    <div className="rounded-xl border border-zinc-800 bg-[#0c0c10] p-4 space-y-3">
                      <div>
                        <p className="text-xs font-bold text-white">
                          Option 1: Link with Mobile Number (No 2nd Phone Needed!)
                        </p>
                        <p className="text-[11px] text-zinc-400 mt-0.5">
                          Enter the gym WhatsApp number to get an 8-digit pairing code directly here.
                        </p>
                      </div>

                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="tel"
                          inputMode="numeric"
                          value={pairPhone}
                          onChange={(e) => setPairPhone(e.target.value)}
                          placeholder="10-digit WhatsApp e.g. 9876543210"
                          className="flex-1 rounded-xl border border-zinc-800 bg-[#18181f] px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 outline-none focus:border-orange-500"
                        />
                        <button
                          type="button"
                          disabled={pairLoading || !pairPhone.trim()}
                          onClick={async () => {
                            setPairLoading(true);
                            setPairError("");
                            try {
                              const res = await requestBotPairingCodeFn({
                                data: { phone: pairPhone.trim(), alsoSetOwnerAlert },
                              });
                              if (res.ok && res.pairingCode) {
                                setPairingCode(res.pairingCode);
                                if (alsoSetOwnerAlert) void refreshDashboard();
                              } else {
                                setPairError(res.error || "Could not generate code");
                              }
                            } finally {
                              setPairLoading(false);
                            }
                          }}
                          className="shrink-0 rounded-xl bg-orange-500 hover:bg-orange-600 px-4 py-2.5 text-xs font-bold uppercase text-white disabled:opacity-50"
                        >
                          {pairLoading ? "Generating..." : "Get 8-Digit Code"}
                        </button>
                      </div>

                      <label className="flex items-center gap-2 text-[11px] text-zinc-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={alsoSetOwnerAlert}
                          onChange={(e) => setAlsoSetOwnerAlert(e.target.checked)}
                          className="accent-orange-500"
                        />
                        Also set this number for Owner Daily Expiry Alerts
                      </label>

                      {pairError && <p className="text-xs text-rose-400">{pairError}</p>}

                      {(pairingCode || botStatus.pairingCode) && (
                        <div className="rounded-xl border border-orange-500/40 bg-orange-500/10 p-4 text-center space-y-2">
                          <p className="text-[11px] text-zinc-200">
                            Open WhatsApp → <strong>Linked Devices → Link a Device → Link with phone number instead</strong> & enter:
                          </p>
                          <p className="font-mono text-3xl font-bold tracking-[0.2em] text-orange-300">
                            {pairingCode || botStatus.pairingCode}
                          </p>
                        </div>
                      )}
                    </div>

                    {/* Option B: Scan QR Code */}
                    {botStatus.qrDataUrl ? (
                      <div className="rounded-xl border border-zinc-800 bg-[#0c0c10] p-5 text-center space-y-3">
                        <p className="text-xs font-semibold text-zinc-200">
                          Option 2: Scan QR Code (Linked Devices → Link a Device)
                        </p>
                        <img
                          src={botStatus.qrDataUrl}
                          alt="WhatsApp Link QR Code"
                          className="mx-auto h-52 w-52 rounded-xl bg-white p-2"
                        />
                        <p className="text-[11px] text-zinc-400">QR auto-refreshes automatically.</p>
                      </div>
                    ) : (
                      <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-xs text-rose-200 space-y-1.5">
                        <p className="font-bold flex items-center gap-1.5">
                          <WifiOff className="h-4 w-4" /> Bot Unreachable / Initializing
                        </p>
                        <p>{botStatus.error || "Waiting for WhatsApp bot socket..."}</p>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Owner Settings & Manual Trigger */}
              <form
                onSubmit={handleSaveSettings}
                className="rounded-2xl border border-zinc-800/90 bg-[#111116] p-5 sm:p-6 space-y-5"
              >
                <div className="flex items-center gap-2">
                  <Settings className="h-4 w-4 text-orange-400" />
                  <h3 className="font-display text-2xl text-white">Reminder & Settings</h3>
                </div>

                <div className="space-y-3.5">
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-zinc-400">
                      Owner WhatsApp
                    </label>
                    <input
                      value={ownerWa}
                      onChange={(e) => setOwnerWa(e.target.value)}
                      placeholder="919876543210"
                      required
                      className="w-full rounded-xl border border-zinc-800 bg-[#18181f] px-3.5 py-2.5 text-sm text-white outline-none focus:border-orange-500"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-zinc-400">Gym Name</label>
                      <input
                        value={gymName}
                        onChange={(e) => setGymName(e.target.value)}
                        required
                        className="w-full rounded-xl border border-zinc-800 bg-[#18181f] px-3.5 py-2.5 text-sm text-white outline-none focus:border-orange-500"
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-zinc-400">Remind Before (Days)</label>
                      <input
                        type="number"
                        min={1}
                        max={7}
                        value={reminderDays}
                        onChange={(e) => setReminderDays(e.target.value)}
                        className="w-full rounded-xl border border-zinc-800 bg-[#18181f] px-3.5 py-2.5 text-sm text-white outline-none focus:border-orange-500"
                      />
                    </div>
                  </div>
                </div>

                <div className="space-y-3 pt-1 text-xs text-zinc-300">
                  <label className="flex items-center gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={autoWelcome}
                      onChange={(e) => setAutoWelcome(e.target.checked)}
                      className="h-4 w-4 accent-[#ff5500]"
                    />
                    <span>Auto Welcome on Join</span>
                  </label>
                  <label className="flex items-center gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={autoReminder}
                      onChange={(e) => setAutoReminder(e.target.checked)}
                      className="h-4 w-4 accent-[#ff5500]"
                    />
                    <span>Auto Daily Reminder (9 AM)</span>
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <button
                    type="submit"
                    disabled={savingSettings}
                    className="rounded-xl bg-orange-500 hover:bg-orange-600 px-5 py-3 font-display text-lg uppercase text-white transition-all active:scale-95"
                  >
                    {savingSettings ? "Saving..." : "Save Settings"}
                  </button>

                  <button
                    type="button"
                    disabled={reminderRunning}
                    onClick={() =>
                      void handleRunReminders({
                        daysAhead: Math.max(1, Number(reminderDays) || 1),
                        mode: "exact",
                        force: false,
                        dryRun: false,
                      })
                    }
                    className="flex items-center justify-center gap-2 rounded-xl border border-zinc-700 bg-[#18181f] px-4 py-3 text-xs font-bold text-zinc-200 hover:border-orange-500 active:scale-95 transition-all disabled:opacity-60"
                  >
                    <Send className={`h-3.5 w-3.5 text-orange-400 ${reminderRunning ? "animate-pulse" : ""}`} />
                    <span>{reminderRunning ? "Checking..." : "Test 1-Day Auto"}</span>
                  </button>
                </div>

                {/* Advance Manual Multi-Day Reminder Engine */}
                <div className="rounded-2xl border border-zinc-800 bg-[#0c0c10] p-4 sm:p-5 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold uppercase tracking-wider text-orange-400">
                      Manual Reminder
                    </p>
                    <span className="text-[11px] text-zinc-500">By expiry window</span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {[1, 3, 5, 7].map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setManualRemindDays(String(d))}
                        className={`rounded-xl border py-2 text-xs font-bold transition-all active:scale-95 ${
                          Number(manualRemindDays) === d
                            ? "border-orange-500 bg-orange-500/20 text-orange-300"
                            : "border-zinc-800 bg-[#16161d] text-zinc-400 hover:text-zinc-200"
                        }`}
                      >
                        {d === 1 ? "1 Day" : `${d} Days`}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center justify-between gap-3 rounded-xl border border-zinc-800/80 bg-[#14141c] px-3.5 py-2.5">
                    <span className="text-xs text-zinc-400">Custom Days</span>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min={0}
                        max={30}
                        value={manualRemindDays}
                        onChange={(e) => setManualRemindDays(e.target.value)}
                        className="w-16 rounded-lg border border-zinc-700 bg-[#18181f] px-2.5 py-1 text-center text-xs font-semibold text-white outline-none focus:border-orange-500"
                      />
                      <span className="text-xs text-zinc-500">days</span>
                    </div>
                  </div>

                  <label className="flex items-center gap-2.5 text-xs text-zinc-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={manualRemindForce}
                      onChange={(e) => setManualRemindForce(e.target.checked)}
                      className="h-4 w-4 accent-[#ff5500]"
                    />
                    <span>Include already reminded</span>
                  </label>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                    <button
                      type="button"
                      disabled={reminderRunning}
                      onClick={() =>
                        void handleRunReminders({
                          daysAhead: Math.max(0, Math.min(30, Number(manualRemindDays) || 0)),
                          mode: "within",
                          force: manualRemindForce,
                          dryRun: true,
                        })
                      }
                      className="flex items-center justify-center gap-2 rounded-xl border border-zinc-700 bg-[#18181f] px-4 py-2.5 text-xs font-semibold text-zinc-200 hover:border-orange-500 active:scale-95 transition-all disabled:opacity-60"
                    >
                      <Search className="h-3.5 w-3.5 text-orange-400" />
                      <span>Preview Due</span>
                    </button>

                    <button
                      type="button"
                      disabled={reminderRunning}
                      onClick={() =>
                        void handleRunReminders({
                          daysAhead: Math.max(0, Math.min(30, Number(manualRemindDays) || 0)),
                          mode: "within",
                          force: manualRemindForce,
                          dryRun: false,
                        })
                      }
                      className="flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2.5 text-xs font-bold text-white active:scale-95 transition-all disabled:opacity-60"
                    >
                      {reminderRunning ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Send className="h-3.5 w-3.5" />
                      )}
                      <span>
                        {reminderRunning
                          ? "Sending..."
                          : `Send (≤${Math.max(0, Math.min(30, Number(manualRemindDays) || 0))}d)`}
                      </span>
                    </button>
                  </div>
                </div>

                {lastReminderRun && (
                  <div className="rounded-xl border border-zinc-800 bg-[#0c0c10] p-3.5 text-xs text-zinc-300 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-white">
                        {lastReminderRun.dryRun ? "Database Preview" : "Reminder Run Result"} (
                        {lastReminderRun.mode === "exact"
                          ? `Exact ${lastReminderRun.daysAhead}d`
                          : `Within ≤${lastReminderRun.daysAhead}d`}
                        )
                      </span>
                      <span className="text-[11px] text-zinc-400">
                        Target till: <strong>{formatDisplayDate(lastReminderRun.targetExpiryDate)}</strong>
                      </span>
                    </div>
                    <p className="text-[11px]">
                      Due: <strong>{lastReminderRun.expiringCount}</strong> · Sent:{" "}
                      <strong className="text-emerald-400">{lastReminderRun.memberRemindersSent}</strong> · Skipped:{" "}
                      <strong className="text-zinc-400">{lastReminderRun.alreadyRemindedSkipped}</strong> · Owner Alert:{" "}
                      <strong>{lastReminderRun.ownerAlertSent ? "Yes" : "No"}</strong>
                    </p>
                    {lastReminderRun.details.length > 0 && (
                      <div className="max-h-40 overflow-y-auto space-y-1.5 pt-1 border-t border-zinc-800/80">
                        {lastReminderRun.details.map((d) => (
                          <div
                            key={d.memberId}
                            className="flex items-center justify-between gap-2 rounded-lg bg-[#14141c] px-2.5 py-1.5 text-[11px]"
                          >
                            <div className="min-w-0 truncate">
                              <strong className="text-white">{d.name}</strong>{" "}
                              <span className="text-zinc-400">
                                ({d.planName} · {d.daysLeft === 0 ? "Today" : d.daysLeft === 1 ? "Tomorrow" : `${d.daysLeft}d left`})
                              </span>
                            </div>
                            <span
                              className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                                d.status === "sent" || d.status === "queued"
                                  ? "bg-emerald-500/15 text-emerald-300"
                                  : d.status === "due"
                                    ? "bg-amber-500/15 text-amber-300"
                                    : d.status === "already_reminded"
                                      ? "bg-zinc-800 text-zinc-400"
                                      : "bg-rose-500/15 text-rose-300"
                              }`}
                            >
                              {d.status === "due"
                                ? "Ready"
                                : d.status === "already_reminded"
                                  ? "Already Sent"
                                  : d.status}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                <div className="pt-3 border-t border-white/[0.06] flex justify-between items-center text-xs">
                  <span className="text-zinc-500">All Devices</span>
                  <button
                    type="button"
                    onClick={() => void handleLogoutAllDevices()}
                    className="text-rose-400 hover:underline font-semibold"
                  >
                    Log Out All
                  </button>
                </div>
              </form>

              {/* Change Owner Login Password Directly From Dashboard */}
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setPwLoading(true);
                  setPwMessage(null);
                  try {
                    const res = await changeOwnerPasswordFn({
                      data: { currentPassword: currPw, newPassword: newPw },
                    });
                    if (res.ok) {
                      setCurrPw("");
                      setNewPw("");
                      setPwMessage({ ok: true, text: "Password updated & saved in database!" });
                    } else {
                      setPwMessage({ ok: false, text: res.error || "Could not update password" });
                    }
                  } finally {
                    setPwLoading(false);
                  }
                }}
                className="rounded-2xl border border-zinc-800/90 bg-[#111116] p-6 space-y-3.5"
              >
                <h3 className="font-display text-2xl text-white">Change Owner Password</h3>
                <p className="text-xs text-zinc-400">
                  Update your owner portal login password anytime.
                </p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <input
                    type="password"
                    required
                    value={currPw}
                    onChange={(e) => setCurrPw(e.target.value)}
                    placeholder="Current password"
                    className="w-full rounded-xl border border-zinc-800 bg-[#18181f] px-3.5 py-2.5 text-sm text-white outline-none focus:border-orange-500"
                  />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={newPw}
                    onChange={(e) => setNewPw(e.target.value)}
                    placeholder="New password (min 6 chars)"
                    className="w-full rounded-xl border border-zinc-800 bg-[#18181f] px-3.5 py-2.5 text-sm text-white outline-none focus:border-orange-500"
                  />
                </div>
                {pwMessage && (
                  <p className={`text-xs font-semibold ${pwMessage.ok ? "text-emerald-400" : "text-rose-400"}`}>
                    {pwMessage.text}
                  </p>
                )}
                <button
                  type="submit"
                  disabled={pwLoading}
                  className="rounded-xl border border-zinc-700 bg-[#18181f] hover:border-orange-500 px-5 py-2.5 text-xs font-bold uppercase text-white transition-colors"
                >
                  {pwLoading ? "Updating..." : "Update Admin Password"}
                </button>
              </form>
            </div>

            {/* Right Column: Recent WhatsApp Delivery Logs */}
            <div className="rounded-2xl border border-zinc-800/90 bg-[#111116] p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-orange-400">
                    Delivery Log
                  </p>
                  <h3 className="font-display text-2xl text-white">WhatsApp Message History</h3>
                </div>
                <div className="flex items-center gap-2.5">
                  <span className="text-xs text-zinc-500">Latest {data?.logs.length ?? 0}</span>
                  {(data?.logs.length ?? 0) > 0 && (
                    <button
                      type="button"
                      disabled={clearingLogs}
                      onClick={() => void handleClearAllLogs()}
                      className="flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-300 hover:bg-rose-500/20 active:scale-95 transition-all disabled:opacity-60"
                    >
                      {clearingLogs ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="h-3.5 w-3.5" />
                      )}
                      <span>{clearingLogs ? "Clearing..." : "Clear History"}</span>
                    </button>
                  )}
                </div>
              </div>

              {!data?.logs.length ? (
                <p className="text-xs text-zinc-500 py-8 text-center">
                  No WhatsApp messages logged yet. Add a member or run reminders to test!
                </p>
              ) : (
                <div className="space-y-3 max-h-[640px] overflow-y-auto pr-1">
                  {data.logs.map((log) => (
                    <div
                      key={log.id}
                      className="rounded-xl border border-zinc-800/80 bg-[#0c0c10] p-3.5 text-xs space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-semibold text-white truncate">{log.memberName}</span>
                          <span className="text-zinc-500">+{log.phone}</span>
                        </div>
                        <span
                          className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                            log.status === "sent" || log.status === "queued"
                              ? "bg-emerald-500/15 text-emerald-300"
                              : log.status === "bot_offline"
                                ? "bg-amber-500/15 text-amber-300"
                                : "bg-rose-500/15 text-rose-300"
                          }`}
                        >
                          {formatLogStatus(log.status)}
                        </span>
                      </div>
                      <p className="text-[11px] text-zinc-400 line-clamp-2 whitespace-pre-line">
                        {log.message}
                      </p>
                      {log.error && <p className="text-[10px] text-amber-300">{log.error}</p>}
                      <p className="text-[10px] text-zinc-500">
                        {formatLogType(log.type)} ·{" "}
                        {new Date(log.createdAt).toLocaleString("en-IN")}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}
      </main>

      {/* Quick Add Modal */}
      {showAddModal && data && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 p-0 sm:p-4 backdrop-blur-sm">
          <div className="relative w-full max-w-2xl max-h-[90dvh] overflow-y-auto rounded-t-2xl sm:rounded-2xl border border-zinc-800 bg-[#111116] shadow-2xl">
            <button
              type="button"
              onClick={() => setShowAddModal(false)}
              aria-label="Close"
              className="absolute right-4 top-4 z-10 rounded-xl border border-zinc-700 bg-zinc-800/80 p-2 text-zinc-300 hover:bg-zinc-700 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
            <QuickAddForm
              plans={data.plans}
              compact
              onClose={() => setShowAddModal(false)}
              onAdded={(member, log) => {
                const ok = log?.status === "sent" || log?.status === "queued";
                showToast(
                  ok
                    ? `${member.name} added & Welcome WhatsApp sent!`
                    : `${member.name} saved (WhatsApp: ${log ? formatLogStatus(log.status) : "Skipped"})`,
                );
                void refreshDashboard();
              }}
            />
          </div>
        </div>
      )}

      {renewTarget && data && (
        <RenewMemberModal
          member={renewTarget}
          plans={data.plans}
          onClose={() => setRenewTarget(null)}
          onDone={(msg) => {
            setRenewTarget(null);
            showToast(msg);
            void refreshDashboard();
          }}
        />
      )}

      {bonusTarget && (
        <BonusDaysModal
          member={bonusTarget}
          onClose={() => setBonusTarget(null)}
          onDone={(msg) => {
            setBonusTarget(null);
            showToast(msg);
            void refreshDashboard();
          }}
        />
      )}

      {historyTarget && (
        <MemberHistoryModal
          member={historyTarget}
          logs={logsByMemberId.get(historyTarget.id) ?? []}
          onClose={() => setHistoryTarget(null)}
          onSent={(msg) => {
            showToast(msg);
            void refreshDashboard();
          }}
          onCleared={(msg) => {
            showToast(msg);
            void refreshDashboard();
          }}
        />
      )}

      {editTarget && (
        <EditMemberModal
          member={editTarget}
          onClose={() => setEditTarget(null)}
          onDone={() => {
            setEditTarget(null);
            showToast("Member updated!");
            void refreshDashboard();
          }}
        />
      )}

      {planModal.open && (
        <EditPlanModal
          plan={planModal.plan}
          onClose={() => setPlanModal({ open: false, plan: null })}
          onDone={() => {
            setPlanModal({ open: false, plan: null });
            showToast("Plan saved & synced with public site!");
            void refreshDashboard();
          }}
        />
      )}
    </div>
  );
}
