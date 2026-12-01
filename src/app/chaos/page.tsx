import type { Metadata } from "next";
import { ChaosFeed } from "@/components/chaos/ChaosFeed";

export const metadata: Metadata = {
  title: "Chaos mode — Game Day",
  description: "Swipe through live games. Left or right picks a side, up skips. Real orders on Jupiter Prediction markets, or a demo ledger without a wallet.",
};

export default function ChaosPage() {
  return <ChaosFeed />;
}
