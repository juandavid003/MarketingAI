import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { KeyConnect } from "@/app/(app)/business/[id]/settings/KeyConnect";

// Used by /admin and by the settings page: rendering it on the server once
// looped forever ("Too many re-renders") and took the page down.
describe("KeyConnect renders on the server", () => {
  const props = {
    saveAction: async () => ({}),
    suffix: "abcd",
    placeholder: "sk-ant-...",
    getKeyUrl: "https://example.com",
    getKeyLabel: "la consola",
    hint: "Pégala aquí.",
  };
  it("without a key: the form", () => {
    expect(renderToStaticMarkup(createElement(KeyConnect, { ...props, connected: false }))).toContain('name="key"');
  });
  it("with a key: only its last characters", () => {
    expect(renderToStaticMarkup(createElement(KeyConnect, { ...props, connected: true }))).toContain("abcd");
  });
});
