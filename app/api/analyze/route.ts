import { AnalyzeRequestSchema, type AnalyzeResponse } from "@/lib/core/schema";
import { redact } from "@/lib/core/redact";
import { analyzeWithRules } from "@/lib/core/rules";
import { analyzeWithClaude, ModelUnavailableError } from "@/lib/server/claude";
import { checkRateLimit, clientKey } from "@/lib/server/rateLimit";

export const maxDuration = 60;

const MAX_BODY_BYTES = 120_000;

const NOTICES: Record<ModelUnavailableError["reason"], string> = {
  no_key: "The AI check isn't switched on right now, so this is the basic rule-based check.",
  refusal: "The AI couldn't review this bill, so this is the basic rule-based check.",
  rate_limited: "The AI check is busy right now, so this is the basic rule-based check. Try again in a few minutes for a fuller review.",
  overloaded: "The AI check is busy right now, so this is the basic rule-based check. Try again in a few minutes for a fuller review.",
  timeout: "The AI check took too long, so this is the basic rule-based check.",
  bad_output: "The AI returned something we couldn't read, so this is the basic rule-based check.",
  api_error: "The AI check is unavailable right now, so this is the basic rule-based check.",
};

function json(body: unknown, status = 200, headers: Record<string, string> = {}) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", ...headers },
  });
}

export async function POST(request: Request) {
  // Browsers send Origin on cross-site POSTs. Only accept our own pages
  // (native apps send no Origin and are still allowed).
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  let originHost: string | null = null;
  try {
    originHost = origin ? new URL(origin).host : null;
  } catch {
    originHost = "invalid";
  }
  if (originHost && host && originHost !== host) {
    return json({ error: "Requests from other sites aren't allowed." }, 403);
  }

  const length = Number(request.headers.get("content-length") ?? "0");
  if (length > MAX_BODY_BYTES) return json({ error: "That's too much text. Try one or two bills at a time." }, 413);

  const raw = await request.text();
  if (raw.length > MAX_BODY_BYTES) return json({ error: "That's too much text. Try one or two bills at a time." }, 413);

  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return json({ error: "The request wasn't valid JSON." }, 400);
  }
  const parsed = AnalyzeRequestSchema.safeParse(body);
  if (!parsed.success) {
    return json({ error: parsed.error.issues[0]?.message ?? "The request wasn't valid." }, 400);
  }

  const limit = checkRateLimit(clientKey(request.headers));
  if (!limit.ok) {
    return json(
      { error: "You've checked a lot of bills in a short time. Please wait a few minutes and try again." },
      429,
      { "Retry-After": String(limit.retryAfter) },
    );
  }

  // Second line of defence: redact again on the server before the model sees anything.
  const bills = parsed.data.bills.map((b) => ({ label: b.label, text: redact(b.text).text }));

  if (process.env.BILLCHECK_AI !== "off") {
    try {
      const { analysis, usage } = await analyzeWithClaude(bills);
      return json({ analysis, engine: "claude", usage } satisfies AnalyzeResponse);
    } catch (err) {
      const reason = err instanceof ModelUnavailableError ? err.reason : "api_error";
      // Log the reason only. Bill text is never logged.
      console.warn(`[analyze] model unavailable: ${reason}`);
      return json({ analysis: analyzeWithRules(bills), engine: "rules", notice: NOTICES[reason] } satisfies AnalyzeResponse);
    }
  }
  return json({ analysis: analyzeWithRules(bills), engine: "rules", notice: NOTICES.no_key } satisfies AnalyzeResponse);
}
