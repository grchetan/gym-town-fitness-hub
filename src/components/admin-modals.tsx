import { useRef, useState } from "react";
import {
  X,
  Gift,
  RefreshCw,
  Edit3,
  Plus,
  MessageCircle,
  CheckCircle2,
  AlertCircle,
  Clock,
  Loader2,
  Trash2,
  Check,
} from "lucide-react";
import {
  type GymMember,
  type GymPlan,
  type MessageLog,
  addDaysToDateString,
  calculateExpiryDate,
  formatDisplayDate,
  formatInr,
  formatLogStatus,
  formatLogType,
  getIstDateString,
} from "@/lib/gym-types";
import {
  addBonusDaysFn,
  clearMessageLogsFn,
  renewMemberFn,
  sendMemberWhatsAppFn,
  updateMemberFn,
  upsertPlanFn,
} from "@/server/admin-fns";

const inputClass =
  "w-full rounded-xl border border-zinc-800 bg-[#18181f] px-3.5 py-2.5 text-sm text-zinc-100 placeholder-zinc-500 outline-none focus:border-orange-500";
const labelClass = "mb-1 block text-[11px] font-semibold uppercase tracking-wider text-zinc-400";

export function RenewMemberModal({
  member,
  plans,
  onClose,
  onDone,
}: {
  member: GymMember;
  plans: GymPlan[];
  onClose: () => void;
  onDone: (toastMsg: string) => void;
}) {
  const activePlans = plans.filter((p) => p.active);
  const initialPlan = activePlans.find((p) => p.id === member.planId) ?? activePlans[0];
  const [planId, setPlanId] = useState(initialPlan?.id ?? "custom");
  const [amountPaid, setAmountPaid] = useState(String(initialPlan?.price ?? member.amountPaid));
  const [bonusDays, setBonusDays] = useState(String(initialPlan?.bonusDays ?? 0));
  const [customUnit, setCustomUnit] = useState<"months" | "days">("months");
  const [customValue, setCustomValue] = useState("5");
  const [paymentMode, setPaymentMode] = useState<"UPI" | "Cash" | "Card">(member.paymentMode);
  const [startFrom, setStartFrom] = useState<"expiry" | "today">("expiry");
  const [sendWhatsapp, setSendWhatsapp] = useState(true);
  const [loading, setLoading] = useState(false);
  const submitLockRef = useRef(false);
  const [error, setError] = useState("");

  const plan = activePlans.find((p) => p.id === planId);
  const isCustom = !plan || planId === "custom";
  const parsedCustom = Math.max(1, Number(customValue) || 1);
  const durationMonths = isCustom ? (customUnit === "months" ? parsedCustom : null) : plan.durationMonths;
  const durationDays = isCustom
    ? customUnit === "months"
      ? parsedCustom * 30
      : parsedCustom
    : plan.durationDays;

  const today = getIstDateString(0);
  const baseStart = startFrom === "expiry" && member.expiryDate >= today ? member.expiryDate : today;
  const previewExpiry = calculateExpiryDate(
    baseStart,
    durationDays,
    durationMonths,
    Math.max(0, Number(bonusDays) || 0),
  );

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (submitLockRef.current) return;
    submitLockRef.current = true;
    setLoading(true);
    setError("");
    try {
      const customName =
        customUnit === "months" ? `Custom (${parsedCustom} Months)` : `Custom (${parsedCustom} Days)`;
      const res = await renewMemberFn({
        data: {
          memberId: member.id,
          planId: isCustom ? "custom" : plan.id,
          planName: isCustom ? customName : plan.name,
          amountPaid: Math.max(0, Number(amountPaid) || 0),
          paymentMode,
          durationMonths,
          durationDays,
          bonusDays: Math.max(0, Number(bonusDays) || 0),
          startFrom,
          sendWhatsapp,
        },
      });
      const waStatus = res.log?.status;
      const msg = !sendWhatsapp
        ? `${member.name} renewed!`
        : waStatus === "sent" || waStatus === "queued"
          ? `${member.name} renewed & WhatsApp receipt sent!`
          : `${member.name} renewed (WhatsApp: ${waStatus ? formatLogStatus(waStatus) : "Not Sent"})`;
      onDone(msg);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Renew failed");
    } finally {
      submitLockRef.current = false;
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 p-0 sm:p-4 backdrop-blur-sm">
      <form
        onSubmit={submit}
        className="w-full max-w-lg rounded-t-2xl sm:rounded-2xl border border-zinc-800 bg-[#111116] p-5 sm:p-6 space-y-4 max-h-[92vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-orange-400">Renew Plan</p>
            <h3 className="font-display text-2xl text-white">{member.name}</h3>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-white">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {activePlans.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                setPlanId(p.id);
                setAmountPaid(String(p.price));
                setBonusDays(String(p.bonusDays));
              }}
              className={`rounded-xl border p-3 text-left text-xs transition-colors ${
                planId === p.id
                  ? "border-orange-500 bg-orange-500/10 text-white"
                  : "border-zinc-800 bg-[#18181f] text-zinc-300"
              }`}
            >
              <p className="font-bold">{p.name}</p>
              <p className="text-orange-400 font-semibold mt-0.5">{formatInr(p.price)}</p>
            </button>
          ))}
          <button
            type="button"
            onClick={() => setPlanId("custom")}
            className={`rounded-xl border p-3 text-left text-xs transition-colors ${
              isCustom
                ? "border-orange-500 bg-orange-500/10 text-white"
                : "border-zinc-800 bg-[#18181f] text-zinc-300"
            }`}
          >
            <p className="font-bold">Custom Plan</p>
            <p className="text-zinc-400 mt-0.5">2M, 5M or Days</p>
          </button>
        </div>

        {isCustom && (
          <div className="grid grid-cols-2 gap-3 rounded-xl border border-orange-500/30 bg-orange-500/[0.04] p-3">
            <div>
              <label className={labelClass}>Duration</label>
              <input
                type="number"
                min={1}
                value={customValue}
                onChange={(e) => setCustomValue(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Unit</label>
              <select
                value={customUnit}
                onChange={(e) => setCustomUnit(e.target.value as "months" | "days")}
                className={inputClass}
              >
                <option value="months">Months</option>
                <option value="days">Days</option>
              </select>
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelClass}>Amount Paid (₹)</label>
            <input
              type="number"
              required
              value={amountPaid}
              onChange={(e) => setAmountPaid(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Bonus Days</label>
            <input
              type="number"
              min={0}
              value={bonusDays}
              onChange={(e) => setBonusDays(e.target.value)}
              className={inputClass}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelClass}>Extend From</label>
            <select
              value={startFrom}
              onChange={(e) => setStartFrom(e.target.value as "expiry" | "today")}
              className={inputClass}
            >
              <option value="expiry">Current Expiry ({formatDisplayDate(member.expiryDate)})</option>
              <option value="today">Today ({formatDisplayDate(today)})</option>
            </select>
          </div>
          <div>
            <label className={labelClass}>Payment Mode</label>
            <select
              value={paymentMode}
              onChange={(e) => setPaymentMode(e.target.value as "UPI" | "Cash" | "Card")}
              className={inputClass}
            >
              <option value="UPI">UPI</option>
              <option value="Cash">Cash</option>
              <option value="Card">Card</option>
            </select>
          </div>
        </div>

        <div className="rounded-xl border border-zinc-800 bg-[#18181f] p-3 text-xs flex items-center justify-between">
          <span className="text-zinc-400">New Expiry Date:</span>
          <strong className="font-display text-lg text-white">{formatDisplayDate(previewExpiry)}</strong>
        </div>

        <label className="flex items-center gap-2.5 text-xs text-zinc-200 cursor-pointer rounded-xl border border-zinc-800 bg-[#18181f] p-3">
          <input
            type="checkbox"
            checked={sendWhatsapp}
            onChange={(e) => setSendWhatsapp(e.target.checked)}
            className="h-4 w-4 accent-orange-500"
          />
          <span>Auto-send <strong>Renewal + Payment Receipt</strong> on WhatsApp immediately</span>
        </label>

        {error && <p className="text-xs text-rose-400">{error}</p>}

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-xl bg-orange-500 hover:bg-orange-600 active:scale-95 py-3.5 font-display text-xl uppercase tracking-wider text-white flex items-center justify-center gap-2 transition-all disabled:opacity-60 disabled:cursor-not-allowed"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          <span>{loading ? "Renewing..." : "Confirm Renewal"}</span>
        </button>
      </form>
    </div>
  );
}

export function BonusDaysModal({
  member,
  onClose,
  onDone,
}: {
  member: GymMember;
  onClose: () => void;
  onDone: (toastMsg: string) => void;
}) {
  const [days, setDays] = useState("5");
  const [notifyWhatsapp, setNotifyWhatsapp] = useState(true);
  const [loading, setLoading] = useState(false);
  const applyLockRef = useRef(false);

  async function apply(extraDays: number) {
    if (extraDays <= 0 || applyLockRef.current) return;
    applyLockRef.current = true;
    setLoading(true);
    try {
      const res = await addBonusDaysFn({
        data: { memberId: member.id, extraDays, notifyWhatsapp },
      });
      const waStatus = res.log?.status;
      const msg = !notifyWhatsapp
        ? `Added +${extraDays} bonus days to ${member.name}`
        : waStatus === "sent" || waStatus === "queued"
          ? `+${extraDays} bonus days added & WhatsApp sent!`
          : `+${extraDays} bonus days added (WhatsApp: ${waStatus ? formatLogStatus(waStatus) : "Not Sent"})`;
      onDone(msg);
    } finally {
      applyLockRef.current = false;
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 p-0 sm:p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-t-2xl sm:rounded-2xl border border-zinc-800 bg-[#111116] p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Gift className="h-5 w-5 text-emerald-400" />
            <h3 className="font-display text-2xl text-white">Add Bonus Days</h3>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-zinc-400 hover:text-white">
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="text-xs text-zinc-400">
          Member: <strong className="text-white">{member.name}</strong> · Current Expiry:{" "}
          <strong className="text-orange-400">{formatDisplayDate(member.expiryDate)}</strong>
        </p>

        <div className="grid grid-cols-4 gap-2">
          {[3, 5, 7, 15].map((d) => (
            <button
              key={d}
              type="button"
              disabled={loading}
              onClick={() => void apply(d)}
              className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 py-3 font-display text-xl text-emerald-300 hover:bg-emerald-500/20 active:scale-95 transition-all disabled:opacity-60"
            >
              +{d}d
            </button>
          ))}
        </div>

        <div className="flex gap-2">
          <input
            type="number"
            min={1}
            max={180}
            value={days}
            onChange={(e) => setDays(e.target.value)}
            className={inputClass}
          />
          <button
            type="button"
            disabled={loading}
            onClick={() => void apply(Math.max(1, Number(days) || 1))}
            className="shrink-0 flex items-center gap-1.5 rounded-xl bg-orange-500 hover:bg-orange-600 active:scale-95 px-5 py-2.5 text-xs font-bold uppercase text-white transition-all disabled:opacity-60"
          >
            {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>{loading ? "Adding..." : "Add Days"}</span>
          </button>
        </div>

        <label className="flex items-center gap-2.5 rounded-xl border border-zinc-800 bg-[#18181f] p-3 text-xs text-zinc-200 cursor-pointer">
          <input
            type="checkbox"
            checked={notifyWhatsapp}
            onChange={(e) => setNotifyWhatsapp(e.target.checked)}
            className="h-4 w-4 accent-orange-500"
          />
          <span>Auto-notify member on WhatsApp about Bonus Days</span>
        </label>
      </div>
    </div>
  );
}

export function EditMemberModal({
  member,
  onClose,
  onDone,
}: {
  member: GymMember;
  onClose: () => void;
  onDone: () => void;
}) {
  const [name, setName] = useState(member.name);
  const [phone, setPhone] = useState(member.phone);
  const [batch, setBatch] = useState(member.batch);
  const [amountPaid, setAmountPaid] = useState(String(member.amountPaid));
  const [expiryDate, setExpiryDate] = useState(member.expiryDate);
  const [referredBy, setReferredBy] = useState(member.referredBy ?? "");
  const [notes, setNotes] = useState(member.notes);
  const [loading, setLoading] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      await updateMemberFn({
        data: {
          memberId: member.id,
          name: name.trim(),
          phone: phone.trim(),
          batch,
          amountPaid: Math.max(0, Number(amountPaid) || 0),
          expiryDate,
          referredBy: referredBy.trim(),
          notes: notes.trim(),
        },
      });
      onDone();
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 p-0 sm:p-4 backdrop-blur-sm">
      <form
        onSubmit={save}
        className="w-full max-w-md rounded-t-2xl sm:rounded-2xl border border-zinc-800 bg-[#111116] p-6 space-y-4 max-h-[92vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Edit3 className="h-4 w-4 text-orange-400" />
            <h3 className="font-display text-2xl text-white">Edit Member</h3>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-zinc-400 hover:text-white">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div>
          <label className={labelClass}>Name</label>
          <input value={name} onChange={(e) => setName(e.target.value)} required className={inputClass} />
        </div>
        <div>
          <label className={labelClass}>Phone</label>
          <input value={phone} onChange={(e) => setPhone(e.target.value)} required className={inputClass} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelClass}>Amount Paid (₹)</label>
            <input type="number" value={amountPaid} onChange={(e) => setAmountPaid(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>Expiry Date</label>
            <input type="date" value={expiryDate} onChange={(e) => setExpiryDate(e.target.value)} className={inputClass} />
          </div>
        </div>
        <div>
          <label className={labelClass}>Batch</label>
          <select value={batch} onChange={(e) => setBatch(e.target.value as GymMember["batch"])} className={inputClass}>
            <option value="General">General Batch</option>
            <option value="Ladies Batch">Ladies Batch</option>
            <option value="Personal Training">Personal Training</option>
          </select>
        </div>
        <div>
          <label className={labelClass}>Referred By / Reference</label>
          <input
            value={referredBy}
            onChange={(e) => setReferredBy(e.target.value)}
            placeholder="Optional (friend, trainer, source)"
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass}>Notes</label>
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} className={inputClass} />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-xl bg-orange-500 hover:bg-orange-600 py-3 font-display text-xl uppercase text-white"
        >
          {loading ? "Saving..." : "Save Changes"}
        </button>
      </form>
    </div>
  );
}

export function EditPlanModal({
  plan,
  onClose,
  onDone,
}: {
  plan: GymPlan | null;
  onClose: () => void;
  onDone: () => void;
}) {
  const [name, setName] = useState(plan?.name ?? "");
  const [price, setPrice] = useState(String(plan?.price ?? 1499));
  const [durationMonths, setDurationMonths] = useState(
    plan?.durationMonths != null ? String(plan.durationMonths) : "",
  );
  const [durationDays, setDurationDays] = useState(String(plan?.durationDays ?? 30));
  const [bonusDays, setBonusDays] = useState(String(plan?.bonusDays ?? 0));
  const [perLabel, setPerLabel] = useState(plan?.perLabel ?? "/month");
  const [description, setDescription] = useState(plan?.description ?? "");
  const [badge, setBadge] = useState(plan?.badge ?? "");
  const [hot, setHot] = useState(plan?.hot ?? false);
  const [active, setActive] = useState(plan?.active ?? true);
  const [perksText, setPerksText] = useState(
    (plan?.perks ?? ["Full gym access", "Locker room"]).join("\n"),
  );
  const [loading, setLoading] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const perks = perksText
        .split("\n")
        .map((x) => x.trim())
        .filter(Boolean);
      const monthsVal = durationMonths.trim() ? Math.max(1, Number(durationMonths)) : null;

      await upsertPlanFn({
        data: {
          id: plan?.id,
          name: name.trim(),
          price: Math.max(0, Number(price) || 0),
          durationMonths: monthsVal,
          durationDays: Math.max(1, Number(durationDays) || (monthsVal ? monthsVal * 30 : 30)),
          bonusDays: Math.max(0, Number(bonusDays) || 0),
          perLabel: perLabel.trim(),
          description: description.trim(),
          badge: badge.trim() || null,
          hot,
          perks: perks.length ? perks : ["Full gym access"],
          active,
          sortOrder: plan?.sortOrder ?? 10,
        },
      });
      onDone();
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 p-0 sm:p-4 backdrop-blur-sm">
      <form
        onSubmit={save}
        className="w-full max-w-lg rounded-t-2xl sm:rounded-2xl border border-zinc-800 bg-[#111116] p-6 space-y-4 max-h-[92vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between">
          <h3 className="font-display text-2xl text-white">
            {plan ? `Edit ${plan.name}` : "Create New Plan"}
          </h3>
          <button type="button" onClick={onClose} className="p-1 text-zinc-400 hover:text-white">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelClass}>Plan Name *</label>
            <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Quarterly" className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>Price (₹) *</label>
            <input type="number" required value={price} onChange={(e) => setPrice(e.target.value)} className={inputClass} />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className={labelClass}>Months</label>
            <input type="number" min={1} value={durationMonths} onChange={(e) => setDurationMonths(e.target.value)} placeholder="1, 3, 6" className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>Days *</label>
            <input type="number" min={1} required value={durationDays} onChange={(e) => setDurationDays(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>Bonus Days</label>
            <input type="number" min={0} value={bonusDays} onChange={(e) => setBonusDays(e.target.value)} className={inputClass} />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelClass}>Suffix Label</label>
            <input value={perLabel} onChange={(e) => setPerLabel(e.target.value)} placeholder="/month" className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>Highlight Badge</label>
            <input value={badge} onChange={(e) => setBadge(e.target.value)} placeholder="Most Popular" className={inputClass} />
          </div>
        </div>

        <div>
          <label className={labelClass}>Short Description</label>
          <input value={description} onChange={(e) => setDescription(e.target.value)} className={inputClass} />
        </div>

        <div>
          <label className={labelClass}>Perks (one per line)</label>
          <textarea rows={4} value={perksText} onChange={(e) => setPerksText(e.target.value)} className={inputClass} />
        </div>

        <div className="flex flex-wrap items-center gap-6 text-xs text-zinc-300">
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={hot} onChange={(e) => setHot(e.target.checked)} className="accent-orange-500" />
            Highlight Card (Popular)
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} className="accent-orange-500" />
            Visible on Website
          </label>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-xl bg-orange-500 hover:bg-orange-600 py-3.5 font-display text-xl uppercase text-white flex items-center justify-center gap-2"
        >
          <Plus className="h-4 w-4" />
          <span>{loading ? "Saving..." : "Save Plan & Update Site"}</span>
        </button>
      </form>
    </div>
  );
}

export function MemberHistoryModal({
  member,
  logs,
  onClose,
  onSent,
  onCleared,
}: {
  member: GymMember;
  logs: MessageLog[];
  onClose: () => void;
  onSent: (msg: string) => void;
  onCleared?: (msg: string) => void;
}) {
  const [sending, setSending] = useState<"welcome" | "reminder" | null>(null);
  const [sentKind, setSentKind] = useState<"welcome" | "reminder" | null>(null);
  const [clearing, setClearing] = useState(false);
  const sendLockRef = useRef(false);
  const clearLockRef = useRef(false);
  const scheduledReminderDate = addDaysToDateString(member.expiryDate, -1);

  async function trigger(kind: "welcome" | "reminder") {
    if (sendLockRef.current) return;
    sendLockRef.current = true;
    setSending(kind);
    try {
      const res = await sendMemberWhatsAppFn({ data: { memberId: member.id, kind } });
      const ok = res.log.status === "sent" || res.log.status === "queued";
      if (ok) {
        setSentKind(kind);
        setTimeout(() => setSentKind((prev) => (prev === kind ? null : prev)), 2200);
      }
      onSent(
        ok
          ? `${kind === "welcome" ? "Welcome" : "Reminder"} sent to ${member.name}!`
          : `WhatsApp ${formatLogStatus(res.log.status)}: ${res.log.error || "WhatsApp not linked"}`,
      );
    } finally {
      sendLockRef.current = false;
      setSending(null);
    }
  }

  async function handleClearMemberLogs() {
    if (clearLockRef.current || logs.length === 0) return;
    if (!confirm(`Clear WhatsApp message history for ${member.name}?`)) return;
    clearLockRef.current = true;
    setClearing(true);
    try {
      await clearMessageLogsFn({ data: { memberId: member.id } });
      onCleared?.(`Cleared WhatsApp history for ${member.name}`);
    } finally {
      clearLockRef.current = false;
      setClearing(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 p-0 sm:p-4 backdrop-blur-sm">
      <div className="w-full max-w-xl rounded-t-2xl sm:rounded-2xl border border-zinc-800 bg-[#111116] p-5 sm:p-6 space-y-4 max-h-[90dvh] flex flex-col">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-orange-400">
              Member WhatsApp Timeline
            </p>
            <h3 className="font-display text-2xl text-white">{member.name}</h3>
            <p className="text-xs text-zinc-400">+{member.phone} · {member.planName}</p>
          </div>
          <div className="flex items-center gap-2">
            {logs.length > 0 && (
              <button
                type="button"
                disabled={clearing}
                onClick={() => void handleClearMemberLogs()}
                className="flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/20 active:scale-95 transition-all disabled:opacity-60"
              >
                {clearing ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Trash2 className="h-3.5 w-3.5" />
                )}
                <span>{clearing ? "Clearing..." : "Clear"}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-zinc-800 bg-[#18181f] p-2 text-zinc-400 hover:text-white active:scale-95 transition-all"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Status Summary Pills */}
        <div className="grid grid-cols-2 gap-2.5 text-xs">
          <div className="rounded-xl border border-zinc-800 bg-[#18181f] p-3">
            <p className="text-[10px] uppercase tracking-wider text-zinc-500">Welcome Msg</p>
            {member.welcomeSentAt ? (
              <p className="mt-1 flex items-center gap-1.5 font-semibold text-emerald-400">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                <span>Sent {new Date(member.welcomeSentAt).toLocaleDateString("en-IN")}</span>
              </p>
            ) : (
              <p className="mt-1 flex items-center gap-1.5 text-zinc-400">
                <Clock className="h-3.5 w-3.5 shrink-0" /> Not sent yet
              </p>
            )}
          </div>

          <div className="rounded-xl border border-zinc-800 bg-[#18181f] p-3">
            <p className="text-[10px] uppercase tracking-wider text-zinc-500">Expiry Reminder</p>
            {member.reminderSentForExpiry === member.expiryDate ? (
              <p className="mt-1 flex items-center gap-1.5 font-semibold text-emerald-400">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                <span>Reminder Sent</span>
              </p>
            ) : (
              <p className="mt-1 flex items-center gap-1.5 text-amber-300">
                <Clock className="h-3.5 w-3.5 shrink-0" />
                <span>Auto: {formatDisplayDate(scheduledReminderDate)}</span>
              </p>
            )}
          </div>
        </div>

        {/* History List */}
        <div className="flex-1 overflow-y-auto space-y-2.5 pr-1 min-h-[160px]">
          {logs.length === 0 ? (
            <div className="rounded-xl border border-zinc-800/80 bg-[#0c0c10] p-6 text-center text-xs text-zinc-500">
              No WhatsApp messages recorded for {member.name} yet.
            </div>
          ) : (
            logs.map((log) => (
              <div
                key={log.id}
                className="rounded-xl border border-zinc-800 bg-[#0c0c10] p-3.5 text-xs space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-[11px] text-zinc-200">
                    {formatLogType(log.type)}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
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
                <p className="text-[11px] text-zinc-300 whitespace-pre-line leading-relaxed bg-[#14141b] rounded-lg p-2.5 border border-zinc-800/60">
                  {log.message}
                </p>
                {log.error && (
                  <p className="flex items-center gap-1 text-[11px] text-amber-300">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" /> {log.error}
                  </p>
                )}
                <p className="text-[10px] text-zinc-500">
                  {new Date(log.createdAt).toLocaleString("en-IN")}
                </p>
              </div>
            ))
          )}
        </div>

        {/* Manual Trigger Buttons */}
        <div className="flex flex-wrap gap-2 pt-2 border-t border-zinc-800">
          <button
            type="button"
            disabled={sending !== null}
            onClick={() => void trigger("welcome")}
            className={`flex-1 flex items-center justify-center gap-1.5 rounded-xl border py-2.5 text-xs font-bold transition-all active:scale-95 disabled:opacity-60 disabled:cursor-not-allowed ${
              sentKind === "welcome"
                ? "animate-click-pop border-emerald-500/50 bg-emerald-500/15 text-emerald-300"
                : "border-zinc-700 bg-[#18181f] text-zinc-100 hover:border-orange-500"
            }`}
          >
            {sending === "welcome" ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-orange-400" />
            ) : sentKind === "welcome" ? (
              <Check className="h-3.5 w-3.5 text-emerald-400" />
            ) : (
              <MessageCircle className="h-3.5 w-3.5 text-orange-400" />
            )}
            <span>
              {sending === "welcome"
                ? "Sending..."
                : sentKind === "welcome"
                  ? "Sent!"
                  : "Send Welcome Now"}
            </span>
          </button>
          <button
            type="button"
            disabled={sending !== null}
            onClick={() => void trigger("reminder")}
            className={`flex-1 flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold text-white transition-all active:scale-95 disabled:opacity-60 disabled:cursor-not-allowed ${
              sentKind === "reminder"
                ? "animate-click-pop bg-emerald-600"
                : "bg-orange-500 hover:bg-orange-600"
            }`}
          >
            {sending === "reminder" ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : sentKind === "reminder" ? (
              <Check className="h-3.5 w-3.5" />
            ) : (
              <MessageCircle className="h-3.5 w-3.5" />
            )}
            <span>
              {sending === "reminder"
                ? "Sending..."
                : sentKind === "reminder"
                  ? "Sent!"
                  : "Send Reminder Now"}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
