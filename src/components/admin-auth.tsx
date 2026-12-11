import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Lock, Eye, EyeOff, ShieldCheck, Smartphone, ArrowLeft, AlertTriangle } from "lucide-react";
import { loginOwnerFn } from "@/server/admin-fns";

interface OwnerLoginCardProps {
  title?: string;
  subtitle?: string;
  usingDefaultPassword?: boolean;
  onSuccess: () => void;
}

export function OwnerLoginCard({
  title = "Owner Portal Login",
  subtitle = "Sign in to manage Gym Town members, pricing & WhatsApp automation.",
  usingDefaultPassword = false,
  onSuccess,
}: OwnerLoginCardProps) {
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberDevice, setRememberDevice] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!password) return;
    setLoading(true);
    setError("");
    try {
      const res = await loginOwnerFn({
        data: { password, rememberDevice },
      });
      if (res.ok) {
        onSuccess();
      } else {
        setError(res.error || "Invalid password");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#09090b] text-white flex flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-md">
        <Link
          to="/"
          className="mb-6 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-400 hover:text-primary transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Website
        </Link>

        <div className="rounded-2xl border border-white/10 bg-[#121217] p-6 sm:p-8 shadow-2xl">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/15 border border-primary/30 text-primary">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-display text-3xl tracking-wide text-white">{title}</h1>
              <p className="text-xs text-zinc-400">Gym Town Fitness Hub · Secure Access</p>
            </div>
          </div>

          <p className="mt-4 text-sm text-zinc-400 leading-relaxed">{subtitle}</p>

          {usingDefaultPassword && (
            <div className="mt-4 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-200 flex items-start gap-2.5">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400 mt-0.5" />
              <div>
                <p className="font-semibold text-amber-300">Local Dev Mode</p>
                <p className="mt-0.5 text-amber-200/80">
                  Default local password: <code className="rounded bg-black/40 px-1.5 py-0.5 font-mono text-white">GymTown@2026</code>. Set{" "}
                  <code className="font-mono">ADMIN_PASSWORD</code> in <code className="font-mono">.env</code> before deploying.
                </p>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Owner Password
              </label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter owner password"
                  autoComplete="current-password"
                  required
                  className="w-full rounded-xl border border-white/10 bg-[#16161d] px-4 py-3.5 pr-11 text-sm text-white placeholder-zinc-500 outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label="Toggle password visibility"
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-zinc-400 hover:text-white"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <label className="flex items-start gap-3 rounded-xl border border-white/[0.07] bg-white/[0.02] p-3.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={rememberDevice}
                onChange={(e) => setRememberDevice(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[#ff5500] rounded"
              />
              <div className="text-xs">
                <span className="font-semibold text-zinc-200 flex items-center gap-1.5">
                  <Smartphone className="h-3.5 w-3.5 text-primary" />
                  Save login on this device (90 days)
                </span>
                <p className="mt-0.5 text-zinc-400">
                  Is device par Quick Add link direct khulega. Naye device par fir se password mangega.
                </p>
              </div>
            </label>

            {error && (
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs font-semibold text-rose-300">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-orange-500 hover:bg-orange-600 py-3.5 font-display text-xl tracking-wider uppercase text-white shadow-lg shadow-orange-500/20 transition-colors disabled:opacity-60"
            >
              {loading ? "Verifying..." : "Unlock Owner Panel"}
            </button>
          </form>

          <div className="mt-5 flex items-center justify-center gap-2 text-[11px] text-zinc-500">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
            <span>HttpOnly Encrypted Cookie · Brute-Force Protected</span>
          </div>
        </div>
      </div>
    </div>
  );
}
