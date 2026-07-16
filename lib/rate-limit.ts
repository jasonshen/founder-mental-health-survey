import { NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase";
import { log } from "@/lib/log";

// Once we observe that the check_rate_limit RPC doesn't exist yet (migration
// 011 not applied), stop calling it for the life of this instance. This keeps
// pre-migration deploys quiet and cheap (no failed round-trip per request).
// A fresh deploy resets this, so applying the migration + redeploying activates
// enforcement automatically.
let limiterDisabled = false;

/** Best-effort client IP from Vercel's forwarding headers. */
export function getClientIp(request: Request): string {
  const xff = request.headers.get("x-forwarded-for");
  if (xff) return xff.split(",")[0].trim();
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}

/**
 * Fixed-window per-key rate limit backed by Supabase (see migration 011).
 * Returns true if the request is allowed, false if it should be rejected.
 *
 * Fails OPEN: any limiter error (RPC missing, DB blip) allows the request.
 * A live survey collecting real responses must never be taken down by its
 * own rate limiter — the limiter is a guard against abuse, not a gate on
 * legitimate traffic.
 */
export async function rateLimit(
  key: string,
  opts: { max: number; windowSeconds: number }
): Promise<boolean> {
  if (limiterDisabled) return true;
  try {
    const supabase = createServerClient();
    const { data, error } = await supabase.rpc("check_rate_limit", {
      p_bucket: key,
      p_max: opts.max,
      p_window_seconds: opts.windowSeconds,
    });
    if (error) {
      // PGRST202 = function not found in schema cache; 42883 = undefined function.
      if (error.code === "PGRST202" || error.code === "42883") {
        limiterDisabled = true;
        log.warn("rate_limit_rpc_missing", {
          note: "apply migration 011 to enable rate limiting",
        });
      } else {
        // Transient error — log the kind only (never the IP), fail open.
        log.warn("rate_limit_unavailable", { kind: key.split(":")[0], code: error.code });
      }
      return true;
    }
    return data === true;
  } catch (e) {
    log.warn("rate_limit_error", { message: (e as Error).message });
    return true;
  }
}

/** Standard 429 response for a rejected request. */
export function tooManyRequests(): NextResponse {
  return NextResponse.json(
    { error: "Too many requests. Please slow down and try again in a minute." },
    { status: 429, headers: { "Retry-After": "60" } }
  );
}
