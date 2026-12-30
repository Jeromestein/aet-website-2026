"use client";

import { useTranslations } from "next-intl";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { RailControls } from "./rail-controls";

/** Native scrolling remains available before hydration and without JavaScript. */
export function CardRail({ children, className, label, showControls = true }: {
  children: ReactNode;
  className: string;
  label: string;
  showControls?: boolean;
}) {
  const t = useTranslations();
  const id = useId();
  const rail = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const target = rail.current?.querySelector(":scope > [data-rail-card]:target");
    if (!target) return;
    // The preceding application guide changes height during hydration.
    const frame = requestAnimationFrame(() => target.scrollIntoView({ behavior: "instant", inline: "start" }));
    return () => cancelAnimationFrame(frame);
  }, []);

  return <div className="rail-shell">
    <div ref={rail} id={id} className={`${className} card-rail`} role="region" aria-label={label} tabIndex={0}>{children}</div>
    {showControls && <RailControls
      variant="cards"
      rail={rail}
      railId={id}
      className="rail-controls"
      previousLabel={t("controls.previous", { label })}
      nextLabel={t("controls.next", { label })}
    />}
  </div>;
}
