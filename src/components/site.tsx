import { Link } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import {
  Phone,
  Mail,
  MapPin,
  Clock,
  MessageCircle,
  Menu,
  X,
  Check,
  Flame,
  ArrowRight,
  ShieldCheck,
  Instagram,
  Facebook,
  Youtube,
  Twitter,
} from "lucide-react";
import { CustomCursor } from "./cursor";
import { type GymPlan, formatInr } from "@/lib/gym-types";

export const GYM = {
  name: "Gym Town Fitness Hub",
  phone: "+91 98765 43210",
  whatsapp: "919876543210",
  email: "info@gymtownfitness.in",
  address: "Silicon City / Rajendra Nagar, Indore, Madhya Pradesh 452012",
  mapsUrl: "https://share.google/OzeHhqWYzWdJUNdVE",
  hours: "Mon–Sat: 5:00 AM – 11:00 PM · Sun: 6:00 AM – 12:00 PM",
  socials: [
    { name: "Instagram", icon: Instagram, url: "https://instagram.com/" },
    { name: "Facebook", icon: Facebook, url: "https://facebook.com/" },
    { name: "YouTube", icon: Youtube, url: "https://youtube.com/" },
    { name: "X (Twitter)", icon: Twitter, url: "https://x.com/" },
  ],
};

export const PLANS = [
  {
    name: "Monthly",
    price: "₹1,499",
    per: "/month",
    desc: "Perfect for beginners testing the waters",
    perks: [
      "Full gym & weights floor access",
      "Locker & shower room facilities",
      "1 Complimentary trainer orientation",
      "Basic fitness evaluation",
      "Free high-speed WiFi & parking",
    ],
  },
  {
    name: "Quarterly",
    price: "₹3,999",
    per: "/3 months",
    desc: "Most chosen by serious fitness seekers",
    hot: true,
    badge: "Most Popular",
    perks: [
      "Everything in Monthly Plan",
      "Customized Nutrition & Diet Chart",
      "4 One-on-one personal trainer sessions",
      "Bi-weekly InBody composition analysis",
      "Cardio & Functional training zones",
      "15 Days membership freeze option",
    ],
  },
  {
    name: "Half Yearly",
    price: "₹6,999",
    per: "/6 months",
    desc: "For consistent dedicated muscle building",
    perks: [
      "Everything in Quarterly Plan",
      "Unlimited Zumba, Yoga & HIIT batches",
      "Monthly progress consultation with Head Coach",
      "Steam bath access (2x / week)",
      "Free Gym Town shaker bottle",
      "30 Days membership freeze option",
    ],
  },
  {
    name: "Yearly Elite",
    price: "₹11,999",
    per: "/year",
    desc: "Ultimate all-inclusive transformation plan",
    hot: false,
    badge: "Best Value",
    perks: [
      "Full VIP 365-day all access",
      "8 Personal training sessions every month",
      "Clinical sports nutritionist consultation",
      "Complimentary Gym Town athletic kit & T-shirt",
      "Unlimited Steam bath & recovery lounge",
      "45 Days flexible membership freeze",
    ],
  },
];

const nav = [
  { to: "/", label: "Home" },
  { to: "/pricing", label: "Pricing" },
  { to: "/contact", label: "Contact" },
] as const;

export function Layout({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="relative min-h-screen bg-background text-foreground selection:bg-primary selection:text-white">
      {/* Interactive custom moving cursor */}
      <CustomCursor />

      {/* Top Header */}
      <header className="fixed inset-x-0 top-0 z-50 border-b border-white/[0.08] bg-[#09090b]/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4">
          <Link
            to="/"
            className="group flex items-center gap-2 font-display text-2xl tracking-wider sm:text-3xl"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-sm bg-primary font-display text-xl text-white shadow-[0_0_15px_rgba(255,85,0,0.5)]">
              GT
            </div>
            <span>
              GYM TOWN <span className="text-primary group-hover:text-[#ff7733] transition-colors">FITNESS HUB</span>
            </span>
          </Link>

          <nav className="hidden items-center gap-8 lg:flex">
            {nav.map((n) => (
              <Link
                key={n.to}
                to={n.to}
                className="relative text-sm font-semibold uppercase tracking-widest text-zinc-400 transition-colors hover:text-white after:absolute after:-bottom-1 after:left-0 after:h-[2px] after:w-0 after:bg-primary after:transition-all hover:after:w-full"
                activeProps={{ className: "text-primary after:w-full" }}
                activeOptions={{ exact: true }}
              >
                {n.label}
              </Link>
            ))}

            <Link
              to="/contact"
              className="skew-btn flex items-center gap-2 bg-primary px-6 py-2.5 text-sm font-bold uppercase tracking-wider text-white shadow-[0_0_20px_rgba(255,85,0,0.35)] hover:shadow-[0_0_30px_rgba(255,85,0,0.6)]"
            >
              <Flame className="h-4 w-4" />
              <span>Join Now</span>
            </Link>
          </nav>

          <button
            aria-label="Toggle Navigation"
            className="flex h-10 w-10 items-center justify-center rounded-md border border-white/10 bg-white/5 text-white lg:hidden"
            onClick={() => setOpen(!open)}
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {/* Mobile menu dropdown */}
        {open && (
          <div className="border-t border-white/10 bg-[#09090b]/95 px-6 py-6 backdrop-blur-2xl lg:hidden">
            <div className="flex flex-col gap-5">
              {nav.map((n) => (
                <Link
                  key={n.to}
                  to={n.to}
                  onClick={() => setOpen(false)}
                  className="font-display text-2xl tracking-wide text-zinc-300 hover:text-primary transition-colors"
                >
                  {n.label}
                </Link>
              ))}
              <Link
                to="/contact"
                onClick={() => setOpen(false)}
                className="skew-btn mt-2 flex items-center justify-center gap-2 bg-primary py-3 font-display text-xl tracking-wider text-white"
              >
                <Flame className="h-5 w-5" />
                <span>Book Free Trial</span>
              </Link>
            </div>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="relative z-10">{children}</main>

      {/* Footer */}
      <Footer />

      {/* WhatsApp Floating CTA */}
      <a
        href={`https://wa.me/${GYM.whatsapp}?text=${encodeURIComponent("Hi Gym Town! I'm interested in gym membership details.")}`}
        target="_blank"
        rel="noreferrer"
        className="fixed bottom-6 right-6 z-50 flex items-center gap-2 rounded-full bg-[#25D366] px-4 py-2.5 font-sans text-xs sm:text-sm font-semibold text-white shadow-[0_4px_16px_rgba(0,0,0,0.4)] transition-all hover:scale-105 hover:bg-[#20ba59]"
      >
        <MessageCircle className="h-4 w-4" />
        <span>WhatsApp Us</span>
      </a>
    </div>
  );
}

function Footer() {
  return (
    <footer className="relative border-t border-white/[0.08] bg-[#0c0c10] pt-16 pb-12">
      <div className="mx-auto grid max-w-7xl gap-12 px-5 sm:grid-cols-2 lg:grid-cols-4">
        {/* Brand */}
        <div className="sm:col-span-2 lg:col-span-1">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-sm bg-primary font-display text-xl text-white">
              GT
            </div>
            <h3 className="font-display text-3xl tracking-wider text-white">
              GYM TOWN <span className="text-primary">FITNESS</span>
            </h3>
          </div>
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-zinc-400">
            Indore’s premier high-energy fitness destination. Built with world-class biomechanical machines, certified trainers, and relentless energy.
          </p>
          <div className="mt-6 flex items-center gap-3">
            {GYM.socials.map((s) => {
              const Icon = s.icon;
              return (
                <a
                  key={s.name}
                  href={s.url}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={s.name}
                  className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/5 text-zinc-400 transition-all hover:border-primary hover:bg-primary/20 hover:text-primary"
                >
                  <Icon className="h-4 w-4" />
                </a>
              );
            })}
          </div>
        </div>

        {/* Quick Links */}
        <div>
          <h4 className="font-display text-xl tracking-wider text-white">Quick Navigation</h4>
          <ul className="mt-4 space-y-2.5 text-sm text-zinc-400">
            <li>
              <Link to="/" className="hover:text-primary transition-colors flex items-center gap-1.5">
                <ArrowRight className="h-3 w-3 text-primary" /> Home
              </Link>
            </li>
            <li>
              <Link to="/pricing" className="hover:text-primary transition-colors flex items-center gap-1.5">
                <ArrowRight className="h-3 w-3 text-primary" /> Membership Plans
              </Link>
            </li>
            <li>
              <Link to="/contact" className="hover:text-primary transition-colors flex items-center gap-1.5">
                <ArrowRight className="h-3 w-3 text-primary" /> Free Trial & Location
              </Link>
            </li>
            <li>
              <a href="#trainers" className="hover:text-primary transition-colors flex items-center gap-1.5">
                <ArrowRight className="h-3 w-3 text-primary" /> Certified Trainers
              </a>
            </li>
          </ul>
        </div>

        {/* Timings */}
        <div>
          <h4 className="font-display text-xl tracking-wider text-white">Hub Hours</h4>
          <div className="mt-4 space-y-3 text-sm text-zinc-400">
            <div className="flex items-start gap-2.5">
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <div>
                <p className="font-semibold text-zinc-200">Monday – Saturday</p>
                <p className="text-xs text-zinc-400">5:00 AM – 11:00 PM</p>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <div>
                <p className="font-semibold text-zinc-200">Sunday Recovery</p>
                <p className="text-xs text-zinc-400">6:00 AM – 12:00 PM</p>
              </div>
            </div>
            <div className="rounded-md border border-white/5 bg-white/[0.02] p-3">
              <p className="text-xs font-semibold text-primary uppercase tracking-wider">Ladies Batch Timings</p>
              <p className="mt-1 text-xs text-zinc-400">11:00 AM – 1:00 PM & 4:00 PM – 5:30 PM</p>
            </div>
          </div>
        </div>

        {/* Contact info */}
        <div>
          <h4 className="font-display text-xl tracking-wider text-white">Location & Contact</h4>
          <div className="mt-4 space-y-3 text-sm text-zinc-400">
            <p className="flex items-start gap-2.5">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <span>{GYM.address}</span>
            </p>
            <p className="flex items-center gap-2.5">
              <Phone className="h-4 w-4 shrink-0 text-primary" />
              <a href={`tel:${GYM.phone}`} className="hover:text-primary transition-colors">{GYM.phone}</a>
            </p>
            <p className="flex items-center gap-2.5">
              <Mail className="h-4 w-4 shrink-0 text-primary" />
              <a href={`mailto:${GYM.email}`} className="hover:text-primary transition-colors">{GYM.email}</a>
            </p>
          </div>
        </div>
      </div>

      <div className="mx-auto mt-14 max-w-7xl border-t border-white/[0.06] px-5 pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-zinc-500">
        <p>© {new Date().getFullYear()} Gym Town Fitness Hub, Indore. All Rights Reserved.</p>
        <div className="flex items-center gap-4">
          <Link to="/admin" className="text-zinc-500 hover:text-primary transition-colors">
            Owner Portal
          </Link>
          <span className="text-zinc-700">•</span>
          <p className="flex items-center gap-1">
            Made for fitness champions <Flame className="h-3.5 w-3.5 text-primary" /> Indore
          </p>
        </div>
      </div>
    </footer>
  );
}

export function SectionTitle({
  kicker,
  title,
  sub,
}: {
  kicker: string;
  title: ReactNode;
  sub?: string;
}) {
  return (
    <div className="mb-14">
      <div className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3.5 py-1 text-xs font-bold uppercase tracking-[0.25em] text-primary">
        <span className="h-1.5 w-1.5 rounded-full bg-primary animate-pulse" />
        {kicker}
      </div>
      <h2 className="mt-3 font-display text-4xl sm:text-5xl md:text-6xl tracking-wide text-white">
        {title}
      </h2>
      {sub && <p className="mt-3 max-w-2xl text-base text-zinc-400">{sub}</p>}
    </div>
  );
}

export function PricingGrid({ plans }: { plans?: GymPlan[] }) {
  const items = plans?.length
    ? plans.map((p) => ({
        name: p.name,
        price: formatInr(p.price),
        per: p.perLabel,
        desc: p.description,
        hot: p.hot,
        badge: p.badge,
        bonusDays: p.bonusDays,
        perks: p.perks,
      }))
    : PLANS.map((p) => ({ ...p, bonusDays: 0, badge: p.badge ?? null, hot: Boolean(p.hot) }));

  return (
    <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-4">
      {items.map((p) => (
        <div
          key={p.name}
          className={`interactive-card relative flex flex-col rounded-xl border p-7 transition-all duration-300 ${
            p.hot
              ? "border-primary bg-gradient-to-b from-[#1a120e] via-[#14141a] to-[#0f0f14] shadow-[0_0_35px_rgba(255,85,0,0.2)]"
              : "border-white/[0.08] bg-[#121217] hover:border-white/20 hover:bg-[#16161d]"
          }`}
        >
          {(p.hot || p.badge) && (
            <span className="absolute -top-3.5 left-6 rounded-full bg-primary px-4 py-1 text-[11px] font-bold uppercase tracking-wider text-white shadow-[0_0_15px_rgba(255,85,0,0.6)]">
              {p.badge || "Most Popular"}
            </span>
          )}

          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-3xl tracking-wide text-white">{p.name}</h3>
            {p.bonusDays > 0 && (
              <span className="rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2.5 py-0.5 text-[10px] font-bold text-emerald-300">
                +{p.bonusDays}d Bonus
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-zinc-400 min-h-[32px]">{p.desc}</p>

          <div className="mt-6 flex items-baseline gap-1">
            <span className="font-display text-5xl sm:text-6xl text-primary">{p.price}</span>
            <span className="text-sm text-zinc-400">{p.per}</span>
          </div>

          <div className="mt-6 h-px w-full bg-white/[0.08]" />

          <ul className="mt-6 flex-1 space-y-3 text-sm text-zinc-300">
            {p.perks.map((k) => (
              <li key={k} className="flex items-start gap-2.5">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <span>{k}</span>
              </li>
            ))}
          </ul>

          <Link
            to="/contact"
            className={`skew-btn mt-8 flex items-center justify-center gap-2 py-3.5 text-center font-display text-lg tracking-wider uppercase ${
              p.hot
                ? "bg-primary text-white shadow-[0_0_20px_rgba(255,85,0,0.35)]"
                : "border border-white/15 bg-white/5 text-zinc-200 hover:border-primary hover:bg-primary hover:text-white"
            }`}
          >
            <span>Choose {p.name}</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      ))}
    </div>
  );
}

export function EnquiryForm() {
  const [sent, setSent] = useState(false);
  const [err, setErr] = useState("");

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const name = String(f.get("name") || "").trim().slice(0, 100);
    const phone = String(f.get("phone") || "").trim();
    const plan = String(f.get("plan") || "");
    const msg = String(f.get("message") || "").trim().slice(0, 500);

    if (!name) return setErr("Please enter your full name");
    if (!/^[0-9+\s-]{10,15}$/.test(phone)) return setErr("Please enter a valid 10-digit mobile number");

    setErr("");
    const text = `*Gym Town Fitness Hub - Enquiry*\n\n*Name:* ${name}\n*Phone:* ${phone}\n*Interested Plan:* ${plan}\n*Goal/Message:* ${msg || "Looking for gym membership & free trial"}`;
    window.open(`https://wa.me/${GYM.whatsapp}?text=${encodeURIComponent(text)}`, "_blank");
    setSent(true);
    e.currentTarget.reset();
  }

  const inputClass =
    "w-full rounded-md border border-white/10 bg-[#16161d] px-4 py-3.5 text-sm text-white placeholder-zinc-500 outline-none transition-all focus:border-primary focus:bg-[#1a1a24] focus:ring-1 focus:ring-primary";

  return (
    <form
      onSubmit={submit}
      className="relative rounded-2xl border border-white/[0.08] bg-[#121217] p-8 shadow-2xl backdrop-blur-xl"
    >
      <div className="flex items-center gap-2 text-primary font-bold text-xs uppercase tracking-widest">
        <Flame className="h-4 w-4" /> Free Trial Session
      </div>
      <h3 className="mt-1 font-display text-3xl sm:text-4xl text-white">
        Claim Your <span className="text-primary">Free Day Pass</span>
      </h3>
      <p className="mt-2 text-sm text-zinc-400">
        Experience the gym floor, modern equipment, and meet our coaches free of charge.
      </p>

      <div className="mt-6 space-y-4">
        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-400">
            Full Name *
          </label>
          <input
            name="name"
            placeholder="e.g. Ankit Sharma"
            required
            className={inputClass}
            maxLength={100}
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-400">
            WhatsApp Phone Number *
          </label>
          <input
            name="phone"
            type="tel"
            placeholder="e.g. +91 98765 43210"
            required
            className={inputClass}
            maxLength={15}
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-400">
            Interested In
          </label>
          <select name="plan" className={inputClass} defaultValue="Free Trial Day Pass">
            <option value="Free Trial Day Pass">Free Trial Day Pass (100% Free)</option>
            {PLANS.map((p) => (
              <option key={p.name} value={p.name}>
                {p.name} Membership ({p.price})
              </option>
            ))}
            <option value="Personal Training Special">Personal Training (1-on-1)</option>
            <option value="Ladies Batch Enquiry">Ladies Batch (Zumba / Cardio)</option>
          </select>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-400">
            Your Fitness Goal (Optional)
          </label>
          <textarea
            name="message"
            placeholder="Fat loss, muscle gain, strength training, general fitness..."
            rows={3}
            className={inputClass}
            maxLength={500}
          />
        </div>

        {err && <p className="text-sm font-semibold text-rose-500">{err}</p>}
        {sent && (
          <div className="flex items-center gap-2 rounded-md bg-emerald-500/10 border border-emerald-500/30 p-3 text-sm text-emerald-400">
            <ShieldCheck className="h-5 w-5 shrink-0" />
            <span>Thank you! Your enquiry has been sent. We look forward to seeing you!</span>
          </div>
        )}

        <button
          type="submit"
          className="skew-btn w-full bg-primary py-4 font-display text-xl uppercase tracking-wider text-white shadow-[0_0_25px_rgba(255,85,0,0.35)] hover:shadow-[0_0_35px_rgba(255,85,0,0.6)]"
        >
          Send Enquiry & Book Pass
        </button>
      </div>
    </form>
  );
}
