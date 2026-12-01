"use client";

import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useWallet } from "@solana/wallet-adapter-react";
import { WalletMultiButton } from "@solana/wallet-adapter-react-ui";

const PUBKEY_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

interface LiveWallet {
  ownerPubkey: string;
  eventTitle: string;
  trades: number;
}

/** Wallets that just traded a game that is live right now. */
function useLiveWallets() {
  return useQuery({
    queryKey: ["live-wallets"],
    queryFn: () => fetch("/api/live-wallets").then((r) => r.json()).then((d) => (d.data ?? []) as LiveWallet[]),
    staleTime: 60_000,
    refetchInterval: 60_000,
  });
}

export function short(pk: string) {
  return `${pk.slice(0, 4)}…${pk.slice(-4)}`;
}

export function WalletBar({
  owner,
  onOwner,
}: {
  owner: string | null;
  onOwner: (pk: string | null) => void;
}) {
  const { publicKey } = useWallet();
  const [draft, setDraft] = useState("");
  const live = useLiveWallets();

  // A connected wallet takes over the board.
  useEffect(() => {
    if (publicKey) onOwner(publicKey.toBase58());
  }, [publicKey, onOwner]);

  const submit = () => {
    const v = draft.trim();
    if (PUBKEY_RE.test(v)) {
      onOwner(v);
      setDraft("");
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <WalletMultiButton />
      <span className="text-mute text-xs">or watch</span>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        className="flex items-center gap-1"
      >
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="any wallet address"
          spellCheck={false}
          className="num h-9 w-56 rounded-lg border border-line bg-raised px-3 text-xs text-fg placeholder:text-mute focus:border-line-strong focus:outline-none"
        />
        <button
          type="submit"
          disabled={!PUBKEY_RE.test(draft.trim())}
          className="h-9 rounded-lg border border-line-strong bg-raised px-3 text-xs text-fg disabled:opacity-40"
        >
          Watch
        </button>
      </form>
      {live.data && live.data.length > 0 ? (
        <div className="flex flex-wrap items-center gap-1">
          <span className="inline-flex items-center gap-1 text-[11px] text-mute">
            <span className="live-dot inline-block h-1.5 w-1.5 rounded-full bg-live" /> fans in a live game:
          </span>
          {live.data.map((w) => (
            <button
              key={w.ownerPubkey}
              onClick={() => onOwner(w.ownerPubkey)}
              className={`num h-7 rounded-md border px-2 text-[11px] ${
                owner === w.ownerPubkey ? "border-live text-live" : "border-line text-dim hover:text-fg"
              }`}
              title={`Just traded: ${w.eventTitle}`}
            >
              {short(w.ownerPubkey)}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
