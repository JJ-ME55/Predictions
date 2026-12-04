import type { NextRequest } from "next/server";
import { swapExecute } from "@/lib/swap";

// Land a signed swap through Jupiter's executor. Returns status, signature and amounts.
export async function POST(req: NextRequest) {
  const b = (await req.json().catch(() => null)) as { signedTransaction?: string; requestId?: string } | null;
  if (!b?.signedTransaction || !b?.requestId || b.signedTransaction.length > 20_000 || b.requestId.length > 128) {
    return Response.json({ message: "signedTransaction and requestId required" }, { status: 400 });
  }
  const { status, body } = await swapExecute(b.signedTransaction, b.requestId);
  return Response.json(body, { status, headers: { "cache-control": "no-store" } });
}
