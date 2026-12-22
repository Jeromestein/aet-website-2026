'use client'

import { useRef, type ComponentPropsWithoutRef, type ReactNode } from 'react'
import { roundRect, scaleOptics } from './glass/draw'
import { PRESS, pressedLens, saturate, sliderOptics, stepSpring, type Spring } from './glass/physics'
import type { GlassTokens } from './glass/tokens'
import { useGlassCanvas } from './glass/useGlassCanvas'
import styles from './checkbox.module.css'

type ChoiceProps = Omit<ComponentPropsWithoutRef<'input'>, 'type' | 'checked' | 'onChange' | 'defaultChecked'> & {
  checked: boolean
  onChange: (checked: boolean) => void
  shape?: 'rounded' | 'circle'
}

// A 100-unit glass cap over a recessed box.
const BOX = 100
const MARGIN = { x: 40, top: 40, bottom: 120 }
// The cap overhangs the box and bends it at rest too, so the glass always reads as glass.
const CAP = 1.2
const REST_BEND = 0.55

/** Shared by Checkbox and RadioGroup: a glass cap over a recessed box whose mark draws beneath it. */
function useGlassCap({
  box,
  radius,
  on,
  pressed,
  swell,
  color,
  drawMark,
}: {
  box: number
  radius: number
  on: boolean
  pressed: () => boolean
  swell: number
  color?: string
  drawMark: (ctx: CanvasRenderingContext2D, progress: number, cx: number, cy: number, box: number, tokens: GlassTokens) => void
}) {
  const unit = box / BOX
  const sim = useRef({ fill: { x: on ? 1 : 0, v: 0 } as Spring, press: { x: 0, v: 0 } as Spring })
  const size = { width: (BOX + MARGIN.x * 2) * unit, height: (BOX + MARGIN.top + MARGIN.bottom) * unit }

  const { canvasRef } = useGlassCanvas({
    ...size,
    unit,
    cursorLight: true,
    step(dt, reduced) {
      const s = sim.current
      if (reduced) {
        s.fill = { x: on ? 1 : 0, v: 0 }
        s.press = { x: pressed() ? 1 : 0, v: 0 }
        return false
      }
      const a = stepSpring(s.fill, on ? 1 : 0, 18, 1, dt)
      const b = stepSpring(s.press, pressed() ? 1 : 0, PRESS.omega, PRESS.zeta, dt)
      return a || b
    },
    draw(bg, _fg, tokens) {
      const s = sim.current
      const x = MARGIN.x * unit
      const y = MARGIN.top * unit
      const r = (radius / BOX) * box
      // Recessed box, accent fill, then the mark — all beneath the glass.
      roundRect(bg, x, y, box, box, r)
      bg.fillStyle = tokens.well
      bg.fill()
      const p = saturate(s.fill.x)
      if (p > 0) {
        bg.save()
        bg.globalAlpha = p
        roundRect(bg, x, y, box, box, r)
        bg.fillStyle = color ?? tokens.accent
        bg.fill()
        drawMark(bg, p, x + box / 2, y + box / 2, box, tokens)
        bg.restore()
      }
      const scaled = scaleOptics(sliderOptics, (BOX * CAP * swell) / 120)
      const o = { ...scaled, restRefraction: scaled.refraction * REST_BEND, cornerRadius: radius * CAP * swell }
      const lens = pressedLens(s.press.x, { w: BOX * CAP, h: BOX * CAP }, { w: BOX * CAP * swell, h: BOX * CAP * swell }, 0, o)
      lens.radius = radius * (lens.hy / (BOX / 2))
      return { ...lens, x: MARGIN.x + BOX / 2, y: MARGIN.top + BOX / 2, stretchX: 1, stretchY: 1, shiftX: 0 }
    },
  })

  const canvas: ReactNode = (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={styles.canvas}
      style={{ left: -MARGIN.x * unit, top: -MARGIN.top * unit, ...size }}
    />
  )
  return canvas
}

export function Checkbox(props: ChoiceProps) {
  return <GlassChoice {...props} type="checkbox" />
}

export function Radio(props: ChoiceProps) {
  return <GlassChoice {...props} type="radio" />
}

function GlassChoice({
  type, checked, onChange, shape = type === 'radio' ? 'circle' : 'rounded', color = '#284f75', ...inputProps
}: ChoiceProps & { type: 'checkbox' | 'radio' }) {
  const box = 22
  const pressedRef = useRef(false)
  const canvas = useGlassCap({
    box,
    radius: shape === 'circle' ? BOX / 2 : 30,
    on: checked,
    pressed: () => pressedRef.current,
    swell: 1.18,
    color,
    drawMark(ctx, progress, cx, cy, b) {
      if (progress <= 0.02) return
      // The check stroke draws itself in as the fill arrives.
      const pts = [
        [-0.27, 0.02],
        [-0.08, 0.2],
        [0.29, -0.2],
      ].map(([px, py]) => [cx + px * b, cy + py * b])
      const l1 = Math.hypot(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1])
      const l2 = Math.hypot(pts[2][0] - pts[1][0], pts[2][1] - pts[1][1])
      ctx.save()
      ctx.strokeStyle = '#ffffff'
      ctx.lineWidth = b * 0.13
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      ctx.setLineDash([l1 + l2, l1 + l2])
      ctx.lineDashOffset = (l1 + l2) * (1 - progress)
      ctx.beginPath()
      ctx.moveTo(pts[0][0], pts[0][1])
      ctx.lineTo(pts[1][0], pts[1][1])
      ctx.lineTo(pts[2][0], pts[2][1])
      ctx.stroke()
      ctx.restore()
    },
  })

  return (
    <span className={styles.control} data-shape={shape}>
      <input {...inputProps} type={type} checked={checked} onChange={event => onChange(event.currentTarget.checked)}
        onPointerDown={() => { pressedRef.current = true }}
        onPointerUp={() => { pressedRef.current = false }}
        onPointerLeave={() => { pressedRef.current = false }}
        onPointerCancel={() => { pressedRef.current = false }} />
      {canvas}
    </span>
  )
}
