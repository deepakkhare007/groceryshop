import { describe, expect, it } from "vitest";
import { parseUtterance } from "./parser";

describe("parseUtterance", () => {
  it("parses '2 kg cheeni'", () => {
    expect(parseUtterance("2 kg cheeni")).toEqual([
      { qty: 2, unit: "kg", skuHint: "cheeni", raw: "2 kg cheeni" },
    ]);
  });

  it("parses 'do kilo cheeni aur ek packet parle g'", () => {
    const r = parseUtterance("do kilo cheeni aur ek packet parle g");
    expect(r).toHaveLength(2);
    expect(r[0]).toMatchObject({ qty: 2, unit: "kg", skuHint: "cheeni" });
    expect(r[1]).toMatchObject({ qty: 1, unit: "packet", skuHint: "parle g" });
  });

  it("parses fractional Hindi quantities", () => {
    const r = parseUtterance("dhai kilo aata");
    expect(r[0]).toMatchObject({ qty: 2.5, unit: "kg", skuHint: "aata" });
  });

  it("parses Devanagari units", () => {
    const r = parseUtterance("1 किलो चीनी");
    expect(r[0]).toMatchObject({ qty: 1, unit: "kg", skuHint: "चीनी" });
  });

  it("defaults to piece when no unit", () => {
    const r = parseUtterance("teen parle g");
    expect(r[0]).toMatchObject({ qty: 3, unit: "piece", skuHint: "parle g" });
  });
});
