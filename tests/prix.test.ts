import { describe, expect, it } from "vitest";
import { formatPrice, parsePrice, shippingFor, slugify } from "../shared/catalogue.ts";

const nbsp = (s: string) => s.replace(/[  ]/g, " ");

describe("prix", () => {
  it("affiche au format français", () => {
    expect(nbsp(formatPrice(8900))).toBe("89 €");
    expect(nbsp(formatPrice(8990))).toBe("89,90 €");
    expect(nbsp(formatPrice(123400))).toBe("1 234 €");
  });

  it("comprend ce qu'on tape", () => {
    expect(parsePrice("89")).toBe(8900);
    expect(parsePrice("89,9")).toBe(8990);
    expect(parsePrice("89.90 €")).toBe(8990);
    expect(parsePrice("1 234,50")).toBe(123450);
    expect(parsePrice("abc")).toBe(null);
    expect(parsePrice("12,345")).toBe(null);
  });

  it("calcule la livraison", () => {
    expect(shippingFor(0, { shippingPrice: 590, freeShippingFrom: null })).toBe(0);
    expect(shippingFor(5000, { shippingPrice: 590, freeShippingFrom: null })).toBe(590);
    expect(shippingFor(15000, { shippingPrice: 590, freeShippingFrom: 15000 })).toBe(0);
  });

  it("fabrique des adresses lisibles", () => {
    expect(slugify("Olympique de Marseille 1992-93 Maillot extérieur")).toBe(
      "olympique-de-marseille-1992-93-maillot-exterieur",
    );
  });
});
