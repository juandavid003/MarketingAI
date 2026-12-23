"use client";

import { createContext, useContext } from "react";
import { formatUsd } from "@/lib/aiUsage";
import { formatCredits } from "@/lib/plan";

// How AI costs read inside a business: clients spend credits; the platform
// owner's own businesses pay the providers directly, so they see dollars.
// Set once in business/[id]/layout.tsx.
const CostInUsd = createContext(false);

export function CostUnitProvider({ usd, children }: { usd: boolean; children: React.ReactNode }) {
  return <CostInUsd value={usd}>{children}</CostInUsd>;
}

export const useCostInUsd = () => useContext(CostInUsd);

// "US$4,23" or "423 créditos".
export function useFormatCost(): (usd: number) => string {
  const inUsd = useCostInUsd();
  return (usd) => (inUsd ? formatUsd(usd) : `${formatCredits(usd)} créditos`);
}
