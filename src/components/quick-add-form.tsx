import { useMemo, useRef, useState } from "react";
import {
  CheckCircle2,
  Calendar,
  Gift,
  Sparkles,
  UserPlus,
  AlertCircle,
  SlidersHorizontal,
  Receipt,
  Loader2,
} from "lucide-react";
import {
  type GymMember,
  type GymPlan,
  type MessageLog,
  addDaysToDateString,
  calculateExpiryDate,
  formatDisplayDate,
  formatInr,
  getIstDateString,
} from "@/lib/gym-types";
import { addMemberFn } from "@/server/admin-fns";

interface QuickAddFormProps {
  plans: GymPlan[];
  onAdded?: (member: GymMember, welcomeLog: MessageLog | null) => void;
  compact?: boolean;
  onClose?: () => void;
}

export function QuickAddForm({ plans, onAdded, compact = false, onClose }: QuickAddFormProps) {
  const activePlans = useMemo(() => plans.filter((p) => p.active), [plans]);
  const initialPlan = activePlans[0] ?? plans[0];

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [batch, setBatch] = useState<"General" | "Ladies Batch" | "Personal Training">("General");
  const [selectedPlanId, setSelectedPlanId] = useState<string>(initialPlan?.id ?? "custom");
  const [amountPaid, setAmountPaid] = useState<string>(String(initialPlan?.price ?? 1000));
  const [paymentMode, setPaymentMode] = useState<"UPI" | "Cash" | "Card">("UPI");
  const [startDate, setStartDate] = useState<string>(() => getIstDateString(0));

  // Custom duration supports both Months (e.g. 2M, 5M) and Days (e.g. 15d, 45d)
  const [customUnit, setCustomUnit] = useState<"months" | "days">("months");
  const [customValue, setCustomValue] = useState<string>("5");

  const [bonusDays, setBonusDays] = useState<string>(String(initialPlan?.bonusDays ?? 0));
  const [notes, setNotes] = useState("");
  const [referredBy, setReferredBy] = useState("");
  const [sendWelcome, setSendWelcome] = useState(true);

  const [submitting, setSubmitting] = useState(false);
  const submitLockRef = useRef(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<{
    member: GymMember;
    welcomeLog: MessageLog | null;
  } | null>(null);

  const selectedPlan = activePlans.find((p) => p.id === selectedPlanId) ?? null;
  const isCustom = selectedPlanId === "custom" || !selectedPlan;

  const parsedCustomNum = Math.max(1, Number(customValue) || 1);
  const durationMonths = isCustom
    ? customUnit === "months"
      ? Math.min(36, parsedCustomNum)
      : null
    : selectedPlan.durationMonths;
  const durationDays = isCustom
    ? customUnit === "months"
      ? parsedCustomNum * 30
      : Math.min(1095, parsedCustomNum)
    : selectedPlan.durationDays;

  const parsedBonus = Math.max(0, Number(bonusDays) || 0);

  const previewExpiry = useMemo(
    () => calculateExpiryDate(startDate, durationDays, durationMonths, parsedBonus),
    [startDate, durationDays, durationMonths, parsedBonus],
  );
  const previewReminder = useMemo(() => addDaysToDateString(previewExpiry, -1), [previewExpiry]);

  function handleSelectPlan(plan: GymPlan | "custom") {
    if (plan === "custom") {
      setSelectedPlanId("custom");
      return;
    }
    setSelectedPlanId(plan.id);
    setAmountPaid(String(plan.price));
    setBonusDays(String(plan.bonusDays));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitLockRef.current) return;
    submitLockRef.current = true;
    setError("");
    setSubmitting(true);
    try {
      const customPlanLabel =
        customUnit === "months"
          ? `Custom (${parsedCustomNum} ${parsedCustomNum === 1 ? "Month" : "Months"})`
          : `Custom (${parsedCustomNum} Days)`;

      const res = await addMemberFn({
        data: {
          name: name.trim(),
          phone: phone.trim(),
          batch,
          planId: isCustom ? "custom" : selectedPlan.id,
          planName: isCustom ? customPlanLabel : selectedPlan.name,
          amountPaid: Math.max(0, Number(amountPaid) || 0),
          paymentMode,
          startDate,
          durationMonths,
          durationDays,
          bonusDays: parsedBonus,
          notes: notes.trim(),
          referredBy: referredBy.trim(),
          sendWelcome,
        },
      });
      setResult(res);
      setName("");
      setPhone("");
      setNotes("");
      setReferredBy("");
      onAdded?.(res.member, res.welcomeLog);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add member");
    } finally {
      submitLockRef.current = false;
      setSubmitting(false);
    }
  }

  const inputClass =
    "w-full rounded-xl border border-zinc-800 bg-[#18181f] px-3.5 py-2.5 text-sm text-zinc-100 placeholder-zinc-500 outline-none transition-colors focus:border-orange-500 focus:ring-1 focus:ring-orange-500/40";
  const labelClass = "mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-zinc-400";

  if (result) {
    const { member, welcomeLog } = result;
    const whatsappStatus = welcomeLog?.status;
    const waDelivered = whatsappStatus === "sent" || whatsappStatus === "queued";
    const reminderDate = addDaysToDateString(member.expiryDate, -1);

    return (
      <div className="rounded-2xl border border-zinc-800 bg-[#111116] p-5 sm:p-7 space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <div>
              <h3 className="font-display text-3xl text-white">Member Added</h3>
              <p className="mt-0.5 text-xs text-zinc-400">
                Saved to database · Auto-reminder scheduled for {formatDisplayDate(reminderDate)}
              </p>
            </div>
          </div>
        </div>

        {/* Clean Visual Membership Receipt Card */}
        <div className="overflow-hidden rounded-2xl border border-zinc-800 bg-[#0c0c10]">
          <div className="flex items-center justify-between border-b border-dashed border-zinc-800 bg-[#16161d] px-4 py-3">
            <div className="flex items-center gap-2">
              <Receipt className="h-4 w-4 text-orange-400" />
              <div>
                <p className="font-display text-lg tracking-wider text-white leading-none">
                  GYM TOWN FITNESS HUB
                </p>
                <p className="text-[10px] text-zinc-400 mt-0.5">
                  Silicon City / Rajendra Nagar, Indore
                </p>
              </div>
            </div>
            <span
              className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                waDelivered
                  ? "border-emerald-500/30 bg-emerald-500/15 text-emerald-300"
                  : !welcomeLog
                    ? "border-zinc-700 bg-zinc-800 text-zinc-300"
                    : "border-amber-500/30 bg-amber-500/15 text-amber-300"
              }`}
            >
              {!welcomeLog ? "Skipped" : waDelivered ? "Sent" : "Not Sent"}
            </span>
          </div>

          <div className="divide-y divide-zinc-800/60 px-4 py-1 text-xs">
            <div className="flex items-center justify-between py-2.5">
              <span className="text-zinc-500">Member</span>
              <span className="font-semibold text-white">{member.name} (+{member.phone})</span>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <span className="text-zinc-500">Plan & Batch</span>
              <span className="font-medium text-zinc-200">{member.planName} · {member.batch}</span>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <span className="text-zinc-500">Amount Paid</span>
              <span className="font-bold text-orange-400">
                {formatInr(member.amountPaid)} ({member.paymentMode})
              </span>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <span className="text-zinc-500">Validity Period</span>
              <span className="font-semibold text-white">
                {formatDisplayDate(member.startDate)} → {formatDisplayDate(member.expiryDate)}
              </span>
            </div>
            {member.bonusDays > 0 && (
              <div className="flex items-center justify-between py-2.5">
                <span className="text-zinc-500">Bonus Days</span>
                <span className="font-semibold text-emerald-400">+{member.bonusDays} Extra Days</span>
              </div>
            )}
            {member.referredBy && (
              <div className="flex items-center justify-between py-2.5">
                <span className="text-zinc-500">Referred By</span>
                <span className="font-medium text-zinc-200">{member.referredBy}</span>
              </div>
            )}
            <div className="flex items-center justify-between py-2.5">
              <span className="text-zinc-500">Auto Reminder</span>
              <span className="font-medium text-amber-300">{formatDisplayDate(reminderDate)}</span>
            </div>
          </div>

          {welcomeLog?.error && (
            <div className="border-t border-zinc-800 bg-amber-500/5 px-4 py-2.5 text-[11px] text-amber-300 flex items-center gap-1.5">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              <span>
                {welcomeLog.error.includes("aborted")
                  ? "WhatsApp service is waking up or not linked yet. Please check the WhatsApp & Logs tab."
                  : welcomeLog.error}
              </span>
            </div>
          )}
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            onClick={() => setResult(null)}
            className="flex-1 rounded-xl bg-orange-500 hover:bg-orange-600 px-5 py-3 text-sm font-bold uppercase tracking-wider text-white transition-colors"
          >
            + Add Next Member
          </button>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-zinc-700 bg-zinc-800/70 px-5 py-3 text-xs font-semibold text-zinc-200 hover:bg-zinc-800"
            >
              Done
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className={`${compact ? "p-5 sm:p-6" : "rounded-2xl border border-zinc-800 bg-[#111116] p-5 sm:p-7"} space-y-5`}
    >
      <div className="flex items-center justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-orange-400">
            <UserPlus className="h-3.5 w-3.5" /> Fast Walk-In Entry
          </span>
          <h2 className="mt-0.5 font-display text-2xl sm:text-3xl text-white">Add New Member</h2>
        </div>
      </div>

      {/* Member Name & Phone */}
      <div className="grid gap-3.5 sm:grid-cols-2">
        <div>
          <label className={labelClass}>Member Full Name *</label>
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Rohit Patidar"
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass}>WhatsApp Number *</label>
          <input
            required
            type="tel"
            inputMode="numeric"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="10-digit e.g. 9876543210"
            className={inputClass}
          />
        </div>
      </div>

      {/* Plan Quick Picker */}
      <div>
        <label className={labelClass}>Select Plan</label>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {activePlans.map((p) => {
            const active = selectedPlanId === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => handleSelectPlan(p)}
                className={`rounded-xl border p-3 text-left transition-all ${
                  active
                    ? "border-orange-500 bg-orange-500/10 ring-1 ring-orange-500/30"
                    : "border-zinc-800 bg-[#18181f] hover:border-zinc-700"
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-display text-lg text-zinc-100 leading-none">{p.name}</span>
                  {p.bonusDays > 0 && (
                    <span className="rounded-md bg-emerald-500/15 border border-emerald-500/30 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                      +{p.bonusDays}d
                    </span>
                  )}
                </div>
                <p className="text-xs font-bold text-orange-400 mt-1">{formatInr(p.price)}</p>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => handleSelectPlan("custom")}
            className={`rounded-xl border p-3 text-left transition-all ${
              isCustom
                ? "border-orange-500 bg-orange-500/10 ring-1 ring-orange-500/30"
                : "border-zinc-800 bg-[#18181f] hover:border-zinc-700"
            }`}
          >
            <div className="flex items-center justify-between gap-1">
              <span className="font-display text-lg text-zinc-100 leading-none">Custom Plan</span>
              <SlidersHorizontal className="h-3.5 w-3.5 text-zinc-400" />
            </div>
            <p className="text-[11px] text-zinc-400 mt-1">2M, 5M, or any days</p>
          </button>
        </div>
      </div>

      {/* Custom Months / Days Sub-Panel */}
      {isCustom && (
        <div className="rounded-xl border border-orange-500/30 bg-orange-500/[0.04] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-zinc-200">Custom Duration</span>
            <div className="flex flex-wrap gap-1.5">
              {[
                { label: "2 Months", unit: "months" as const, val: "2" },
                { label: "4 Months", unit: "months" as const, val: "4" },
                { label: "5 Months", unit: "months" as const, val: "5" },
                { label: "15 Days", unit: "days" as const, val: "15" },
                { label: "45 Days", unit: "days" as const, val: "45" },
              ].map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    setCustomUnit(preset.unit);
                    setCustomValue(preset.val);
                  }}
                  className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                    customUnit === preset.unit && customValue === preset.val
                      ? "border-orange-500 bg-orange-500/20 text-orange-300"
                      : "border-zinc-700 bg-[#18181f] text-zinc-300 hover:border-zinc-600"
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Duration Value *</label>
              <input
                type="number"
                inputMode="numeric"
                min={1}
                required
                value={customValue}
                onChange={(e) => setCustomValue(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Unit</label>
              <div className="grid grid-cols-2 gap-2">
                {(["months", "days"] as const).map((u) => (
                  <button
                    key={u}
                    type="button"
                    onClick={() => setCustomUnit(u)}
                    className={`rounded-xl border py-2.5 text-xs font-bold capitalize transition-colors ${
                      customUnit === u
                        ? "border-orange-500 bg-orange-500/20 text-orange-300"
                        : "border-zinc-800 bg-[#18181f] text-zinc-400"
                    }`}
                  >
                    {u}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Amount & Start Date */}
      <div className="grid gap-3.5 sm:grid-cols-2">
        <div>
          <label className={labelClass}>Paid Amount (₹) *</label>
          <input
            type="number"
            inputMode="numeric"
            min={0}
            required
            value={amountPaid}
            onChange={(e) => setAmountPaid(e.target.value)}
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass}>Join / Start Date</label>
          <input
            type="date"
            required
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className={inputClass}
          />
        </div>
      </div>

      {/* Bonus Days Row (Clean, spacious) */}
      <div>
        <label className={labelClass}>Bonus Days (Free Extra Validity)</label>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="number"
            inputMode="numeric"
            min={0}
            value={bonusDays}
            onChange={(e) => setBonusDays(e.target.value)}
            className="w-24 rounded-xl border border-zinc-800 bg-[#18181f] px-3.5 py-2.5 text-sm text-zinc-100 outline-none focus:border-orange-500"
          />
          {[0, 3, 5, 10, 15].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setBonusDays(String(d))}
              className={`rounded-xl border px-3 py-2.5 text-xs font-bold transition-colors ${
                Number(bonusDays) === d
                  ? "border-orange-500 bg-orange-500/20 text-orange-300"
                  : "border-zinc-800 bg-[#18181f] text-zinc-400 hover:text-zinc-200"
              }`}
            >
              {d === 0 ? "No Bonus" : `+${d}d`}
            </button>
          ))}
        </div>
      </div>

      {/* Batch & Payment Mode */}
      <div className="grid gap-3.5 sm:grid-cols-2">
        <div>
          <label className={labelClass}>Batch</label>
          <select
            value={batch}
            onChange={(e) => setBatch(e.target.value as typeof batch)}
            className={inputClass}
          >
            <option value="General">General Batch</option>
            <option value="Ladies Batch">Ladies Batch</option>
            <option value="Personal Training">Personal Training</option>
          </select>
        </div>

        <div>
          <label className={labelClass}>Payment Mode</label>
          <div className="grid grid-cols-3 gap-2">
            {(["UPI", "Cash", "Card"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setPaymentMode(mode)}
                className={`rounded-xl border py-2.5 text-xs font-bold transition-colors ${
                  paymentMode === mode
                    ? "border-orange-500 bg-orange-500/20 text-orange-300"
                    : "border-zinc-800 bg-[#18181f] text-zinc-400 hover:text-zinc-200"
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className={labelClass}>Referred By / Reference (Optional)</label>
          <input
            value={referredBy}
            onChange={(e) => setReferredBy(e.target.value)}
            placeholder="e.g. Friend Rohit, Coach, Instagram"
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass}>Notes (Optional)</label>
          <input
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="e.g. Discount given, goal: fat loss"
            className={inputClass}
          />
        </div>
      </div>

      {/* Live Expiry & Auto Reminder Preview */}
      <div className="rounded-xl border border-zinc-800 bg-[#16161d] p-4 space-y-2">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="flex items-center gap-1.5 text-zinc-400">
            <Calendar className="h-4 w-4 text-orange-400" />
            Expiry Date
          </span>
          <span className="font-display text-xl text-white tracking-wide">
            {formatDisplayDate(previewExpiry)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="flex items-center gap-1.5 text-zinc-400">
            <Sparkles className="h-4 w-4 text-amber-400" />
            Auto Reminder (1 Day Prior)
          </span>
          <span className="font-semibold text-amber-300">
            {formatDisplayDate(previewReminder)} (User + Owner)
          </span>
        </div>
        {parsedBonus > 0 && (
          <p className="flex items-center gap-1.5 text-[11px] text-emerald-400 pt-0.5">
            <Gift className="h-3.5 w-3.5" /> Includes +{parsedBonus} bonus days added!
          </p>
        )}
      </div>

      <label className="flex items-center gap-3 rounded-xl border border-zinc-800 bg-[#18181f] p-3.5 cursor-pointer">
        <input
          type="checkbox"
          checked={sendWelcome}
          onChange={(e) => setSendWelcome(e.target.checked)}
          className="h-4 w-4 accent-orange-500 rounded"
        />
        <span className="text-xs text-zinc-200">
          Send automatic <strong>Welcome + Receipt WhatsApp</strong> immediately on save
        </span>
      </label>

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs font-semibold text-rose-300">
          {error}
        </div>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="w-full flex items-center justify-center gap-2 rounded-xl bg-orange-500 hover:bg-orange-600 active:scale-95 py-3.5 px-6 font-display text-xl tracking-wider uppercase text-white shadow-lg shadow-orange-500/20 transition-all disabled:opacity-60 disabled:cursor-not-allowed"
      >
        {submitting && <Loader2 className="h-5 w-5 animate-spin" />}
        <span>{submitting ? "Saving & Sending WhatsApp..." : "Save Member & Send Welcome"}</span>
      </button>
    </form>
  );
}
