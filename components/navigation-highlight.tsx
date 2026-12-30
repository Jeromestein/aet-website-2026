"use client";

import { useEffect, useRef } from "react";
import { getGlassEngine } from "./liquid-glass/engine";
import { GlassLayer } from "./liquid-glass/glass-layer";
import { createTabBarMotion } from "./liquid-glass/glass-tab-bar-motion";
import styles from "./navigation.module.css";

// Use the TabBar springs on native links and disclosures. The current link
// owns the glass from first paint, including when motion or WebGL is off.
function followNavigation(glass: HTMLSpanElement) {
  const list = glass.closest("ul");
  const engine = getGlassEngine();
  if (!list || !engine) return;
  const controls = Array.from(list.querySelectorAll<HTMLElement>(":scope > li > a, :scope > li > details > summary"));
  const activeIndex = controls.findIndex(control => control === glass.parentElement);
  if (activeIndex < 0) return;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  let motion: ReturnType<typeof createTabBarMotion> | undefined;
  let stop: (() => void) | undefined;

  const reset = () => {
    stop?.();
    stop = undefined;
    motion = undefined;
    glass.style.removeProperty("transform");
    glass.style.removeProperty("margin");
    glass.dispatchEvent(new Event("glass-measure"));
  };

  const preview = (index: number) => {
    if (reduced.matches || index === (motion?.selected ?? activeIndex)) return;
    const left = list.getBoundingClientRect().left;
    const slots = controls.map(control => {
      const rect = control.getBoundingClientRect();
      return { x: rect.left - left + rect.width / 2, w: rect.width };
    });
    const origin = slots[activeIndex];
    const size = { w: list.offsetWidth, h: controls[activeIndex].offsetHeight, slots };
    motion ??= createTabBarMotion(size, activeIndex);
    motion.layout(size);
    // Lift briefly on the way to a preview and settle back on the current page.
    if (index === activeIndex) motion.select(activeIndex);
    else {
      motion.press({ x: slots[index].x, y: size.h / 2 });
      motion.release(true);
    }
    stop ??= engine.drive(dt => {
      if (!motion) return false;
      const { lens, moving } = motion.step(dt);
      // Keep the lift small enough to fit between adjacent text links.
      const lift = lens.grow * 0.35;
      const width = lens.w - lens.grow + lift;
      glass.style.transform = `translateX(${lens.x - origin.x}px)`;
      glass.style.margin = `${(size.h - (size.h + lift) * lens.sy) / 2}px ${(origin.w - width) / 2}px`;
      glass.dispatchEvent(new Event("glass-measure"));
      if (!moving) stop = undefined;
      return moving;
    });
  };

  const events = new AbortController();
  const options = { signal: events.signal };
  controls.forEach((control, index) => {
    control.addEventListener("pointerenter", event => {
      if (event.pointerType === "mouse") preview(index);
    }, options);
    control.addEventListener("focus", () => {
      if (control.matches(":focus-visible")) preview(index);
    }, options);
  });
  list.addEventListener("pointerleave", () => preview(activeIndex), options);
  list.addEventListener("focusout", event => {
    if (!list.contains(event.relatedTarget as Node | null)) preview(activeIndex);
  }, options);
  reduced.addEventListener("change", reset, options);
  const resize = new ResizeObserver(reset);
  resize.observe(list);
  return () => {
    events.abort();
    resize.disconnect();
    reset();
  };
}

export function NavigationHighlight({ mobile }: { mobile: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!mobile && ref.current) return followNavigation(ref.current);
  }, [mobile]);

  return (
    <span ref={ref} className={styles.currentGlass} data-glass-host="" aria-hidden="true">
      <GlassLayer material={mobile ? "tinted" : "clear"} swell={false} tint={0.82} blur={10}
        slack={mobile ? 0 : { x: 380, y: 12 }}
        optics={{ shadow: 0.16, rim: 0.6, inner: 0.35, bevel: 0.65, reflection: 0.5 }} />
    </span>
  );
}
