# False-positive appeal for the wallet scanner

Where to post: open a new issue at https://github.com/blowfishxyz/blocklist/issues (Phantom and Solflare both use Blowfish; the identical "Scam site detected" wording in both wallets comes from it). Title and body below, ready to paste. Replace the two placeholders.

---

**Title:** False positive: gameday-sigma.vercel.app (Evens, Solana prediction-market front end) blocked "Scam site detected" in Solflare

**Domain:** `gameday-sigma.vercel.app`
**Reported by:** Evens, [YOUR CONTACT EMAIL]
**Source:** https://github.com/JJ-ME55/Predictions (public)

Solflare mobile (iOS, in-app browser) blocks every transaction from our site with "Scam site detected. We blocked the transaction to protect your assets." The dApp receives the block as a user cancel. The domain is not on the public Phantom blocklist (phantom/blocklist, checked 4 Dec 2026), and the wording matches the Blowfish verdict other reporters here have seen in Solflare, so we believe it is the transaction-time scan.

### What the dApp asks the wallet to sign

Evens is a front end for Jupiter Prediction (jup.ag/predictions). We never build transactions ourselves. Every transaction a user signs is the unsigned transaction returned by Jupiter's own order API, unchanged:

1. buy: `POST https://api.jup.ag/prediction/v1/orders` with `depositMint` USDC and the user's own `ownerPubkey`
2. sell and claim: the matching Jupiter close and claim endpoints
3. the signed transaction goes back to Jupiter's `/orders/execute`

So the instruction set is identical to what jup.ag/predictions asks for on the same market. We call `signTransaction` only, one transaction at a time. We never call `signAllTransactions`, never request an `Approve` or delegate, never `SetAuthority`, never ask for a seed phrase or private key, and the site never holds funds or keys. The app's own API routes only forward to Jupiter with our API key.

### Context

The site is a hackathon entry for the Solana Foundation "Perps and Prediction Markets" track (deadline 8 Dec 2026, judges include Solflare), on a Vercel preview domain, with a wallet connected through `@solana/wallet-adapter`. The block stops judges and testers from placing a single $5 order.

### Example

[PASTE: date/time UTC (first seen 4 Dec 2026 about 06:35 UK), Solflare iOS version, market name (Blackhawks v Blues, NHL), and a Solscan link to the same order placed through jup.ag/predictions if you have one]

We would appreciate a review and removal of the flag. Happy to provide anything else needed.
