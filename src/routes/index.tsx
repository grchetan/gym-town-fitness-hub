import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Layout, SectionTitle, PricingGrid, EnquiryForm, GYM } from "@/components/site";
import { getPublicPlansFn } from "@/server/admin-fns";
import {
  Flame,
  Award,
  Dumbbell,
  Users,
  Trophy,
  CheckCircle2,
  Calendar,
  Clock,
  Sparkles,
  ArrowRight,
  ShieldCheck,
  Star,
  Activity,
  HeartPulse,
  MapPin,
  Phone,
} from "lucide-react";

import h1 from "@/assets/hero1.jpg";
import h2 from "@/assets/hero2.jpg";
import h3 from "@/assets/hero3.jpg";

import trainer1 from "@/assets/trainer1.jpg";
import trainer2 from "@/assets/trainer2.jpg";
import trainer3 from "@/assets/trainer3.jpg";
import trainer4 from "@/assets/trainer4.jpg";

import facilityWeights from "@/assets/facility-weights.jpg";
import facilityCardio from "@/assets/facility-cardio.jpg";
import facilityCrossfit from "@/assets/facility-crossfit.jpg";
import facilityBoxing from "@/assets/facility-boxing.jpg";

import avatar1 from "@/assets/avatar1.jpg";
import avatar2 from "@/assets/avatar2.jpg";
import avatar3 from "@/assets/avatar3.jpg";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Gym Town Fitness Hub — Best Premium Gym in Indore" },
      {
        name: "description",
        content:
          "Indore's highest rated fitness hub. Heavy duty machines, certified personal trainers, Zumba, CrossFit & affordable memberships.",
      },
      { property: "og:title", content: "Gym Town Fitness Hub — Best Gym in Indore" },
      {
        property: "og:description",
        content: "Train hard at Indore's most energetic fitness hub. Book your free trial session.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: async () => {
    try {
      return { plans: await getPublicPlansFn() };
    } catch {
      return { plans: [] };
    }
  },
  component: Index,
});

const slides = [
  {
    img: h1,
    badge: "Indore's Premier Strength Facility",
    top: "Forge Your",
    big: "Iron Body",
    sub: "60+ Biomechanical machines, certified strength coaches, and a culture built on real transformations.",
  },
  {
    img: h2,
    badge: "High-Intensity Fitness Arena",
    top: "Ignite Your",
    big: "Metabolism",
    sub: "HIIT, Ladies Zumba & functional calisthenics classes crafted for maximum fat burn and stamina.",
  },
  {
    img: h3,
    badge: "100% Free First Day Pass",
    top: "Begin Your",
    big: "Evolution",
    sub: "Join Silicon City / Rajendra Nagar's top rated fitness center today. Claim your 1-day pass with zero obligations.",
  },
];

const features = [
  {
    num: "01",
    title: "Elite Personal Training",
    desc: "1-on-1 science-backed workout plans tailored specifically to your body type, goals, and schedule.",
    icon: Dumbbell,
  },
  {
    num: "02",
    title: "Heavy Biomechanical Equipment",
    desc: "Imported plate-loaded machines, Olympic barbells, and free weights up to 50 kg for serious muscle hypertrophy.",
    icon: Trophy,
  },
  {
    num: "03",
    title: "Dynamic Group Batches",
    desc: "High-energy cardio, Zumba, functional CrossFit, and boxing drills led by certified instructors.",
    icon: Flame,
  },
  {
    num: "04",
    title: "Custom Nutrition Blueprints",
    desc: "Personalized diet charts based on realistic Indian vegetarian and non-vegetarian food preferences.",
    icon: HeartPulse,
  },
];

const facilities = [
  {
    title: "Heavy Free Weights & Strength Arena",
    category: "Muscle & Hypertrophy",
    desc: "Equipped with power racks, dumbbell racks up to 50 kg, cable crossovers, and plate-loaded leg presses.",
    img: facilityWeights,
    tags: ["Olympic Barbells", "50kg Dumbbells", "Power Racks"],
  },
  {
    title: "Cardio Cinema & Aerobic Deck",
    category: "Fat Loss & Endurance",
    desc: "Commercial treadmills with incline, assault bikes, elliptical cross-trainers, and rowing machines.",
    img: facilityCardio,
    tags: ["Assault Bikes", "Touchscreen Treadmills", "Rowers"],
  },
  {
    title: "Functional Cross-Rig & Calisthenics",
    category: "Agility & Core",
    desc: "Kettlebells, battle ropes, plyometric jump boxes, slam balls, and monkey bars for functional power.",
    img: facilityCrossfit,
    tags: ["Battle Ropes", "Plyo Boxes", "Kettlebells"],
  },
  {
    title: "Combat Boxing & Heavy Bags",
    category: "Cardio & Stamina",
    desc: "Dedicated heavy punching bags and boxing speedball setup for endurance, reflexes, and stress relief.",
    img: facilityBoxing,
    tags: ["Heavy Bags", "Speedball", "Boxing Gloves"],
  },
];

const trainersData = [
  {
    name: "Rahul Verma",
    role: "Head Coach · Strength & Conditioning",
    exp: "10+ Yrs Exp",
    specialty: "Powerlifting & Hypertrophy Specialist",
    certs: ["ACE Certified", "K11 Master Trainer"],
    img: trainer1,
    bio: "Coached 400+ clients to athletic excellence and physique transformations. Specialist in deadlift & squat mechanics.",
  },
  {
    name: "Priya Sharma",
    role: "Lead Instructor · Zumba & Yoga",
    exp: "6+ Yrs Exp",
    specialty: "Aerobic Fat Loss & Flexibility",
    certs: ["ZIN Licensed", "Yoga Alliance 500H"],
    img: trainer2,
    bio: "Head of our exclusive Ladies Batches. Combines high-octane Bollywood Zumba with restorative flow yoga.",
  },
  {
    name: "Aman Yadav",
    role: "Senior Coach · Bodybuilding",
    exp: "8+ Yrs Exp",
    specialty: "Contest Prep & Muscle Sculpting",
    certs: ["IFBB Pro Card Coach", "ACSM Specialist"],
    img: trainer3,
    bio: "Former State Men's Physique medalist. Expert in isolating muscle groups, progressive overload, and hypertrophy.",
  },
  {
    name: "Sneha Jain",
    role: "Chief Sports Nutritionist",
    exp: "5+ Yrs Exp",
    specialty: "Metabolic Reset & Macro Planning",
    certs: ["M.Sc. Sports Nutrition", "Clinical Dietitian"],
    img: trainer4,
    bio: "Crafts practical Indian meal strategies for sustainable weight loss without extreme starvation diets.",
  },
];

const schedule = [
  { time: "5:30 AM", title: "Morning Strength & Iron Flow", batch: "General", days: "Mon – Sat" },
  { time: "7:00 AM", title: "Zumba Aerobics (Ladies Exclusive)", batch: "Ladies Only", days: "Mon / Wed / Fri" },
  { time: "8:00 AM", title: "Power Yoga & Deep Mobility", batch: "All Levels", days: "Tue / Thu / Sat" },
  { time: "11:00 AM", title: "Ladies Strength & Cardio Circuit", batch: "Ladies Batch", days: "Mon – Sat" },
  { time: "6:00 PM", title: "CrossFit / MetCon Conditioning", batch: "Intense", days: "Mon – Sat" },
  { time: "7:30 PM", title: "Core & Functional Bodybuilding", batch: "General", days: "Mon / Wed / Fri" },
  { time: "8:30 PM", title: "Boxing & Bag Striking Drills", batch: "Combat", days: "Tue / Thu" },
];

const amenities = [
  "Fully Air-Conditioned Workout Floors",
  "Luxury Steam Bath & Recovery Room",
  "Spacious Lockers & Private Showers",
  "Dedicated Exclusive Ladies Batches",
  "Certified Multi-Disciplinary Trainers",
  "Nutritional Supplement & Juice Bar",
  "Medical-Grade InBody Composition Analyzer",
  "Surround High-Bass Sound System",
  "Ample Valet & Free Parking Space",
  "24/7 CCTV Monitored Secure Campus",
  "Multi-Stage RO Mineral Drinking Water",
  "Free High-Speed Wi-Fi Zone",
];

const reviews = [
  {
    name: "Ankit Patidar",
    city: "Silicon City, Indore",
    rating: 5,
    tag: "Lost 14 kg in 4 Months",
    text: "Joining Gym Town has been life-changing! The trainers don't just stand there — Rahul Sir corrected my posture and designed a sustainable diet that worked with my office hours. Best machines in Indore hands down.",
    avatar: avatar1,
  },
  {
    name: "Neha Somani",
    city: "Palasia, Indore",
    rating: 5,
    tag: "Zumba & Ladies Batch Member",
    text: "The dedicated ladies batch was a huge factor for me. The atmosphere is respectful, energetic, and clean. Priya Ma'am's Zumba sessions make working out so much fun. I've gained incredible stamina!",
    avatar: avatar2,
  },
  {
    name: "Vikas Tiwari",
    city: "Bhawarkua, Indore",
    rating: 5,
    tag: "Muscle Building Transformation",
    text: "I've tried multiple gyms across Indore, but none match Gym Town's equipment quality. The dumbbells, benches, and heavy-duty cable stations are always well-maintained. Total value for money.",
    avatar: avatar3,
  },
];

const faqs = [
  {
    q: "Do you offer a free trial before joining?",
    a: "Yes! We offer a 1-day complimentary free workout pass so you can experience our machines, trainers, and vibe before making any decision. Just fill out the trial form or drop a WhatsApp message.",
  },
  {
    q: "Are there dedicated batches for female members?",
    a: "Absolutely. We offer dedicated morning (11:00 AM – 1:00 PM) and evening (4:00 PM – 5:30 PM) Ladies Batches with female trainer supervision, Zumba classes, and complete privacy.",
  },
  {
    q: "Is diet planning included in the membership?",
    a: "Yes, all membership plans from Quarterly upwards come with a customized nutrition chart tailored by Sneha Ma'am according to your lifestyle and target weight.",
  },
  {
    q: "Can I freeze or pause my gym membership?",
    a: "Yes, you can freeze your membership for up to 15 to 45 days (depending on your plan) for medical reasons, travel, or university exams with zero penalty.",
  },
  {
    q: "What are the trainer fees for personal training?",
    a: "Quarterly and Yearly plans include free personal training sessions. For dedicated 1-on-1 monthly personal training packages, reach out to our front desk for custom slots.",
  },
];

function BmiCalculator() {
  const [h, setH] = useState("");
  const [w, setW] = useState("");
  const bmi = Number(w) / (Number(h) / 100) ** 2;
  const ok = Number(h) > 50 && Number(w) > 10 && isFinite(bmi);

  let category = "";
  let color = "text-zinc-400";
  if (ok) {
    if (bmi < 18.5) {
      category = "Underweight — Focus on caloric surplus & strength training";
      color = "text-amber-400";
    } else if (bmi < 25) {
      category = "Optimal Healthy Weight — Maintain with balanced nutrition";
      color = "text-emerald-400";
    } else if (bmi < 30) {
      category = "Overweight — Ideal for HIIT & resistance training";
      color = "text-primary";
    } else {
      category = "Obesity Class — Recommended supervised fat loss program";
      color = "text-rose-500";
    }
  }

  const inputClass =
    "w-full rounded-md border border-white/10 bg-[#16161d] px-4 py-3 text-sm text-white placeholder-zinc-500 outline-none transition-all focus:border-primary focus:ring-1 focus:ring-primary";

  return (
    <div className="rounded-2xl border border-white/[0.08] bg-[#121217] p-6 sm:p-8 backdrop-blur-xl">
      <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-primary">
        <Activity className="h-4 w-4" /> Quick Body Assessment
      </div>
      <h3 className="mt-1 font-display text-3xl sm:text-4xl text-white">
        BMI <span className="text-primary">Calculator</span>
      </h3>
      <p className="mt-1.5 text-xs text-zinc-400">
        Check your current body mass index to get customized workout advice.
      </p>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-zinc-400">
            Height (cm)
          </label>
          <input
            className={inputClass}
            type="number"
            placeholder="e.g. 175"
            value={h}
            onChange={(e) => setH(e.target.value)}
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-zinc-400">
            Weight (kg)
          </label>
          <input
            className={inputClass}
            type="number"
            placeholder="e.g. 72"
            value={w}
            onChange={(e) => setW(e.target.value)}
          />
        </div>
      </div>

      <div className="mt-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-t border-white/[0.08] pt-4">
        <div>
          <p className="text-xs uppercase tracking-wider text-zinc-400">Calculated Score</p>
          <p className="font-display text-5xl sm:text-6xl text-primary leading-none mt-1">
            {ok ? bmi.toFixed(1) : "--"}
          </p>
        </div>
        <div className="max-w-xs text-right sm:text-left">
          <p className={`text-xs font-semibold ${color}`}>{category || "Enter height & weight"}</p>
        </div>
      </div>
    </div>
  );
}

function Index() {
  const { plans } = Route.useLoaderData();
  const [i, setI] = useState(0);

  useEffect(() => {
    const t = setInterval(() => setI((x) => (x + 1) % slides.length), 6000);
    return () => clearInterval(t);
  }, []);

  const s = slides[i]!;

  return (
    <Layout>
      {/* Hero Section */}
      <section className="relative h-[100svh] min-h-[620px] overflow-hidden">
        {slides.map((sl, k) => (
          <div
            key={k}
            className={`absolute inset-0 transition-opacity duration-1000 ${
              k === i ? "opacity-100" : "opacity-0"
            }`}
          >
            <img
              src={sl.img}
              alt={sl.big}
              className={`h-full w-full object-cover ${k === i ? "kenburns" : ""}`}
            />
            {/* Deep Obsidian Gradients for dramatic contrast */}
            <div className="absolute inset-0 bg-gradient-to-t from-[#09090b] via-[#09090b]/80 to-transparent" />
            <div className="absolute inset-0 bg-gradient-to-r from-[#09090b] via-[#09090b]/85 to-transparent" />
          </div>
        ))}

        <div className="relative z-10 mx-auto flex h-full max-w-7xl flex-col justify-center px-5 pt-20">
          <div key={i} className="animate-in fade-in slide-in-from-left-8 duration-700 max-w-3xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-primary/40 bg-primary/20 px-4 py-1.5 text-xs font-bold uppercase tracking-[0.2em] text-primary backdrop-blur-md">
              <Flame className="h-3.5 w-3.5 animate-bounce" />
              <span>{s.badge}</span>
            </div>

            <p className="mt-4 font-display text-4xl text-stroke sm:text-6xl lg:text-7xl">
              {s.top}
            </p>
            <h1 className="font-display text-6xl tracking-tight text-white sm:text-8xl lg:text-9xl drop-shadow-[0_4px_25px_rgba(0,0,0,0.8)]">
              {s.big}
            </h1>

            <p className="mt-4 max-w-xl text-base sm:text-lg leading-relaxed text-zinc-300">
              {s.sub}
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link
                to="/contact"
                className="skew-btn flex items-center gap-2 bg-primary px-8 py-4 font-display text-xl tracking-wider uppercase text-white shadow-[0_0_25px_rgba(255,85,0,0.5)] hover:shadow-[0_0_35px_rgba(255,85,0,0.8)]"
              >
                <Flame className="h-5 w-5" />
                <span>Book 1-Day Free Pass</span>
              </Link>
              <Link
                to="/pricing"
                className="skew-btn flex items-center gap-2 border border-white/20 bg-white/5 px-8 py-4 font-display text-xl tracking-wider uppercase text-zinc-100 backdrop-blur-md hover:border-primary hover:bg-primary/20 hover:text-white"
              >
                <span>View Memberships</span>
                <ArrowRight className="h-5 w-5" />
              </Link>
            </div>

            {/* Quick Proof Badges */}
            <div className="mt-10 flex flex-wrap items-center gap-6 border-t border-white/10 pt-6 text-xs text-zinc-400">
              <div className="flex items-center gap-2">
                <span className="flex text-amber-400">★★★★★</span>
                <span className="font-bold text-white">4.9/5 Rating</span> (500+ Google Reviews)
              </div>
              <div className="h-3 w-px bg-white/20 hidden sm:block" />
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-primary" />
                <span>1500+ Active Indore Members</span>
              </div>
            </div>
          </div>
        </div>

        {/* Carousel slide indicators */}
        <div className="absolute bottom-10 left-1/2 z-10 flex -translate-x-1/2 gap-3">
          {slides.map((_, k) => (
            <button
              key={k}
              aria-label={`Slide ${k + 1}`}
              onClick={() => setI(k)}
              className={`h-1.5 transition-all duration-300 rounded-full ${
                k === i ? "w-12 bg-primary shadow-[0_0_10px_#ff5500]" : "w-6 bg-white/30"
              }`}
            />
          ))}
        </div>
      </section>

      {/* Marquee Banner */}
      <div className="relative overflow-hidden bg-primary py-3.5 text-white shadow-[0_0_30px_rgba(255,85,0,0.4)]">
        <div className="marquee flex w-max gap-12 font-display text-2xl tracking-wider uppercase">
          {Array.from({ length: 2 }).flatMap((_, r) =>
            [
              "NO EXCUSES",
              "★",
              "TRAIN WITH PURPOSE",
              "★",
              "CERTIFIED COACHES",
              "★",
              "HEAVY DUTY MACHINES",
              "★",
              "GYM TOWN INDORE",
              "★",
              "LADIES SPECIAL BATCHES",
              "★",
            ].map((t, k) => <span key={`${r}-${k}`}>{t}</span>)
          )}
        </div>
      </div>

      {/* Metrics / Key Stats */}
      <section className="relative border-b border-white/[0.08] bg-[#0c0c10] py-14">
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-8 px-5 sm:grid-cols-4 text-center">
          {[
            { num: "1,500+", label: "Transformations Done", sub: "Since 2019 in Indore" },
            { num: "15+", label: "Certified Trainers", sub: "ACE & K11 qualified" },
            { num: "60+", label: "Modern Machines", sub: "Plate-loaded & Cardio" },
            { num: "7+", label: "Years of Trust", sub: "Silicon City, Rajendra Nagar" },
          ].map((st) => (
            <div key={st.label} className="group">
              <p className="font-display text-5xl sm:text-6xl text-primary drop-shadow-[0_0_15px_rgba(255,85,0,0.3)] transition-transform group-hover:scale-105">
                {st.num}
              </p>
              <p className="mt-1 font-display text-lg tracking-wider text-white">{st.label}</p>
              <p className="text-xs text-zinc-500">{st.sub}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Why Choose Gym Town */}
      <section className="mx-auto max-w-7xl px-5 py-20 sm:py-28">
        <SectionTitle
          kicker="Why Gym Town"
          title={
            <>
              Engineered For <span className="text-primary">Peak Performance</span>
            </>
          }
          sub="Everything you need under one roof to crush body fat, build lean athletic muscle, and stay consistent."
        />

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {features.map((f) => {
            const Icon = f.icon;
            return (
              <div
                key={f.num}
                className="interactive-card group relative rounded-2xl border border-white/[0.08] bg-[#121217] p-8 transition-all duration-300 hover:border-primary/50 hover:bg-[#161620] hover:shadow-[0_10px_30px_rgba(255,85,0,0.15)]"
              >
                <div className="flex items-center justify-between">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 border border-primary/20 text-primary group-hover:bg-primary group-hover:text-white transition-all duration-300">
                    <Icon className="h-6 w-6" />
                  </div>
                  <span className="font-display text-4xl text-stroke opacity-60 group-hover:opacity-100 transition-opacity">
                    {f.num}
                  </span>
                </div>
                <h3 className="mt-6 font-display text-2xl tracking-wide text-white group-hover:text-primary transition-colors">
                  {f.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-zinc-400">{f.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Gym Floor & Facilities Showcase */}
      <section className="relative border-y border-white/[0.08] bg-[#0c0c10] py-20 sm:py-28">
        <div className="mx-auto max-w-7xl px-5">
          <SectionTitle
            kicker="The Facility"
            title={
              <>
                Indore’s Most <span className="text-primary">Equipped Gym Floor</span>
              </>
            }
            sub="Take a virtual tour of our dedicated zones designed for bodybuilding, weight loss, and cross-functional conditioning."
          />

          <div className="grid gap-8 sm:grid-cols-2">
            {facilities.map((fac) => (
              <div
                key={fac.title}
                className="group relative overflow-hidden rounded-2xl border border-white/[0.08] bg-[#121217]"
              >
                <div className="relative aspect-[16/10] overflow-hidden">
                  <img
                    src={fac.img}
                    alt={fac.title}
                    className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-108"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0c0c10] via-[#0c0c10]/40 to-transparent" />
                  <span className="absolute top-4 left-4 rounded-full bg-[#09090b]/80 border border-white/10 px-3.5 py-1 text-xs font-bold text-primary uppercase tracking-wider backdrop-blur-md">
                    {fac.category}
                  </span>
                </div>

                <div className="p-6 sm:p-7">
                  <h3 className="font-display text-2xl sm:text-3xl text-white group-hover:text-primary transition-colors">
                    {fac.title}
                  </h3>
                  <p className="mt-2 text-sm text-zinc-400 leading-relaxed">{fac.desc}</p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    {fac.tags.map((t) => (
                      <span
                        key={t}
                        className="rounded-md border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-zinc-300"
                      >
                        ✓ {t}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* EXPERT TRAINERS SECTION - High Quality Imagery */}
      <section id="trainers" className="mx-auto max-w-7xl px-5 py-20 sm:py-28">
        <SectionTitle
          kicker="Meet The Coaches"
          title={
            <>
              Indore’s Leading <span className="text-primary">Fitness Mentors</span>
            </>
          }
          sub="Our certified personal coaches don't just count reps; they analyze biomechanics, tailor Indian diet charts, and keep you accountable."
        />

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {trainersData.map((t) => (
            <div
              key={t.name}
              className="interactive-card group relative flex flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-[#121217] transition-all duration-300 hover:border-primary/60 hover:shadow-[0_12px_35px_rgba(255,85,0,0.2)]"
            >
              {/* Trainer Photo with Hover Zoom & Gradient */}
              <div className="relative aspect-[3/4] w-full overflow-hidden bg-zinc-900">
                <img
                  src={t.img}
                  alt={t.name}
                  className="h-full w-full object-cover object-top transition-transform duration-700 group-hover:scale-108"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#121217] via-[#121217]/30 to-transparent" />

                {/* Experience Pill */}
                <div className="absolute top-3.5 right-3.5 flex items-center gap-1 rounded-full bg-primary/90 px-3 py-1 text-[11px] font-bold text-white shadow-lg backdrop-blur-sm">
                  <Star className="h-3 w-3 fill-current" />
                  <span>{t.exp}</span>
                </div>
              </div>

              {/* Trainer Info */}
              <div className="flex flex-1 flex-col p-6 pt-2">
                <p className="text-xs font-bold uppercase tracking-wider text-primary">
                  {t.specialty}
                </p>
                <h3 className="mt-1 font-display text-3xl tracking-wide text-white group-hover:text-primary transition-colors">
                  {t.name}
                </h3>
                <p className="text-xs text-zinc-400 font-medium">{t.role}</p>

                <p className="mt-3 text-xs leading-relaxed text-zinc-400 line-clamp-2">
                  {t.bio}
                </p>

                {/* Certifications Badges */}
                <div className="mt-4 flex flex-wrap gap-1.5">
                  {t.certs.map((c) => (
                    <span
                      key={c}
                      className="rounded border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] font-semibold text-zinc-300"
                    >
                      {c}
                    </span>
                  ))}
                </div>

                {/* Direct Trainer WhatsApp Connect */}
                <a
                  href={`https://wa.me/${GYM.whatsapp}?text=${encodeURIComponent(`Hi, I would like to book a personal training consultation with ${t.name} at Gym Town.`)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="skew-btn mt-6 flex items-center justify-center gap-1.5 border border-white/10 bg-white/5 py-2.5 text-xs font-bold uppercase tracking-wider text-zinc-200 transition-all hover:border-primary hover:bg-primary hover:text-white"
                >
                  <span>Book with {t.name.split(" ")[0]}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Class Schedule & BMI Section */}
      <section className="relative border-y border-white/[0.08] bg-[#0c0c10] py-20 sm:py-28">
        <div className="mx-auto grid max-w-7xl gap-12 px-5 lg:grid-cols-2">
          {/* Daily Schedule */}
          <div>
            <SectionTitle
              kicker="Weekly Timetable"
              title={
                <>
                  Group Batches & <span className="text-primary">Sessions</span>
                </>
              }
            />

            <div className="divide-y divide-white/[0.08] rounded-2xl border border-white/[0.08] bg-[#121217] overflow-hidden">
              {schedule.map((sc) => (
                <div
                  key={sc.title}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-4.5 hover:bg-white/[0.02] transition-colors"
                >
                  <div className="flex items-center gap-4">
                    <span className="font-display text-2xl text-primary w-20 shrink-0">
                      {sc.time}
                    </span>
                    <div>
                      <p className="font-semibold text-sm text-zinc-100">{sc.title}</p>
                      <p className="text-xs text-zinc-400">{sc.days}</p>
                    </div>
                  </div>
                  <span className="inline-block self-start sm:self-center rounded-full border border-primary/20 bg-primary/10 px-3 py-0.5 text-[11px] font-semibold text-primary">
                    {sc.batch}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Amenities & BMI */}
          <div className="space-y-8">
            <div>
              <SectionTitle
                kicker="Club Amenities"
                title={
                  <>
                    Premium <span className="text-primary">Facilities</span>
                  </>
                }
              />
              <div className="grid grid-cols-2 gap-2.5">
                {amenities.map((a) => (
                  <div
                    key={a}
                    className="flex items-center gap-2 rounded-lg border border-white/[0.08] bg-[#121217] px-3.5 py-2.5 text-xs text-zinc-300"
                  >
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-primary" />
                    <span className="truncate">{a}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Interactive BMI */}
            <BmiCalculator />
          </div>
        </div>
      </section>

      {/* Pricing Memberships */}
      <section className="mx-auto max-w-7xl px-5 py-20 sm:py-28">
        <SectionTitle
          kicker="Memberships"
          title={
            <>
              Transparent <span className="text-primary">Pricing Plans</span>
            </>
          }
          sub="No hidden maintenance charges. Every plan gives full gym floor access with complimentary guidance."
        />
        <PricingGrid plans={plans} />
      </section>

      {/* Member Testimonials with Real Avatars */}
      <section className="relative border-y border-white/[0.08] bg-[#0c0c10] py-20 sm:py-28">
        <div className="mx-auto max-w-7xl px-5">
          <SectionTitle
            kicker="Verified Reviews"
            title={
              <>
                What Our <span className="text-primary">Members Say</span>
              </>
            }
            sub="Real experiences from everyday people who transformed their health and confidence at Gym Town."
          />

          <div className="grid gap-6 md:grid-cols-3">
            {reviews.map((r) => (
              <figure
                key={r.name}
                className="interactive-card flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#121217] p-7 transition-all duration-300 hover:border-primary/40 hover:bg-[#15151e]"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="rounded-full bg-emerald-500/10 border border-emerald-500/20 px-3 py-1 text-xs font-bold text-emerald-400">
                      ✓ {r.tag}
                    </span>
                    <div className="flex text-amber-400 text-sm">★★★★★</div>
                  </div>

                  <blockquote className="mt-5 text-sm leading-relaxed text-zinc-300">
                    "{r.text}"
                  </blockquote>
                </div>

                <div className="mt-6 flex items-center gap-3.5 border-t border-white/[0.08] pt-4">
                  <img
                    src={r.avatar}
                    alt={r.name}
                    className="h-11 w-11 rounded-full object-cover border border-primary/40"
                  />
                  <div>
                    <figcaption className="font-display text-xl text-white tracking-wide">
                      {r.name}
                    </figcaption>
                    <p className="text-xs text-zinc-400">{r.city}</p>
                  </div>
                </div>
              </figure>
            ))}
          </div>
        </div>
      </section>

      {/* Common FAQs */}
      <section className="mx-auto max-w-4xl px-5 py-20 sm:py-28">
        <SectionTitle
          kicker="Common Inquiries"
          title={
            <>
              Frequently Asked <span className="text-primary">Questions</span>
            </>
          }
        />

        <div className="space-y-4">
          {faqs.map((f) => (
            <details
              key={f.q}
              className="group rounded-xl border border-white/[0.08] bg-[#121217] p-5 transition-all open:border-primary/50 open:bg-[#161622]"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold text-zinc-200">
                <span className="text-base">{f.q}</span>
                <span className="shrink-0 font-display text-2xl text-primary transition-transform duration-300 group-open:rotate-45">
                  +
                </span>
              </summary>
              <p className="mt-3 text-sm leading-relaxed text-zinc-400 border-t border-white/5 pt-3">
                {f.a}
              </p>
            </details>
          ))}
        </div>
      </section>

      {/* Contact & Free Trial Section */}
      <section className="relative border-t border-white/[0.08] bg-[#0c0c10] py-20 sm:py-28">
        <div className="mx-auto grid max-w-7xl gap-12 px-5 lg:grid-cols-2 items-center">
          <div>
            <SectionTitle
              kicker="Visit Us"
              title={
                <>
                  Step In For A <span className="text-primary">Free Workout</span>
                </>
              }
              sub="Fitness center in Silicon City / Rajendra Nagar, Indore. Drop in any day between 5:00 AM to 11:00 PM."
            />

            <div className="space-y-4 text-sm text-zinc-300">
              <a
                href={GYM.mapsUrl}
                target="_blank"
                rel="noreferrer"
                className="flex items-start gap-3 rounded-xl border border-white/5 bg-[#121217] p-4 hover:border-primary/40 transition-colors"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <MapPin className="h-5 w-5" />
                </div>
                <div>
                  <p className="font-semibold text-white">Hub Address</p>
                  <p className="mt-0.5 text-zinc-400">{GYM.address}</p>
                  <p className="mt-1 text-xs text-primary font-medium">View on Google Maps →</p>
                </div>
              </a>

              <div className="flex items-start gap-3 rounded-xl border border-white/5 bg-[#121217] p-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Phone className="h-5 w-5" />
                </div>
                <div>
                  <p className="font-semibold text-white">Direct Phone</p>
                  <p className="mt-0.5 text-zinc-400">{GYM.phone} (Support & Desk)</p>
                </div>
              </div>

              <div className="flex items-start gap-3 rounded-xl border border-white/5 bg-[#121217] p-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Clock className="h-5 w-5" />
                </div>
                <div>
                  <p className="font-semibold text-white">Workout Hours</p>
                  <p className="mt-0.5 text-zinc-400">{GYM.hours}</p>
                </div>
              </div>
            </div>
          </div>

          <EnquiryForm />
        </div>
      </section>
    </Layout>
  );
}
