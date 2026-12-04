/**
 * Turn the raw replies from Jupiter and the wallet into something a person can act on.
 * Both are pass-throughs we do not control: Jupiter checks the USDC balance when it
 * builds an order, and a wallet's scam scanner (Phantom and Solflare both run Blowfish)
 * reports a block to the page exactly like a user cancel.
 */
export const REJECTED =
  "Rejected in wallet. If the wallet said \"Scam site detected\", that is its scanner, not this order: nothing was signed. Try the other wallet (Phantom or Solflare) while we appeal the flag.";

export function friendlyApiError(raw: string): string {
  if (/insufficient funds/i.test(raw)) {
    return "Jupiter checked the wallet: it needs at least $5 USDC on Solana mainnet, plus a little SOL for fees.";
  }
  return raw;
}

export function friendlySignError(raw: string): string {
  return /reject|denied|cancel|block/i.test(raw) ? REJECTED : raw;
}
