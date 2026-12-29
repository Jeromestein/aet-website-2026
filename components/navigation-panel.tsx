import type { ReactNode, Ref } from "react";
import { GlassCard } from "./liquid-glass/glass-card";
import styles from "./navigation.module.css";

const panelOptics = { borderColor: "#ffffff", borderAlpha: 0.72 };

/** Keep the full-width glass behind the controls and out of its own backdrop. */
export function NavigationHeader({ children, ref, shellClassName = "" }: {
  children: ReactNode;
  ref?: Ref<HTMLElement>;
  shellClassName?: string;
}) {
  return (
    <header className={styles.header} ref={ref} data-glass-skip="" data-glass-isolate="">
      <GlassCard aria-hidden="true" className={styles.headerGlass} tint={0.82} blur={18} optics={panelOptics} />
      <div className={`${styles.shell} ${shellClassName}`}>{children}</div>
    </header>
  );
}

/** Keep the links inside their native disclosure. Only the list scrolls, not the glass. */
export function NavigationPanel({ mobile = false, className, children }: {
  mobile?: boolean;
  className: string;
  children: ReactNode;
}) {
  return (
    <GlassCard className={`${className} ${styles.glassPanel}`} material={mobile ? "tinted" : "clear"}
      tint={0.82} blur={14} optics={panelOptics}>
      <div className={styles.panelLinks}>{children}</div>
    </GlassCard>
  );
}
