'use client'

// GlassButton — a button made of liquid glass. It swells under the pointer and grows when pressed.
// A pointer that holds it and drags away pulls it after itself, stretched like gel (`pull={false}`
// keeps it in its place).
//
//   <GlassButton icon={<ArrowRight />}>Get started</GlassButton>                     // clear glass
//   <GlassButton material="tinted" className="bg-blue-500 text-white">Save</GlassButton>
//   <GlassButton asChild><Link href="/docs">Read the docs</Link></GlassButton>       // any element
//
// Clear glass bends the page behind it. Tinted glass takes its colour from the button's
// own CSS background, so you colour it with a normal class. With `asChild` the glass goes
// on your own element (a router link, an <a>) instead of a <button>.
//
// A label or an icon that changes (Save → Saved) comes in out of a blur, letter by letter for
// plain text: that is GlassSwap of glass-layer.tsx, the same change Action Button makes.
//
// The button itself is UI SDK's: return a Promise from `onClick` and it stays pending
// (no second press, announced to screen readers) until it settles. Needs @ui-sdk/core
// and @ui-sdk/react. COPY VERBATIM. MIT.

import { Button } from '@ui-sdk/react/button'
import { X } from 'lucide-react'
import { Children, cloneElement, isValidElement, type ComponentProps, type ReactNode } from 'react'

import type { GlassTempo } from './engine'
import { GlassLayer, GlassSwap, type GlassMaterial } from './glass-layer'
import { DEFAULT_SURFACE, useGlassSurface, type GlassSurface } from './glass-surface'

export type GlassButtonSize = 'sm' | 'md' | 'lg' | 'xl'

export type GlassButtonProps = {
  children?: ReactNode
  /** Glass look. Default `clear`. */
  material?: GlassMaterial
  /** Which glass: the kit's own `liquid`, the milky `frosted`, or `hybrid`, frosted with a brighter rim whose light follows the pointer (see glass-surface.tsx). Default: the nearest GlassSurfaceProvider's, else `hybrid` (`liquid` where you tint or tune the glass yourself). */
  surface?: GlassSurface
  size?: GlassButtonSize
  /** An icon element (e.g. a Hugeicons icon). */
  icon?: ReactNode
  iconPosition?: 'start' | 'end'
  /** Clear glass: how much tint covers the backdrop (0–1). */
  tint?: number
  /** Hold and drag: the button follows the pointer a little way, stretches along the pull and swings back when let go. Default `true`. */
  pull?: boolean
  /** Render the glass on the single child element (e.g. a router `<Link>`) instead of a `<button>`. */
  asChild?: boolean
  /** `quick`: a label or an icon that changes comes in over 250 ms instead of about 400 (Emil Kowalski's timings). Default: the page's tempo (`setGlassTempo`), else `default`. */
  tempo?: GlassTempo
  className?: string
} & Omit<ComponentProps<typeof Button>, 'children' | 'className' | 'render'>

const sizes: Record<GlassButtonSize, string> = {
  sm: 'h-8 gap-1.5 px-4 text-[13px] [&_svg]:size-3.5',
  md: 'h-10 gap-2 px-5 text-sm [&_svg]:size-4',
  lg: 'h-12 gap-2 px-6 text-[15px] [&_svg]:size-[18px]',
  xl: 'h-16 gap-2.5 px-8 text-lg [&_svg]:size-5',
}

// The look before the glass draws (first paint, and the permanent look without WebGL2).
const fallback: Record<GlassMaterial, string> = {
  // Text follows the glass's own tone once it draws, so it reads on any backdrop.
  clear:
    'border border-black/10 bg-white/60 text-neutral-900 shadow-sm backdrop-blur-md dark:border-white/15 dark:bg-white/10 dark:text-white data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900',
  tinted: '',
}

type ButtonChildProps = { className?: string; children?: ReactNode }

function onlyButtonChild(children: ReactNode) {
  if (isValidElement<ButtonChildProps>(children)) return children

  // Server Components can stream the link as a lazy reference. React's traversal resolves it.
  if (!Array.isArray(children)) {
    const nodes = Children.toArray(children)
    if (nodes.length === 1 && isValidElement<ButtonChildProps>(nodes[0])) return nodes[0]
  }
  throw new Error('GlassButton with asChild requires a single React element.')
}

export function GlassButton({
  children,
  material = 'clear',
  surface,
  size = 'md',
  icon,
  iconPosition = 'end',
  tint,
  pull = true,
  asChild = false,
  tempo,
  className = '',
  type = 'button',
  ...rest
}: GlassButtonProps) {
  // A pill unless you bring your own corners: any `rounded-*` class replaces `rounded-full`
  // (the stylesheet's order, not the class order, would otherwise decide which one wins).
  const child = asChild ? onlyButtonChild(children) : null
  const own = child ? `${child.props.className ?? ''} ${className}` : className
  const corners = /(^|\s)!?rounded-/.test(own) ? '' : 'rounded-full'
  const classes = `inline-flex shrink-0 cursor-pointer items-center justify-center ${corners} font-semibold whitespace-nowrap select-none outline-none focus-visible:ring-2 focus-visible:ring-[#3291FF] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40 aria-disabled:opacity-40 [&_svg]:shrink-0 ${sizes[size]} ${fallback[material]}`
  // (A tint of yours, how much or its colour, is that of `liquid`.)
  const glass = useGlassSurface(surface, tint === undefined && !own.includes('--glass-tint') ? DEFAULT_SURFACE : 'liquid')
  // The glass layer must be the host's first child.
  const content = (label: ReactNode) => (
    <>
      <GlassLayer material={material} surface={glass} tint={tint} pull={pull} />
      {/* A label or an icon that changes comes in out of a blur, as in every glass button (GlassSwap). */}
      {icon && iconPosition === 'start' && <GlassSwap>{icon}</GlassSwap>}
      <GlassSwap>{label}</GlassSwap>
      {icon && iconPosition === 'end' && <GlassSwap>{icon}</GlassSwap>}
    </>
  )
  if (child) {
    return cloneElement(
      child,
      { ...rest, 'data-glass-host': '', 'data-glass-tempo': tempo, className: `${classes} ${child.props.className ?? ''} ${className}` } as Record<string, unknown>,
      content(child.props.children),
    )
  }
  return (
    <Button data-glass-host="" data-glass-tempo={tempo} type={type} className={`${classes} ${className}`} {...rest}>
      {content(children)}
    </Button>
  )
}

export function GlassIconButton({ className = '', ...props }: GlassButtonProps) {
  return <GlassButton {...props} pull={false} className={`relative size-9! border-solid px-0! after:absolute after:-inset-1 [&_svg]:size-5! ${className}`} />
}

/** A 44px close target on the parent glass, with a 36px layout footprint. */
export function GlassCloseButton({ children, ...props }: { children?: ReactNode } & Omit<ComponentProps<typeof Button>, 'children' | 'render' | 'className'>) {
  return (
    <Button
      type="button"
      className="-m-1 inline-flex size-11 shrink-0 cursor-pointer appearance-none items-center justify-center rounded-sm border-0 bg-transparent p-0 text-inherit opacity-80 transition-opacity hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-[#3291FF] active:opacity-60"
      {...props}
    >
      {children ?? <X aria-hidden="true" size={20} strokeWidth={2.5} />}
    </Button>
  )
}

export default GlassButton
