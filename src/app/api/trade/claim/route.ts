import type { NextRequest } from "next/server";
import { isPubkey, jupSend, respond } from "@/lib/jup";

// Build an unsigned claim transaction for a settled position.
export async function POST(req: NextRequest) {
  const b = (await req.json().catch(() => null)) as { ownerPubkey?: string; positionPubkey?: string } | null;
  if (!b || !isPubkey(b.ownerPubkey ?? null) || !isPubkey(b.positionPubkey ?? null)) {
    return Response.json({ message: "ownerPubkey and positionPubkey required" }, { status: 400 });
  }
  return respond(await jupSend(`/positions/${b.positionPubkey}/claim`, "POST", { ownerPubkey: b.ownerPubkey }));
}
