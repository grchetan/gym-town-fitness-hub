import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { LayoutDashboard, LogOut, RefreshCw } from "lucide-react";
import { OwnerLoginCard } from "@/components/admin-auth";
import { QuickAddForm } from "@/components/quick-add-form";
import {
  type GymPlan,
  checkAuthFn,
  getDashboardDataFn,
  logoutOwnerFn,
} from "@/server/admin-fns";

export const Route = createFileRoute("/admin/add")({
  head: () => ({
    meta: [
      { title: "Quick Add Member — Gym Town Fitness Hub" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: QuickAddPage,
});

function QuickAddPage() {
  const [loading, setLoading] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [usingDefaultPassword, setUsingDefaultPassword] = useState(false);
  const [plans, setPlans] = useState<GymPlan[]>([]);

  async function init() {
    setLoading(true);
    try {
      const auth = await checkAuthFn();
      setAuthenticated(auth.authenticated);
      setUsingDefaultPassword(auth.usingDefaultPassword);
      if (auth.authenticated) {
        const dash = await getDashboardDataFn();
        setPlans(dash.plans);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void init();
  }, []);

  async function handleLogout() {
    await logoutOwnerFn();
    setAuthenticated(false);
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#09090b] text-white flex items-center justify-center">
        <div className="flex items-center gap-2 text-sm text-zinc-400">
          <RefreshCw className="h-4 w-4 animate-spin text-primary" />
          <span>Opening Quick Add...</span>
        </div>
      </div>
    );
  }

  if (!authenticated) {
    return (
      <OwnerLoginCard
        title="Quick Add Member"
        subtitle="Is device par login save kar lein — agli baar is link par tap karte hi direct Add Member form khulega. Naye device par password mangega."
        usingDefaultPassword={usingDefaultPassword}
        onSuccess={() => void init()}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#09090b] text-white pb-16">
      <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#09090b]/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-orange-500 to-orange-600 font-display text-lg text-white shadow-lg shadow-orange-500/20">
              GT
            </div>
            <div>
              <p className="font-display text-xl leading-none text-white">Quick Add</p>
              <p className="text-[11px] text-zinc-400">Gym Town Member Entry</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              to="/admin"
              className="flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-[#15151c] px-3 py-2 text-xs font-semibold text-zinc-200 hover:border-orange-500 hover:text-white"
            >
              <LayoutDashboard className="h-3.5 w-3.5 text-orange-400" />
              <span>Dashboard</span>
            </Link>
            <button
              type="button"
              onClick={() => void handleLogout()}
              title="Lock / Logout this device"
              className="flex items-center gap-1 rounded-xl border border-zinc-800 bg-[#15151c] px-2.5 py-2 text-xs text-zinc-400 hover:border-rose-500/40 hover:text-rose-300"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-4 pt-6">
        <QuickAddForm plans={plans} />
      </main>
    </div>
  );
}
