import { ArrowLeft, ArrowRight } from "lucide-react";
import { useEffect, useState, type RefObject } from "react";

type Variant = "cards" | "testimonials";
type CardBounds = { left: number; right: number };
type RailPosition = { counter: string; previous: number | null; next: number | null };
type RailControlsProps = {
  variant: Variant;
  rail: RefObject<HTMLDivElement | null>;
  railId: string;
  className: string;
  previousLabel: string;
  nextLabel: string;
};

// Allow for fractional card widths and rounded browser scroll limits.
const tolerance = 2;

export function getRailPosition(
  variant: Variant,
  cards: CardBounds[],
  { scrollLeft, clientWidth, scrollWidth }: Pick<HTMLElement, "scrollLeft" | "clientWidth" | "scrollWidth">,
  prior: RailPosition | null = null,
): RailPosition | null {
  if (cards.length < 2) return null;
  const max = scrollWidth - clientWidth;
  const start = scrollLeft < tolerance;
  const end = scrollLeft >= max - tolerance;
  const loop = variant === "testimonials";
  let nearest = 0;
  const visible: number[] = [];
  cards.forEach(({ left, right }, index) => {
    if (Math.abs(left - scrollLeft) < Math.abs(cards[nearest].left - scrollLeft)) nearest = index;
    if (loop && left >= scrollLeft - tolerance && right <= scrollLeft + clientWidth + tolerance) {
      visible.push(index);
    }
  });

  const current = !loop && end ? cards.length - 1 : nearest;
  const previous = start ? (loop ? max : null) : cards[current - 1]?.left ?? 0;
  const next = end ? (loop ? 0 : null) : cards[current + 1]?.left ?? max;

  // During a swipe, keep the last announcement but update both arrow destinations.
  const first = visible[0] ?? current;
  const last = visible[visible.length - 1] ?? first;
  const counter = loop && !visible.length && prior
    ? prior.counter
    : `${first + 1}${last > first ? `–${last + 1}` : ""} / ${cards.length}`;
  if (prior?.counter === counter && prior.previous === previous && prior.next === next) return prior;
  return { counter, previous, next };
}

export function RailControls({ variant, rail, railId, className, previousLabel, nextLabel }: RailControlsProps) {
  const [position, setPosition] = useState<RailPosition | null>(null);
  useEffect(() => {
    const element = rail.current;
    if (!element) return;
    const cards = Array.from(element.querySelectorAll(":scope > [data-rail-card]"));
    const sync = () => {
      const { scrollLeft, clientWidth, scrollWidth } = element;
      const origin = element.getBoundingClientRect().left - scrollLeft;
      const bounds = cards.map(card => {
        const { left, right } = card.getBoundingClientRect();
        return { left: left - origin, right: right - origin };
      });
      setPosition(prior => getRailPosition(variant, bounds, { scrollLeft, clientWidth, scrollWidth }, prior));
    };
    sync();
    const observer = new ResizeObserver(sync);
    observer.observe(element);
    cards.forEach(card => observer.observe(card));
    element.addEventListener("scroll", sync, { passive: true });
    return () => {
      observer.disconnect();
      element.removeEventListener("scroll", sync);
    };
  }, [rail, variant]);

  if (!position) return null;
  const testimonials = variant === "testimonials";
  const size = testimonials ? 20 : 18;
  const counterProps = testimonials
    ? { "aria-live": "polite" as const, "aria-atomic": true }
    : { "aria-hidden": true };
  const move = (left: number | null) => {
    const element = rail.current;
    if (!element || left === null) return;
    // Wrapping should not bring every intermediate glass card into view.
    const wraps = testimonials && Math.abs(left - element.scrollLeft) >= element.scrollWidth - element.clientWidth - tolerance;
    element.scrollTo({
      left,
      behavior: wraps || window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    });
  };
  return (
    <div className={className}>
      <span {...counterProps}>{position.counter}</span>
      <button type="button" aria-label={previousLabel} aria-controls={railId} disabled={position.previous === null} onClick={() => move(position.previous)}>
        <ArrowLeft size={size} aria-hidden="true" />
      </button>
      <button type="button" aria-label={nextLabel} aria-controls={railId} disabled={position.next === null} onClick={() => move(position.next)}>
        <ArrowRight size={size} aria-hidden="true" />
      </button>
    </div>
  );
}
