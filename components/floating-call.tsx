"use client";

import { Phone } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Ava } from "./ava";
import { isAdsMarketingPage } from "@/lib/openai-ads";
import { ContactButton } from "./ui/contact-us-link";
import styles from "./site-footer.module.css";

const controls = `:is(main, #site-footer) :is(
  a[href], button, summary, input, select, textarea, label, iframe, [role=button],
  form h2, form h3, legend, [role=alert], [data-stretched-link], [data-call-clearance]
)`;
const gap = 8;
const headerClearance = 90;
type Bounds = Pick<DOMRectReadOnly, "top" | "right" | "bottom" | "left">;

// Move above nearby actions, but keep the call within two rows of its corner.
export function callOffset(top: number, left: number, size: number, bounds: Bounds[], width = size) {
  const edges = bounds
    .filter(rect => rect.right > left && rect.left < left + width)
    .sort((a, b) => b.top - a.top);
  let y = top;
  for (const rect of edges) {
    if (rect.bottom > y && rect.top < y + size) y = rect.top - size - gap;
  }
  return top - y > 2 * (size + gap) || y < headerClearance ? null : Math.floor(y - top);
}

type CallLink = { href: string; label: string; email: string };

export function FloatingCall({ irvine, boston, ava }: { ava: boolean; irvine: CallLink; boston: CallLink }) {
  const ref = useRef<HTMLDivElement>(null);
  const [showAva, setShowAva] = useState(false);
  const [isBoston, setIsBoston] = useState(false);
  const office = isBoston ? boston : irvine;
  const { href, label } = office;

  useEffect(() => {
    setShowAva(ava && isAdsMarketingPage(window.location.pathname));
  }, [ava]);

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
    const dock = ref.current;
    if (!dock) return;

    // Only measure controls near the corner, even on long articles and forms.
    const nearby = new Set<Element>();
    const place = () => {
      // Layout offsets stay fixed when the dock translates out of the way.
      const rects = Array.from(nearby).flatMap(item => Array.from(item.getClientRects()));
      const offset = callOffset(dock.offsetTop, dock.offsetLeft, dock.offsetHeight, rects, dock.offsetWidth);
      dock.toggleAttribute("data-obstructed", offset === null);
      dock.style.translate = offset ? `0 ${offset}px` : "";
    };

    let observer: IntersectionObserver;
    const watch = () => {
      observer?.disconnect();
      nearby.clear();
      const top = Math.max(0, dock.offsetTop - 3 * dock.offsetHeight);
      observer = new IntersectionObserver((entries, source) => {
        if (source !== observer) return;
        for (const entry of entries) {
          if (entry.isIntersecting) nearby.add(entry.target);
          else nearby.delete(entry.target);
        }
        place();
      }, { rootMargin: `-${top}px 0px 0px ${-dock.offsetLeft}px` });
      for (const item of document.querySelectorAll(controls)) {
        if (!dock.contains(item)) observer.observe(item);
      }
    };

    const onScroll = () => { if (nearby.size) place(); };
    const resize = new ResizeObserver(watch);
    resize.observe(document.body);
    resize.observe(dock);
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
    <div className={styles.dock} ref={ref}>
      {showAva && <Ava office={office} />}
      <ContactButton kind="floating">
        <a className={styles.call} href={href} aria-label={label} title={label}>
          <Phone size={24} strokeWidth={1.5} fill="currentColor" aria-hidden="true" />
        </a>
      </ContactButton>
    </div>
  );
}
