# Fee capture: Pay with SOL

Evens never takes a cut of a pick. Jupiter Prediction fees belong to Jupiter. The one place
Evens earns is the optional **Pay with SOL** swap: a user who only holds SOL swaps SOL for
USDC through Jupiter Swap API V2 (`api.jup.ag/swap/v2`), and Jupiter pays our referral
account an integrator fee on that swap.

Where it shows: the Buy dialog (beside "Get quote", and as the primary action when Jupiter
reports the wallet is short of USDC) and the Chaos stake sheet under the arm control.

## One-time setup (owner's wallet, about five minutes)

1. Open https://referral.jup.ag and connect the wallet that should receive fees.
2. Create a referral account under the **Jupiter Ultra** referral project
   (`DkiqsTrw1u1bYFumumC7sCG2S8K25qc2vemJFHyW2wJc`). Note its public key.
3. Create referral token accounts for the mints fees arrive in. For SOL to USDC the fee mint
   is **SOL** (`So11111111111111111111111111111111111111112`), so that one is required.
   Add **USDC** (`EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v`) too in case Jupiter flips.
4. Set in Vercel and `.env.local`:
   ```
   JUP_REFERRAL_ACCOUNT=<referral account pubkey>
   JUP_REFERRAL_FEE_BPS=100
   ```
   Allowed range is 50 to 255 bps. Jupiter keeps 20% of whatever is set.
5. Redeploy. Check a swap quote: `POST /api/swap/topup` returns `referralApplied: true` when the
   fee landed on the order. If it is false, the token account for the fee mint is missing.

Claim accumulated fees from the same dashboard whenever you like.

## What the user sees

One tap. The app prices SOL from Jupiter's price API, sizes the SOL side with a 3% cushion
(slippage plus fees come off the SOL side), gets a ready-to-sign transaction from `/order`,
asks the wallet for one signature, lands it through `/execute`, then builds the pick quote
automatically. Two wallet approvals in total: the swap, then the pick. The two cannot be one
transaction because Jupiter Prediction returns its order as a complete transaction.

Without `JUP_REFERRAL_ACCOUNT` the swap still works; Jupiter just keeps its own platform fee.
