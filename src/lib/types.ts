// Shapes from the Jupiter Prediction API (https://api.jup.ag/prediction/v1), beta.
// Money fields are micro USD strings: "1000000" = $1.00.

export type MicroUsd = string | number;

export interface Pricing {
  buyYesPriceUsd: number;
  sellYesPriceUsd: number;
  buyNoPriceUsd: number;
  sellNoPriceUsd: number;
  volume: number;
}

export interface Team {
  name: string;
  imageUrl: string | null;
  color: string | null;
  abbreviation: string | null;
}

export interface Market {
  marketId: string;
  eventId: string;
  provider: string;
  title: string;
  status: "open" | "closed" | "cancelled";
  result: "yes" | "no" | null;
  openTime: number;
  closeTime: number;
  isTeamMarket: boolean;
  team: Team | null;
  sportsLine: number | string | null;
  sportsMarketType: string | null;
  periodType?: string | null;
  periodNumber?: number | null;
  outcomes: string[];
  pricing: Pricing;
  imageUrl: string | null;
}

export interface EventMetadata {
  eventId: string;
  title: string;
  subtitle: string;
  slug?: string;
  league?: string | null;
  series?: string;
  isLive: boolean;
  closeTime: string | number;
  imageUrl: string | null;
}

export interface PredictionEvent {
  eventId: string;
  isActive: boolean;
  isLive: boolean;
  category: string;
  subcategory: string;
  tags: string[];
  metadata: EventMetadata;
  volumeUsd: string;
  volume24hr: string;
  beginAt: string | null;
  closeCondition: string;
  markets?: Market[];
  liveScore?: GameScore | null;
}

export interface GameScore {
  eventId: string;
  gameId: string | null;
  leagueAbbreviation: string | null;
  homeTeam: string | null;
  awayTeam: string | null;
  score: string | null;
  period: string | null;
  elapsed: string | null;
  status: string | null;
  live: boolean;
  ended: boolean;
  finishedTimestamp: number | null;
  updatedAt: string;
}

export interface PositionEventMetadata {
  eventId: string;
  title: string;
  subtitle: string;
  isActive: boolean;
  beginAt: string | number | null;
  category: string;
  subcategory: string;
  imageUrl: string | null;
  isLive: boolean;
  tags: string[];
  closeTime: number;
}

export interface PositionMarketMetadata {
  marketId: string;
  eventId: string;
  provider: string;
  title: string;
  subtitle: string;
  status: "open" | "closed" | "cancelled";
  result: "yes" | "no" | null;
  closeTime: number;
  openTime: number;
  isTeamMarket: boolean;
  team: Team | null;
  sportsLine: number | string | null;
  sportsMarketType: string | null;
  periodType: string | null;
  periodNumber: number | null;
  marketOptions: { label: string; buyYes: boolean }[];
}

export interface Position {
  pubkey: string;
  ownerPubkey: string;
  market: string;
  marketId: string;
  eventId: string;
  isYes: boolean;
  contractsDecimal: string;
  totalCostUsd: MicroUsd;
  sizeUsd: MicroUsd;
  valueUsd: MicroUsd | null;
  avgPriceUsd: MicroUsd;
  markPriceUsd: MicroUsd | null;
  sellPriceUsd: MicroUsd | null;
  pnlUsd: MicroUsd;
  pnlUsdPercent: number;
  pnlUsdAfterFees: MicroUsd;
  pnlUsdAfterFeesPercent?: number;
  payoutUsd: MicroUsd;
  claimable: boolean;
  claimed: boolean;
  openedAt: number;
  settlementDate: number | null;
  eventMetadata: PositionEventMetadata;
  marketMetadata: PositionMarketMetadata;
}

export interface Paginated<T> {
  data: T[];
  pagination?: { start: number; end: number; hasNext: boolean; total?: number };
}
