"use client";

import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useWallet } from "@solana/wallet-adapter-react";
import { useWalletModal } from "@solana/wallet-adapter-react-ui";

const PUBKEY_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

interface LiveWallet {
  ownerPubkey: string;
  eventTitle: string;
  trades: number;
}

function useLiveWallets(enabled: boolean) {
  return useQuery({
    queryKey: ["live-wallets"],
    queryFn: () => fetch("/api/live-wallets").then((r) => r.json()).then((d) => (d.data ?? []) as LiveWallet[]),
    staleTime: 60_000,
    enabled,
  });
}

export function short(pk: string) {
  return `${pk.slice(0, 4)}…${pk.slice(-4)}`;
}

/**
 * The one wallet control on the home page: an avatar button. Connected, it shows the
 * address; its menu holds connect/disconnect, watch-any-address and the live-fan picker.
 */
export function WalletMenu({ owner, onOwner }: { owner: string | null; onOwner: (pk: string | null) => void }) {
  const { publicKey, disconnect, connected } = useWallet();
  const { setVisible } = useWalletModal();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const box = useRef<HTMLDivElement>(null);
  const live = useLiveWallets(open);

  // A connected wallet takes over the board.
  useEffect(() => {
    if (publicKey) onOwner(publicKey.toBase58());
  }, [publicKey, onOwner]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("pointerdown", onDown);
    return () => window.removeEventListener("pointerdown", onDown);
  }, [open]);

  const me = publicKey?.toBase58() ?? null;
  const watching = owner && owner !== me;

  return (
    <div ref={box} className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        className={`num flex h-9 items-center gap-2 rounded-full border pl-1 pr-3 text-xs ${
          connected ? "border-live/60 bg-live-dim text-live" : watching ? "border-up/60 bg-up-dim text-up" : "border-line-strong bg-raised text-fg"
        }`}
        aria-label="Wallet menu"
      >
        <span className={`flex h-7 w-7 items-center justify-center rounded-full text-[11px] font-bold ${connected ? "bg-live text-black" : watching ? "bg-up text-black" : "bg-line-strong text-fg"}`}>
          {owner ? owner.slice(0, 2) : "○"}
        </span>
        {owner ? short(owner) : "Connect"}
      </button>

      {open ? (
        <div className="absolute right-0 z-40 mt-2 w-80 rounded-2xl border border-line-strong bg-card p-4 shadow-2xl">
          {connected && me ? (
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-[11px] uppercase tracking-wider text-mute">Connected</div>
                <div className="num text-sm text-fg">{short(me)}</div>
              </div>
              <button
                onClick={() => {
                  disconnect();
                  setOpen(false);
                }}
                className="h-8 rounded-lg border border-line px-3 text-xs text-dim hover:text-fg"
              >
                Disconnect
              </button>
            </div>
          ) : (
            <button
              onClick={() => {
                setOpen(false);
                setVisible(true);
              }}
              className="h-10 w-full rounded-lg bg-live text-sm font-semibold text-black"
            >
              Connect wallet
            </button>
          )}

          <div className="mt-4 text-[11px] uppercase tracking-wider text-mute">Watch any wallet</div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const v = draft.trim();
              if (PUBKEY_RE.test(v)) {
                onOwner(v);
                setDraft("");
                setOpen(false);
              }
            }}
            className="mt-1.5 flex gap-1.5"
          >
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="paste an address"
              spellCheck={false}
              className="num h-9 min-w-0 flex-1 rounded-lg border border-line bg-raised px-3 text-xs text-fg placeholder:text-mute focus:border-line-strong focus:outline-none"
            />
            <button type="submit" disabled={!PUBKEY_RE.test(draft.trim())} className="h-9 rounded-lg border border-line-strong px-3 text-xs text-fg disabled:opacity-40">
              Watch
            </button>
          </form>

          <div className="mt-4 flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-mute">
            <span className="live-dot inline-block h-1.5 w-1.5 rounded-full bg-live" /> Fans in a live game
          </div>
          <ul className="mt-1.5 flex flex-wrap gap-1.5">
            {live.isPending ? <li className="text-xs text-mute">Looking…</li> : null}
            {(live.data ?? []).map((w) => (
              <li key={w.ownerPubkey}>
                <button
                  onClick={() => {
                    onOwner(w.ownerPubkey);
                    setOpen(false);
                  }}
                  className={`num h-7 rounded-md border px-2 text-[11px] ${owner === w.ownerPubkey ? "border-live text-live" : "border-line text-dim hover:text-fg"}`}
                  title={`Just traded: ${w.eventTitle}`}
                >
                  {short(w.ownerPubkey)}
                </button>
              </li>
            ))}
            {live.data && live.data.length === 0 ? <li className="text-xs text-mute">Nobody trading a live game right now.</li> : null}
          </ul>

          {watching ? (
            <button
              onClick={() => {
                onOwner(null);
                setOpen(false);
              }}
              className="mt-4 text-xs text-dim underline-offset-2 hover:underline"
            >
              Stop watching {short(owner!)}
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
