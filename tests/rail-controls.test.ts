import { describe, expect, it } from "vitest";
import { getRailPosition } from "@/components/rail-controls";

function bounds(count: number, width: number, gap: number) {
  return Array.from({ length: count }, (_, i) => {
    const left = i * (width + gap);
    return { left, right: left + width };
  });
}

describe("card rail navigation", () => {
  const cards = bounds(3, 308, 16);
  const mobile = (scrollLeft: number) => ({ scrollLeft, clientWidth: 350, scrollWidth: 998 });

  it("disables only the outward arrow at each boundary and tracks the nearest card", () => {
    expect(getRailPosition("cards", cards, mobile(0))).toEqual({ counter: "1 / 3", previous: null, next: 324 });
    expect(getRailPosition("cards", cards, mobile(250))).toEqual({ counter: "2 / 3", previous: 0, next: 648 });
    expect(getRailPosition("cards", cards, mobile(647.5))).toEqual({ counter: "3 / 3", previous: 324, next: null });
  });

  it("omits controls for a single card", () => {
    expect(getRailPosition("cards", cards.slice(0, 1), mobile(0))).toBeNull();
  });

  it("loops through single reviews and keeps the previous announcement between cards", () => {
    const reviews = bounds(5, 308, 16);
    const metrics = (scrollLeft: number) => ({ ...mobile(scrollLeft), scrollWidth: 1646 });
    const start = getRailPosition("testimonials", reviews, metrics(0));
    expect(start).toEqual({ counter: "1 / 5", previous: 1296, next: 324 });
    expect(getRailPosition("testimonials", reviews, metrics(215), start))
      .toEqual({ counter: "1 / 5", previous: 0, next: 648 });
    expect(getRailPosition("testimonials", reviews, metrics(1296)))
      .toEqual({ counter: "5 / 5", previous: 972, next: 0 });
  });

  it("wraps at the final desktop pair and counts only fully visible reviews", () => {
    const reviews = bounds(5, 500, 24);
    const desktop = (scrollLeft: number) => ({ scrollLeft, clientWidth: 1024, scrollWidth: 2596 });
    expect(getRailPosition("testimonials", reviews, desktop(0)))
      .toEqual({ counter: "1–2 / 5", previous: 1572, next: 524 });
    expect(getRailPosition("testimonials", reviews, desktop(150))?.counter).toBe("2 / 5");
    expect(getRailPosition("testimonials", reviews, desktop(1572)))
      .toEqual({ counter: "4–5 / 5", previous: 1048, next: 0 });
  });

  it("keeps the half-card preview out of the range and steps back from the last pair", () => {
    const reviews = bounds(12, 400, 8);
    const desktop = (scrollLeft: number) => ({ scrollLeft, clientWidth: 1016, scrollWidth: 4888 });
    expect(getRailPosition("testimonials", reviews, desktop(0)))
      .toEqual({ counter: "1–2 / 12", previous: 3872, next: 408 });
    expect(getRailPosition("testimonials", reviews, desktop(3672)))
      .toEqual({ counter: "10–11 / 12", previous: 3264, next: 3872 });
    expect(getRailPosition("testimonials", reviews, desktop(3872)))
      .toEqual({ counter: "11–12 / 12", previous: 3672, next: 0 });
  });
});
