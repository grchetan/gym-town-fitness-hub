import { useMemo, useState } from "react";
import {
  CheckCircle2,
  Calendar,
  Gift,
  MessageCircle,
  Sparkles,
  UserPlus,
  AlertCircle,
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
}

export function QuickAddForm({ plans, onAdded, compact = false }: QuickAddFormProps) {
  const activePlans = useMemo(() => plans.filter((p) => p.active), [plans]);
  const initialPlan = activePlans[0] ?? plans[0];

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [batch, setBatch] = useState<"General" | "Ladies Batch" | "Personal Training">("General");
  const [selectedPlanId, setSelectedPlanId] = useState<string>(initialPlan?.id ?? "custom");
  const [amountPaid, setAmountPaid] = useState<string>(String(initialPlan?.price ?? 1000));
  const [paymentMode, setPaymentMode] = useState<"UPI" | "Cash" | "Card">("UPI");
  const [startDate, setStartDate] = useState<string>(() => getIstDateString(0));
  const [customDays, setCustomDays] = useState<string>("30");
  const [bonusDays, setBonusDays] = useState<string>(String(initialPlan?.bonusDays ?? 0));
  const [notes, setNotes] = useState("");
  const [sendWelcome, setSendWelcome] = useState(true);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<{
    member: GymMember;
    welcomeLog: MessageLog | null;
  } | null>(null);

  const selectedPlan = activePlans.find((p) => p.id === selectedPlanId) ?? null;
  const isCustom = selectedPlanId === "custom" || !selectedPlan;

  const durationMonths = isCustom ? null : selectedPlan.durationMonths;
  const durationDays = isCustom ? Math.max(1, Number(customDays) || 30) : selectedPlan.durationDays;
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
    setError("");
    setSubmitting(true);
    try {
      const res = await addMemberFn({
        data: {
          name: name.trim(),
          phone: phone.trim(),
          batch,
          planId: isCustom ? "custom" : selectedPlan.id,
          planName: isCustom ? `Custom (${durationDays} Days)` : selectedPlan.name,
          amountPaid: Math.max(0, Number(amountPaid) || 0),
          paymentMode,
          startDate,
          durationMonths,
          durationDays,
          bonusDays: parsedBonus,
          notes: notes.trim(),
          sendWelcome,
        },
      });
      setResult(res);
      setName("");
      setPhone("");
      setNotes("");
      onAdded?.(res.member, res.welcomeLog);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add member");
    } finally {
      setSubmitting(false);
    }
  }

  const inputClass =
    "w-full rounded-xl border border-white/10 bg-[#16161d] px-4 py-3 text-sm text-white placeholder-zinc-500 outline-none focus:border-primary focus:ring-1 focus:ring-primary";

  if (result) {
    const { member, welcomeLog } = result;
    const whatsappStatus = welcomeLog?.status;
    const fallbackText = `Welcome to Gym Town Fitness Hub, ${member.name}! Your ${member.planName} plan (${formatInr(member.amountPaid)}) is active from ${formatDisplayDate(member.startDate)} to ${formatDisplayDate(member.expiryDate)}.`;

    return (
      <div className="rounded-2xl border border-emerald-500/30 bg-[#121217] p-6 sm:p-8 space-y-5">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-400">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <div>
            <h3 className="font-display text-3xl text-white">Member Added!</h3>
            <p className="text-sm text-zinc-400">
              <strong className="text-white">{member.name}</strong> ({member.planName}) saved until{" "}
              <strong className="text-primary">{formatDisplayDate(member.expiryDate)}</strong>.
            </p>
          </div>
        </div>

        <div className="rounded-xl border border-white/10 bg-black/30 p-4 text-xs space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-zinc-400">Welcome WhatsApp Status:</span>
            <span
              className={`rounded-full px-2.5 py-0.5 font-bold uppercase ${
                whatsappStatus === "sent" || whatsappStatus === "queued"
                  ? "bg-emerald-500/15 text-emerald-400"
                  : !welcomeLog
                    ? "bg-zinc-700/40 text-zinc-300"
                    : "bg-amber-500/15 text-amber-300"
              }`}
            >
              {!welcomeLog ? "Skipped" : whatsappStatus}
            </span>
          </div>
          {welcomeLog?.error && (
            <p className="text-amber-300/90 flex items-center gap-1.5 pt-1">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              <span>{welcomeLog.error}</span>
            </p>
          )}
          <p className="text-zinc-400 pt-1">
            Auto Expiry Reminder scheduled for:{" "}
            <strong className="text-white">{formatDisplayDate(addDaysToDateString(member.expiryDate, -1))}</strong>
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => setResult(null)}
            className="skew-btn flex-1 bg-primary px-6 py-3.5 font-display text-lg uppercase tracking-wider text-white"
          >
            + Add Next Member
          </button>

          {whatsappStatus !== "sent" && whatsappStatus !== "queued" && (
            <a
              href={`https://wa.me/${member.phone}?text=${encodeURIComponent(fallbackText)}`}
              target="_blank"
              rel="noreferrer"
              className="flex items-center justify-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-xs font-bold text-emerald-300 hover:bg-emerald-500/20"
            >
              <MessageCircle className="h-4 w-4" />
              Send Manually on WA
            </a>
          )}
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className={`rounded-2xl border border-white/10 bg-[#121217] ${compact ? "p-5" : "p-6 sm:p-8"} space-y-5`}
    >
      <div className="flex items-center justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-primary">
            <UserPlus className="h-3.5 w-3.5" /> Fast Walk-In Entry
          </span>
          <h2 className="mt-1 font-display text-3xl text-white">Add New Member</h2>
        </div>
      </div>

      {/* Member Basic Info */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-400">
            Member Full Name *
          </label>
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Rohit Patidar"
            className={inputClass}
          />
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-400">
            WhatsApp Number *
          </label>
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
        <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-zinc-400">
          Select Plan
        </label>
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
                    ? "border-primary bg-primary/15 shadow-[0_0_20px_rgba(255,85,0,0.2)]"
                    : "border-white/10 bg-[#16161d] hover:border-white/25"
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-display text-lg text-white">{p.name}</span>
                  {p.bonusDays > 0 && (
                    <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                      +{p.bonusDays}d
                    </span>
                  )}
                </div>
                <p className="text-xs font-bold text-primary mt-0.5">{formatInr(p.price)}</p>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => handleSelectPlan("custom")}
            className={`rounded-xl border p-3 text-left transition-all ${
              isCustom
                ? "border-primary bg-primary/15 shadow-[0_0_20px_rgba(255,85,0,0.2)]"
                : "border-white/10 bg-[#16161d] hover:border-white/25"
            }`}
          >
            <span className="font-display text-lg text-white">Custom Days</span>
            <p className="text-xs text-zinc-400 mt-0.5">Any duration</p>
          </button>
        </div>
      </div>

      {/* Amount, Duration, Bonus, Start Date */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-400">
            Paid Amount (₹) *
          </label>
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

        {isCustom && (
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Plan Days *
            </label>
            <input
              type="number"
              inputMode="numeric"
              min={1}
              required
              value={customDays}
              onChange={(e) => setCustomDays(e.target.value)}
              className={inputClass}
            />
          </div>
        )}

        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-400">
            Join / Start Date
          </label>
          <input
            type="date"
            required
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className={inputClass}
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-400">
            Bonus Days (Free Extra)
          </label>
          <div className="flex items-center gap-2">
            <input
              type="number"
              inputMode="numeric"
              min={0}
              value={bonusDays}
              onChange={(e) => setBonusDays(e.target.value)}
              className={inputClass}
            />
            {[0, 5, 10].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setBonusDays(String(d))}
                className={`shrink-0 rounded-lg border px-2.5 py-2.5 text-xs font-bold ${
                  Number(bonusDays) === d
                    ? "border-primary bg-primary/20 text-primary"
                    : "border-white/10 bg-[#16161d] text-zinc-300"
                }`}
              >
                {d === 0 ? "0" : `+${d}`}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Batch & Payment Mode */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-400">
            Batch
          </label>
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
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-400">
            Payment Mode
          </label>
          <div className="grid grid-cols-3 gap-2">
            {(["UPI", "Cash", "Card"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setPaymentMode(mode)}
                className={`rounded-xl border py-3 text-xs font-bold transition-all ${
                  paymentMode === mode
                    ? "border-primary bg-primary/20 text-primary"
                    : "border-white/10 bg-[#16161d] text-zinc-400"
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div>
        <input
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Optional note (e.g. Discount given, goal: weight loss)"
          className={inputClass}
        />
      </div>

      {/* Live Expiry & Auto Reminder Preview */}
      <div className="rounded-xl border border-primary/25 bg-primary/[0.06] p-4 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="flex items-center gap-1.5 text-zinc-300">
            <Calendar className="h-4 w-4 text-primary" />
            Subscription Expiry Date:
          </span>
          <span className="font-display text-xl text-white tracking-wide">
            {formatDisplayDate(previewExpiry)}
          </span>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="flex items-center gap-1.5 text-zinc-400">
            <Sparkles className="h-4 w-4 text-amber-400" />
            Auto Reminder (1 Day Before):
          </span>
          <span className="font-semibold text-amber-300">
            {formatDisplayDate(previewReminder)} (User + Owner WA)
          </span>
        </div>
        {parsedBonus > 0 && (
          <p className="flex items-center gap-1.5 text-[11px] text-emerald-400">
            <Gift className="h-3.5 w-3.5" /> Includes +{parsedBonus} bonus days added to validity!
          </p>
        )}
      </div>

      <label className="flex items-center gap-3 rounded-xl border border-white/[0.07] bg-white/[0.02] p-3.5 cursor-pointer">
        <input
          type="checkbox"
          checked={sendWelcome}
          onChange={(e) => setSendWelcome(e.target.checked)}
          className="h-4 w-4 accent-[#ff5500]"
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
        className="skew-btn w-full bg-primary py-4 font-display text-2xl tracking-wider uppercase text-white shadow-[0_0_25px_rgba(255,85,0,0.35)] disabled:opacity-60"
      >
        {submitting ? "Saving & Sending WhatsApp..." : "Save Member & Send Welcome"}
      </button>
    </form>
  );
}
