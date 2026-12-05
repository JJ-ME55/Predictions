import type { Metadata } from "next";
import { ChaosFeed } from "@/components/chaos/ChaosFeed";

export const metadata: Metadata = {
  title: "Chaos mode — Evens",
  description: "One game per card. Swipe towards the side you back, or up to skip. Real orders through Jupiter, or a demo ledger if you have no wallet connected.",
};

export default function ChaosPage() {
  return <ChaosFeed />;
}
