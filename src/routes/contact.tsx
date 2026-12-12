import { createFileRoute } from "@tanstack/react-router";
import { Layout, SectionTitle, EnquiryForm, GYM } from "@/components/site";
import { MapPin, Phone, Mail, Clock, MessageCircle, Navigation, ShieldCheck } from "lucide-react";

export const Route = createFileRoute("/contact")({
  head: () => ({
    meta: [
      { title: "Contact Us & Free Trial Pass — Gym Town Fitness Hub Indore" },
      {
        name: "description",
        content:
          "Book your free trial at Gym Town Fitness Hub, fitness center in Silicon City / Rajendra Nagar, Indore. Call, WhatsApp or step in directly.",
      },
      { property: "og:title", content: "Contact Gym Town Fitness Hub" },
      { property: "og:description", content: "Book your free trial session in Indore today." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ContactPage,
});

function ContactPage() {
  return (
    <Layout>
      <div className="relative pt-36 pb-24">

        <section className="relative mx-auto grid max-w-7xl gap-12 px-5 lg:grid-cols-2">
          {/* Contact Details & Info */}
          <div>
            <SectionTitle
              kicker="Get In Touch"
              title={
                <>
                  Connect With <span className="text-primary">Gym Town</span>
                </>
              }
              sub="Have questions about memberships, batch timings, or personal training? Reach out to our front desk team anytime."
            />

            <div className="space-y-4">
              <div className="flex items-start gap-4 rounded-xl border border-white/[0.08] bg-[#121217] p-5">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <MapPin className="h-5 w-5" />
                </div>
                <div>
                  <h4 className="font-semibold text-white">Hub Location</h4>
                  <p className="mt-1 text-sm text-zinc-400">{GYM.address}</p>
                  <a
                    href={GYM.mapsUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-1 inline-block text-xs text-primary font-medium hover:underline"
                  >
                    Open in Google Maps (Silicon City / Rajendra Nagar) →
                  </a>
                </div>
              </div>

              <div className="flex items-start gap-4 rounded-xl border border-white/[0.08] bg-[#121217] p-5">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Phone className="h-5 w-5" />
                </div>
                <div>
                  <h4 className="font-semibold text-white">Phone & Support</h4>
                  <p className="mt-1 text-sm text-zinc-400">
                    <a href={`tel:${GYM.phone}`} className="hover:text-primary transition-colors">
                      {GYM.phone}
                    </a>
                  </p>
                  <p className="mt-1 text-xs text-zinc-500">Available during operating hours for enquiries</p>
                </div>
              </div>

              <div className="flex items-start gap-4 rounded-xl border border-white/[0.08] bg-[#121217] p-5">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Clock className="h-5 w-5" />
                </div>
                <div>
                  <h4 className="font-semibold text-white">Operating Hours</h4>
                  <p className="mt-1 text-sm text-zinc-400">{GYM.hours}</p>
                  <p className="mt-1 text-xs text-emerald-400 font-medium">Open 365 Days a Year</p>
                </div>
              </div>
            </div>

            {/* Google Maps Embed with dark border */}
            <div className="mt-8 overflow-hidden rounded-2xl border border-white/[0.08]">
              <div className="bg-[#121217] px-4 py-2.5 text-xs text-zinc-400 flex items-center justify-between border-b border-white/[0.08]">
                <span className="flex items-center gap-1.5">
                  <Navigation className="h-3.5 w-3.5 text-primary" /> Silicon City / Rajendra Nagar, Indore
                </span>
                <a
                  href={GYM.mapsUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-emerald-400 font-bold hover:underline"
                >
                  Open Maps ↗
                </a>
              </div>
              <iframe
                title="Gym Town Fitness Hub Silicon City Rajendra Nagar Indore"
                className="h-64 w-full grayscale contrast-125 invert-[0.9] opacity-85"
                loading="lazy"
                src="https://www.google.com/maps?q=Gym+Town+Fitness+Hub+Silicon+City+Rajendra+Nagar+Indore&output=embed"
              />
            </div>
          </div>

          {/* Form */}
          <div>
            <EnquiryForm />
          </div>
        </section>
      </div>
    </Layout>
  );
}
