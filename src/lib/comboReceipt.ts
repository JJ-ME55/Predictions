// A combo receipt: proof that the wallet behind a shared combo slip really funded it.
// A combo is one order on Jupiter's side, funded by a single USDC transfer the wallet signs
// (memo "jup:combo-funding:v1:…"), not separate fills, and Jupiter's combo index lists positions
// by id only. So the checks are:
//   1. The funding transaction in the link is confirmed, succeeded and signed by this wallet.
//   2. Jupiter's order record (by the order id the client got when quoting) exists, is funded,
//      belongs to this wallet and, where the record lists legs, lists exactly these legs.
// "Backed on-chain" needs both with the legs confirmed. A confirmed funding with an order record
// that does not list legs is "funded": true, but the legs shown are as the sharer encoded them.
import "server-only";
import { isPubkey, jupGet } from "./jup";
import { checkTx, isSignature, type TxState } from "./receipt";
import type { SlipRef } from "./share";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isOrderId = (s: string | null | undefined): s is string => !!s && UUID_RE.test(s);

export type ComboReceiptState = "verified" | "funded" | "no-position" | "unavailable";

export interface ComboReceipt {
  owner: string;
  state: ComboReceiptState;
  tx: { signature: string; state: TxState; recent: boolean; comboMemo: boolean } | null;
  order: { id: string; status: string | null; ownerMatch: boolean | null; legsMatch: boolean | null } | null;
  /** Combo positions Jupiter indexes for this wallet; null when the index could not be read. */
  positions: number | null;
}

interface OrderRecord {
  id?: string;
  status?: string;
  ownerPubkey?: string;
  owner?: string;
  requiredSigners?: string[];
  legs?: { marketId?: string; side?: string }[];
}

const DEAD = /awaiting_funding|fail|cancel|expire|reject/i;
const RECENT_S = 15 * 60;

function sameLegs(order: { marketId?: string; side?: string }[], refs: readonly SlipRef[]): boolean {
  const key = (marketId: string, isYes: boolean) => `${marketId}|${isYes ? "yes" : "no"}`;
  const want = new Set(refs.map((r) => key(r.marketId, r.isYes)));
  const got = new Set(order.map((l) => key(l.marketId ?? "", l.side !== "no")));
  return want.size === got.size && [...want].every((k) => got.has(k));
}

export async function buildComboReceipt(owner: string, refs: readonly SlipRef[], signature: string | null, orderId: string | null): Promise<ComboReceipt | null> {
  if (!isPubkey(owner)) return null;
  const sig = isSignature(signature) ? signature : null;
  const oid = isOrderId(orderId) ? orderId.toLowerCase() : null;
  const [tx, orderRes, combos] = await Promise.all([
    sig ? checkTx(sig, owner) : Promise.resolve(null),
    oid ? jupGet(`/combos/orders/${oid}`, 10_000) : Promise.resolve(null),
    jupGet(`/combos?ownerPubkey=${owner}`, 10_000),
  ]);

  const comboMemo = !!tx?.memo && /jup:combo-funding/i.test(tx.memo);
  const recent = tx ? tx.state === "pending" || (tx.blockTime !== null && Date.now() / 1000 - tx.blockTime < RECENT_S) : false;

  let order: ComboReceipt["order"] = null;
  let orderUnavailable = false;
  if (oid && orderRes) {
    if (orderRes.status === 200) {
      const body = orderRes.body as { data?: OrderRecord } & OrderRecord;
      const rec = body.data ?? body;
      const ownerField = rec.ownerPubkey ?? rec.owner ?? null;
      const ownerMatch = ownerField ? ownerField === owner : Array.isArray(rec.requiredSigners) ? rec.requiredSigners.includes(owner) : null;
      const legsMatch = Array.isArray(rec.legs) && rec.legs.length > 0 ? sameLegs(rec.legs, refs) : null;
      order = { id: oid, status: typeof rec.status === "string" ? rec.status : null, ownerMatch, legsMatch };
    } else if (orderRes.status === 429 || orderRes.status >= 500) {
      orderUnavailable = true;
    } else {
      order = { id: oid, status: "not_found", ownerMatch: false, legsMatch: false };
    }
  }

  const positions = combos.status === 200 ? ((combos.body as { data?: { positions?: unknown[] } }).data?.positions?.length ?? 0) : null;

  const txOk = tx?.state === "ok";
  const orderOk = !!order && order.status !== "not_found" && order.ownerMatch !== false && order.legsMatch !== false && !(order.status && DEAD.test(order.status));
  let state: ComboReceiptState;
  if (tx?.state === "unavailable" || orderUnavailable) state = "unavailable";
  else if (txOk && orderOk && order!.legsMatch === true) state = "verified";
  else if (txOk && comboMemo && (orderOk || !order)) state = "funded";
  else state = "no-position";

  return {
    owner,
    state,
    tx: sig && tx ? { signature: sig, state: tx.state, recent, comboMemo } : null,
    order,
    positions,
  };
}
