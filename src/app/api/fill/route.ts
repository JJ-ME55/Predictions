import { NextResponse } from "next/server";

// Fill instrumentation: one JSON line per order in the server log (Vercel runtime logs).
// No database, no wallet address: enough to quote real fill times and failure counts honestly.
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body !== "object") return NextResponse.json({ ok: false }, { status: 400 });
  const pick = (k: string) => (typeof body[k] === "string" || typeof body[k] === "number" ? body[k] : undefined);
  console.log(
    JSON.stringify({
      fill: true,
      at: new Date().toISOString(),
      kind: pick("kind"),
      outcome: pick("fill") ?? "filled",
      ms: pick("ms"),
      costUsd: pick("costUsd"),
      signature: pick("signature"),
      order: pick("order"),
      error: typeof body.error === "string" ? body.error.slice(0, 200) : undefined,
    }),
  );
  return NextResponse.json({ ok: true });
}
