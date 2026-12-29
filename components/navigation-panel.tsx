import type { ReactNode } from "react";
import { GlassCard } from "./liquid-glass/glass-card";
import styles from "./navigation.module.css";

const panelOptics = { tintColor: "#f0f8ff", borderColor: "#ffffff", borderAlpha: 0.72 };

/** Keep the links inside their native disclosure. Only the list scrolls, not the glass. */
export function NavigationPanel({ glass, mobile = false, className, children }: {
  glass: boolean;
  mobile?: boolean;
  className: string;
  children: ReactNode;
}) {
  if (!glass) return <div className={className}>{children}</div>;

  return (
    <GlassCard className={`${className} ${styles.glassPanel}`} material={mobile ? "tinted" : "clear"}
      tint={0.82} blur={14} optics={panelOptics}>
      <div className={styles.panelLinks}>{children}</div>
    </GlassCard>
  );
}
