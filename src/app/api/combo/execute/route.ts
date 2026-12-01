import type { NextRequest } from "next/server";
import { jupSend, respond } from "@/lib/jup";

// Submit a signed combo funding transaction. The wallet has already signed; this only relays.
export async function POST(req: NextRequest) {
  const b = (await req.json().catch(() => null)) as { signedTransaction?: string; context?: unknown } | null;
  if (!b || typeof b.signedTransaction !== "string" || b.signedTransaction.length < 64 || b.signedTransaction.length > 20_000) {
    return Response.json({ message: "signedTransaction required" }, { status: 400 });
  }
  return respond(await jupSend("/combos/execute", "POST", { signedTransaction: b.signedTransaction, context: b.context }));
}
