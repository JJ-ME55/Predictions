import type { NextRequest } from "next/server";
import { isPubkey, jupGet, respond } from "@/lib/jup";

// Fill status of an order account.
export async function GET(req: NextRequest) {
  const order = req.nextUrl.searchParams.get("order");
  if (!isPubkey(order)) return Response.json({ message: "order pubkey required" }, { status: 400 });
  return respond(await jupGet(`/orders/status/${order}`, 1_500));
}
