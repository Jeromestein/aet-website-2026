"use client";

import { Phone } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "@/i18n/navigation";
import { GlassLayer } from "./liquid-glass/glass-layer";
import styles from "./site-footer.module.css";

const callOptics = { rim: 1.45, reflection: 1.7, bevel: 1.2, borderColor: "#ffffff", borderAlpha: 0.6 };
const controls = `:is(main, #site-footer) :is(
  a[href], button, summary, input, select, textarea, label, iframe, [role=button],
  form h2, form h3, legend, [role=alert], [data-stretched-link]
)`;
const gap = 8;
const headerClearance = 90;
type Bounds = Pick<DOMRectReadOnly, "top" | "right" | "bottom" | "left">;

// Move above nearby actions, but keep the call within two rows of its corner.
export function callOffset(top: number, left: number, size: number, bounds: Bounds[]) {
  const edges = bounds
    .filter(rect => rect.right > left && rect.left < left + size)
    .sort((a, b) => b.top - a.top);
  let y = top;
  for (const rect of edges) {
    if (rect.bottom > y && rect.top < y + size) y = rect.top - size - gap;
  }
  return top - y > 2 * (size + gap) || y < headerClearance ? null : Math.floor(y - top);
}

type CallLink = { href: string; label: string };

export function FloatingCall({ irvine, boston }: { irvine: CallLink; boston: CallLink }) {
  const isHome = usePathname() === "/";
  const ref = useRef<HTMLAnchorElement>(null);
  const [isBoston, setIsBoston] = useState(false);
  const { href, label } = isBoston ? boston : irvine;

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/call-office", {
      signal: controller.signal,
      credentials: "omit",
      referrerPolicy: "no-referrer",
    })
      .then(response => response.ok ? response.json() : null)
      .then(data => {
        if (data?.office === "boston" && !controller.signal.aborted) setIsBoston(true);
      })
      .catch(() => { /* Keep the original Irvine link when the lookup fails. */ });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const link = ref.current;
    if (!link) return;

    // Only measure controls near the corner, even on long articles and forms.
    const nearby = new Set<Element>();
    const place = () => {
      // Layout offsets stay fixed when the link translates out of the way.
      const rects = Array.from(nearby).flatMap(item => Array.from(item.getClientRects()));
      const offset = callOffset(link.offsetTop, link.offsetLeft, link.offsetWidth, rects);
      link.toggleAttribute("data-obstructed", offset === null);
      link.style.translate = offset ? `0 ${offset}px` : "";
    };

    let observer: IntersectionObserver;
    const watch = () => {
      observer?.disconnect();
      nearby.clear();
      const top = Math.max(0, link.offsetTop - 3 * link.offsetWidth);
      observer = new IntersectionObserver((entries, source) => {
        if (source !== observer) return;
        for (const entry of entries) {
          if (entry.isIntersecting) nearby.add(entry.target);
          else nearby.delete(entry.target);
        }
        place();
      }, { rootMargin: `-${top}px 0px 0px ${-link.offsetLeft}px` });
      for (const item of document.querySelectorAll(controls)) {
        if (item !== link) observer.observe(item);
      }
    };

    const onScroll = () => { if (nearby.size) place(); };
    const resize = new ResizeObserver(watch);
    resize.observe(document.body);
    window.addEventListener("resize", watch);
    document.addEventListener("scroll", onScroll, true);
    return () => {
      resize.disconnect();
      observer?.disconnect();
      window.removeEventListener("resize", watch);
      document.removeEventListener("scroll", onScroll, true);
    };
  }, []);

  return (
    <a ref={ref} className={styles.call} data-glass-host={isHome ? "" : undefined} href={href} aria-label={label} title={label}>
      {isHome && <GlassLayer material="tinted" pull={false} optics={callOptics} />}
      <Phone size={24} strokeWidth={1.5} fill="currentColor" aria-hidden="true" />
    </a>
  );
}
