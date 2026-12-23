import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CostChip } from "@/components/ui/CostChip";
import { CostUnitProvider } from "@/components/ui/CostUnit";

const chip = (usd: boolean) =>
  renderToStaticMarkup(createElement(CostUnitProvider, { usd } as Parameters<typeof CostUnitProvider>[0], createElement(CostChip, { usd: 4.23 })));

describe("unit of the AI costs", () => {
  it("dollars in the platform owner's businesses", () => {
    expect(chip(true)).toContain("US$4,23");
    expect(chip(true)).not.toContain("créditos");
  });
  it("credits for clients", () => {
    expect(chip(false)).toContain("423 créditos");
    expect(chip(false)).not.toContain("US$");
  });
});
