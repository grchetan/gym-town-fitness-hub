import { useState } from "react";
import { X, Gift, RefreshCw, Edit3, Plus } from "lucide-react";
import {
  type GymMember,
  type GymPlan,
  calculateExpiryDate,
  formatDisplayDate,
  formatInr,
  getIstDateString,
} from "@/lib/gym-types";
import {
  addBonusDaysFn,
  renewMemberFn,
  updateMemberFn,
  upsertPlanFn,
} from "@/server/admin-fns";

export function RenewMemberModal({
  member,
  plans,
  onClose,
  onDone,
}: {
  member: GymMember;
  plans: GymPlan[];
  onClose: () => void;
  onDone: () => void;
}) {
  const activePlans = plans.filter((p) => p.active);
  const initialPlan = activePlans.find((p) => p.id === member.planId) ?? activePlans[0];
  const [planId, setPlanId] = useState(initialPlan?.id ?? "custom");
  const [amountPaid, setAmountPaid] = useState(String(initialPlan?.price ?? member.amountPaid));
  const [bonusDays, setBonusDays] = useState(String(initialPlan?.bonusDays ?? 0));
  const [customDays, setCustomDays] = useState("30");
  const [paymentMode, setPaymentMode] = useState<"UPI" | "Cash" | "Card">(member.paymentMode);
  const [startFrom, setStartFrom] = useState<"expiry" | "today">("expiry");
  const [sendWhatsapp, setSendWhatsapp] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const plan = activePlans.find((p) => p.id === planId);
  const isCustom = !plan || planId === "custom";
  const today = getIstDateString(0);
  const baseStart = startFrom === "expiry" && member.expiryDate >= today ? member.expiryDate : today;
  const previewExpiry = calculateExpiryDate(
    baseStart,
    isCustom ? Math.max(1, Number(customDays) || 30) : plan.durationDays,
    isCustom ? null : plan.durationMonths,
    Math.max(0, Number(bonusDays) || 0),
  );

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      await renewMemberFn({
        data: {
          memberId: member.id,
          planId: isCustom ? "custom" : plan.id,
          planName: isCustom ? `Custom (${Number(customDays) || 30} Days)` : plan.name,
          amountPaid: Math.max(0, Number(amountPaid) || 0),
          paymentMode,
          durationMonths: isCustom ? null : plan.durationMonths,
          durationDays: isCustom ? Math.max(1, Number(customDays) || 30) : plan.durationDays,
          bonusDays: Math.max(0, Number(bonusDays) || 0),
          startFrom,
          sendWhatsapp,
        },
      });
      onDone();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Renew failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 p-0 sm:p-4 backdrop-blur-sm">
      <form
        onSubmit={submit}
        className="w-full max-w-lg rounded-t-2xl sm:rounded-2xl border border-white/10 bg-[#121217] p-6 space-y-4 max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-primary">Renew Plan</p>
            <h3 className="font-display text-2xl text-white">{member.name}</h3>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/10">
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
              className={`rounded-xl border p-2.5 text-left text-xs ${
                planId === p.id ? "border-primary bg-primary/15 text-white" : "border-white/10 bg-[#16161d] text-zinc-300"
              }`}
            >
              <p className="font-bold">{p.name}</p>
              <p className="text-primary">{formatInr(p.price)}</p>
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-xs text-zinc-400">Amount Paid (₹)</label>
            <input
              type="number"
              required
              value={amountPaid}
              onChange={(e) => setAmountPaid(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-[#16161d] px-3 py-2.5 text-sm text-white outline-none focus:border-primary"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-zinc-400">Bonus Days</label>
            <input
              type="number"
              min={0}
              value={bonusDays}
              onChange={(e) => setBonusDays(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-[#16161d] px-3 py-2.5 text-sm text-white outline-none focus:border-primary"
            />
          </div>
        </div>

        {isCustom && (
          <div>
            <label className="mb-1 block text-xs text-zinc-400">Custom Days</label>
            <input
              type="number"
              min={1}
              value={customDays}
              onChange={(e) => setCustomDays(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-[#16161d] px-3 py-2.5 text-sm text-white outline-none focus:border-primary"
            />
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-xs text-zinc-400">Extend From</label>
            <select
              value={startFrom}
              onChange={(e) => setStartFrom(e.target.value as "expiry" | "today")}
              className="w-full rounded-xl border border-white/10 bg-[#16161d] px-3 py-2.5 text-sm text-white outline-none focus:border-primary"
            >
              <option value="expiry">Current Expiry ({formatDisplayDate(member.expiryDate)})</option>
              <option value="today">Today ({formatDisplayDate(today)})</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs text-zinc-400">Payment Mode</label>
            <select
              value={paymentMode}
              onChange={(e) => setPaymentMode(e.target.value as "UPI" | "Cash" | "Card")}
              className="w-full rounded-xl border border-white/10 bg-[#16161d] px-3 py-2.5 text-sm text-white outline-none focus:border-primary"
            >
              <option value="UPI">UPI</option>
              <option value="Cash">Cash</option>
              <option value="Card">Card</option>
            </select>
          </div>
        </div>

        <div className="rounded-xl border border-primary/25 bg-primary/10 p-3 text-xs flex items-center justify-between">
          <span className="text-zinc-300">New Expiry Date:</span>
          <strong className="font-display text-lg text-white">{formatDisplayDate(previewExpiry)}</strong>
        </div>

        <label className="flex items-center gap-2.5 text-xs text-zinc-300 cursor-pointer">
          <input
            type="checkbox"
            checked={sendWhatsapp}
            onChange={(e) => setSendWhatsapp(e.target.checked)}
            className="h-4 w-4 accent-[#ff5500]"
          />
          Send renewal confirmation on WhatsApp
        </label>

        {error && <p className="text-xs text-rose-400">{error}</p>}

        <button
          type="submit"
          disabled={loading}
          className="skew-btn w-full bg-primary py-3.5 font-display text-xl uppercase tracking-wider text-white flex items-center justify-center gap-2"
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
  onDone: () => void;
}) {
  const [days, setDays] = useState("5");
  const [loading, setLoading] = useState(false);

  async function apply(extraDays: number) {
    setLoading(true);
    try {
      await addBonusDaysFn({ data: { memberId: member.id, extraDays } });
      onDone();
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 p-0 sm:p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-t-2xl sm:rounded-2xl border border-white/10 bg-[#121217] p-6 space-y-4">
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
          <strong className="text-primary">{formatDisplayDate(member.expiryDate)}</strong>
        </p>

        <div className="grid grid-cols-4 gap-2">
          {[3, 5, 7, 15].map((d) => (
            <button
              key={d}
              type="button"
              disabled={loading}
              onClick={() => void apply(d)}
              className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 py-3 font-display text-xl text-emerald-300 hover:bg-emerald-500/20"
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
            className="flex-1 rounded-xl border border-white/10 bg-[#16161d] px-3 py-2.5 text-sm text-white outline-none focus:border-primary"
          />
          <button
            type="button"
            disabled={loading}
            onClick={() => void apply(Math.max(1, Number(days) || 1))}
            className="rounded-xl bg-primary px-5 py-2.5 text-xs font-bold uppercase text-white"
          >
            Add Days
          </button>
        </div>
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
        className="w-full max-w-md rounded-t-2xl sm:rounded-2xl border border-white/10 bg-[#121217] p-6 space-y-4"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Edit3 className="h-4 w-4 text-primary" />
            <h3 className="font-display text-2xl text-white">Edit Member</h3>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-zinc-400 hover:text-white">
            <X className="h-5 w-5" />
          </button>
        </div>

        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          placeholder="Name"
          className="w-full rounded-xl border border-white/10 bg-[#16161d] px-3.5 py-2.5 text-sm text-white outline-none focus:border-primary"
        />
        <input
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          required
          placeholder="Phone"
          className="w-full rounded-xl border border-white/10 bg-[#16161d] px-3.5 py-2.5 text-sm text-white outline-none focus:border-primary"
        />
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-xs text-zinc-400">Amount Paid (₹)</label>
            <input
              type="number"
              value={amountPaid}
              onChange={(e) => setAmountPaid(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-[#16161d] px-3 py-2.5 text-sm text-white outline-none focus:border-primary"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-zinc-400">Expiry Date</label>
            <input
              type="date"
              value={expiryDate}
              onChange={(e) => setExpiryDate(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-[#16161d] px-3 py-2.5 text-sm text-white outline-none focus:border-primary"
            />
          </div>
        </div>
        <select
          value={batch}
          onChange={(e) => setBatch(e.target.value as GymMember["batch"])}
          className="w-full rounded-xl border border-white/10 bg-[#16161d] px-3.5 py-2.5 text-sm text-white outline-none focus:border-primary"
        >
          <option value="General">General Batch</option>
          <option value="Ladies Batch">Ladies Batch</option>
          <option value="Personal Training">Personal Training</option>
        </select>
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={2}
          placeholder="Notes"
          className="w-full rounded-xl border border-white/10 bg-[#16161d] px-3.5 py-2.5 text-sm text-white outline-none focus:border-primary"
        />

        <button
          type="submit"
          disabled={loading}
          className="skew-btn w-full bg-primary py-3 font-display text-xl uppercase text-white"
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
        className="w-full max-w-lg rounded-t-2xl sm:rounded-2xl border border-white/10 bg-[#121217] p-6 space-y-4 max-h-[90vh] overflow-y-auto"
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
            <label className="mb-1 block text-xs text-zinc-400">Plan Name *</label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Quarterly"
              className="w-full rounded-xl border border-white/10 bg-[#16161d] px-3 py-2.5 text-sm text-white outline-none focus:border-primary"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-zinc-400">Price (₹) *</label>
            <input
              type="number"
              required
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-[#16161d] px-3 py-2.5 text-sm text-white outline-none focus:border-primary"
            />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="mb-1 block text-xs text-zinc-400">Months (optional)</label>
            <input
              type="number"
              min={1}
              value={durationMonths}
              onChange={(e) => setDurationMonths(e.target.value)}
              placeholder="1, 3, 6..."
              className="w-full rounded-xl border border-white/10 bg-[#16161d] px-3 py-2.5 text-sm text-white outline-none focus:border-primary"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-zinc-400">Days *</label>
            <input
              type="number"
              min={1}
              required
              value={durationDays}
              onChange={(e) => setDurationDays(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-[#16161d] px-3 py-2.5 text-sm text-white outline-none focus:border-primary"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-zinc-400">Bonus Days</label>
            <input
              type="number"
              min={0}
              value={bonusDays}
              onChange={(e) => setBonusDays(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-[#16161d] px-3 py-2.5 text-sm text-white outline-none focus:border-primary"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-xs text-zinc-400">Suffix Label</label>
            <input
              value={perLabel}
              onChange={(e) => setPerLabel(e.target.value)}
              placeholder="/month"
              className="w-full rounded-xl border border-white/10 bg-[#16161d] px-3 py-2.5 text-sm text-white outline-none focus:border-primary"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-zinc-400">Highlight Badge</label>
            <input
              value={badge}
              onChange={(e) => setBadge(e.target.value)}
              placeholder="Most Popular"
              className="w-full rounded-xl border border-white/10 bg-[#16161d] px-3 py-2.5 text-sm text-white outline-none focus:border-primary"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs text-zinc-400">Short Description</label>
          <input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full rounded-xl border border-white/10 bg-[#16161d] px-3 py-2.5 text-sm text-white outline-none focus:border-primary"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs text-zinc-400">Perks (one per line)</label>
          <textarea
            rows={4}
            value={perksText}
            onChange={(e) => setPerksText(e.target.value)}
            className="w-full rounded-xl border border-white/10 bg-[#16161d] px-3 py-2.5 text-xs text-white outline-none focus:border-primary"
          />
        </div>

        <div className="flex items-center gap-6 text-xs text-zinc-300">
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={hot} onChange={(e) => setHot(e.target.checked)} className="accent-[#ff5500]" />
            Highlight Card (Popular)
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} className="accent-[#ff5500]" />
            Visible on Website
          </label>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="skew-btn w-full bg-primary py-3.5 font-display text-xl uppercase text-white flex items-center justify-center gap-2"
        >
          <Plus className="h-4 w-4" />
          <span>{loading ? "Saving..." : "Save Plan & Update Site"}</span>
        </button>
      </form>
    </div>
  );
}
