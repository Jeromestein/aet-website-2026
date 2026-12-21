import type { GlassOptics } from '@/components/liquid-glass/glass-layer';

export const formInputOptics = {
  shadow: 0.55,
  shadowSoftness: 0.65,
  shadowOffset: 0.3,
} as const satisfies GlassOptics;

export const sidebarCardTint = 0.78;

export const confirmationGlass = {
  tint: 0.86,
  blur: 18,
  dim: 0.23,
} as const;
