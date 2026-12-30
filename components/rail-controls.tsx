import { ArrowLeft, ArrowRight } from "lucide-react";
import { useEffect, useState, type RefObject } from "react";

type Variant = "cards" | "testimonials";
type CardBounds = { left: number; right: number };
type RailPosition = { counter: string; previous: number | null; next: number | null };
type RailControlsProps = {
  rail: RefObject<HTMLDivElement | null>;
  className: string;
} & (
  | { variant: "testimonials" }
  | { variant: "cards"; railId: string; previousLabel: string; nextLabel: string }
);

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

  // At the right edge, the nearest review can be the half card on the left.
  const current = end ? (loop ? visible[0] ?? nearest : cards.length - 1) : nearest;
  const previous = start ? (loop ? max : null) : cards[current - 1]?.left ?? 0;
  const next = end ? (loop ? 0 : null) : Math.min(cards[current + 1]?.left ?? max, max);

  // During a swipe, keep the last announcement but update both destinations.
  const first = visible[0] ?? current;
  const last = visible[visible.length - 1] ?? first;
  const counter = loop && !visible.length && prior
    ? prior.counter
    : `${first + 1}${last > first ? `–${last + 1}` : ""} / ${cards.length}`;
  if (prior?.counter === counter && prior.previous === previous && prior.next === next) return prior;
  return { counter, previous, next };
}

function move(element: HTMLDivElement | null, left: number | null, wraps = false) {
  if (!element || left === null) return;
  element.scrollTo({
    left,
    behavior: wraps || window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
  });
}

export function RailControls(props: RailControlsProps) {
  const { variant, rail, className } = props;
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

  useEffect(() => {
    const element = rail.current;
    if (variant !== "testimonials" || !element || !position) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.target !== element || event.altKey || event.metaKey || event.ctrlKey || event.shiftKey) return;
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      event.preventDefault();
      const left = event.key === "ArrowLeft" ? position.previous : position.next;
      // Jump directly between ends without rendering every intermediate glass card.
      const wraps = left !== null && Math.abs(left - element.scrollLeft) >= element.scrollWidth - element.clientWidth - tolerance;
      move(element, left, wraps);
    };
    element.addEventListener("keydown", onKeyDown);
    return () => element.removeEventListener("keydown", onKeyDown);
  }, [position, rail, variant]);

  if (!position) return null;
  if (props.variant === "testimonials") {
    return <span className={className} aria-live="polite" aria-atomic="true">{position.counter}</span>;
  }
  const { railId, previousLabel, nextLabel } = props;
  return (
    <div className={className}>
      <span aria-hidden="true">{position.counter}</span>
      <button type="button" aria-label={previousLabel} aria-controls={railId} disabled={position.previous === null} onClick={() => move(rail.current, position.previous)}>
        <ArrowLeft size={18} aria-hidden="true" />
      </button>
      <button type="button" aria-label={nextLabel} aria-controls={railId} disabled={position.next === null} onClick={() => move(rail.current, position.next)}>
        <ArrowRight size={18} aria-hidden="true" />
      </button>
    </div>
  );
}
