import { createHash, timingSafeEqual } from "node:crypto";
import { createFileRoute } from "@tanstack/react-router";
import { runDailyExpiryReminders } from "@/server/reminders";

function safeCompare(a: string, b: string): boolean {
  const ha = createHash("sha256").update(a).digest();
  const hb = createHash("sha256").update(b).digest();
  return timingSafeEqual(ha, hb);
}

export const Route = createFileRoute("/api/cron/reminders")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const expected = process.env["CRON_SECRET"]?.trim();
        const isProd = process.env["NODE_ENV"] === "production" || Boolean(process.env["VERCEL"]);

        if (expected) {
          const authHeader = request.headers.get("authorization") || "";
          const bearerToken = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
          const querySecret = new URL(request.url).searchParams.get("secret")?.trim() || "";
          const token = bearerToken || querySecret;
          if (!token || !safeCompare(token, expected)) {
            return new Response(JSON.stringify({ ok: false, error: "Unauthorized" }), {
              status: 401,
              headers: { "content-type": "application/json" },
            });
          }
        } else if (isProd) {
          return new Response(
            JSON.stringify({ ok: false, error: "CRON_SECRET is not configured" }),
            {
              status: 500,
              headers: { "content-type": "application/json" },
            },
          );
        }

        const summary = await runDailyExpiryReminders(false);
        return new Response(JSON.stringify({ ok: true, ...summary }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      },
    },
  },
});
