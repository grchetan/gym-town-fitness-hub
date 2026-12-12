import { createFileRoute } from "@tanstack/react-router";
import { Layout, SectionTitle, PricingGrid, GYM } from "@/components/site";
import { getPublicPlansFn } from "@/server/admin-fns";
import { Check, ShieldCheck, Flame, ArrowRight } from "lucide-react";

export const Route = createFileRoute("/pricing")({
  head: () => ({
    meta: [
      { title: "Membership Plans & Packages — Gym Town Fitness Hub Indore" },
      {
        name: "description",
        content:
          "Affordable monthly, quarterly, half-yearly and yearly gym membership plans at Gym Town Fitness Hub, Silicon City / Rajendra Nagar, Indore. No admission fees.",
      },
      { property: "og:title", content: "Membership Plans — Gym Town Fitness Hub" },
      { property: "og:description", content: "Choose the perfect gym membership plan in Indore." },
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
  component: PricingPage,
});

function PricingPage() {
  const { plans } = Route.useLoaderData();
  return (
    <Layout>
      <div className="relative pt-36 pb-24">

        <section className="relative mx-auto max-w-7xl px-5">
          <SectionTitle
            kicker="Membership Plans"
            title={
              <>
                Transparent Value, <span className="text-primary">Zero Hidden Fees</span>
              </>
            }
            sub="Pick a plan that fits your ambition. Includes full gym floor access, locker rooms, parking, and trainer support."
          />

          <PricingGrid plans={plans} />

          {/* Membership Highlights */}
          <div className="mt-20 grid gap-6 sm:grid-cols-3">
            <div className="rounded-2xl border border-white/[0.08] bg-[#121217] p-7">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <h4 className="mt-4 font-display text-2xl text-white">No Admission Fee</h4>
              <p className="mt-2 text-xs leading-relaxed text-zinc-400">
                Unlike other fitness clubs, we do not charge expensive registration or initiation fees. You pay only for your duration.
              </p>
            </div>

            <div className="rounded-2xl border border-white/[0.08] bg-[#121217] p-7">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Flame className="h-5 w-5" />
              </div>
              <h4 className="mt-4 font-display text-2xl text-white">Free Freeze Option</h4>
              <p className="mt-2 text-xs leading-relaxed text-zinc-400">
                Traveling or have university exams? Pause your membership for up to 45 days so your workout days are never wasted.
              </p>
            </div>

            <div className="rounded-2xl border border-white/[0.08] bg-[#121217] p-7">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Check className="h-5 w-5" />
              </div>
              <h4 className="mt-4 font-display text-2xl text-white">Free Day Trial</h4>
              <p className="mt-2 text-xs leading-relaxed text-zinc-400">
                Not sure yet? Walk into Gym Town, Silicon City / Rajendra Nagar and workout for a full day completely free before deciding on any plan.
              </p>
            </div>
          </div>

          {/* Quick CTA Box */}
          <div className="mt-16 flex flex-col sm:flex-row items-center justify-between gap-6 rounded-2xl border border-primary/30 bg-gradient-to-r from-primary/15 via-[#121217] to-primary/10 p-8 sm:p-10 shadow-[0_0_40px_rgba(255,85,0,0.15)]">
            <div>
              <h3 className="font-display text-3xl sm:text-4xl text-white">
                Need A Customized Personal Training Package?
              </h3>
              <p className="mt-2 text-sm text-zinc-300">
                We design custom 1-on-1 coaching packages for wedding transformations, rehab, and contest prep.
              </p>
            </div>
            <a
              href={`https://wa.me/${GYM.whatsapp}?text=${encodeURIComponent("Hi! I want details about Personal Training packages.")}`}
              target="_blank"
              rel="noreferrer"
              className="skew-btn shrink-0 flex items-center gap-2 bg-primary px-8 py-4 font-display text-lg tracking-wider uppercase text-white shadow-lg"
            >
              <span>Talk to Coach</span>
              <ArrowRight className="h-5 w-5" />
            </a>
          </div>
        </section>
      </div>
    </Layout>
  );
}
