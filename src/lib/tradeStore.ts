// Which trade the modal is showing. External store so any card can open it.
import type { Position } from "./types";

export type TradeRequest =
  | { kind: "buy"; marketId: string; eventTitle: string; marketTitle: string; isYes: boolean; priceUsd: number }
  | { kind: "sell"; position: Position }
  | { kind: "claim"; position: Position };

let current: TradeRequest | null = null;
const listeners = new Set<() => void>();

export const getTrade = () => current;
export const getServerTrade = () => null;
export function openTrade(r: TradeRequest | null) {
  current = r;
  for (const l of listeners) l();
}
export function subscribeTrade(l: () => void) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}
