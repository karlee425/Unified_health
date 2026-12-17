'use client'

import { useEffect, useRef } from 'react'

type Rgb = readonly [number, number, number]

/** Slowly rotating, breathing sphere of particles with one number in the middle. */
export function Orb({ color, value, caption }: { color: Rgb; value: string; caption: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [cr, cg, cb] = color

  useEffect(() => {
    const cv = canvasRef.current
    const ctx = cv?.getContext('2d')
    if (!cv || !ctx) return

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const highlight = [cr, cg, cb].map((v) => Math.round(v + (255 - v) * 0.7)).join(',')
    const points = Array.from({ length: 1500 }, () => {
      const u = Math.random() * 2 - 1
      const th = Math.random() * Math.PI * 2
      const s = Math.sqrt(1 - u * u)
      return { x: s * Math.cos(th), y: s * Math.sin(th), z: u, r: Math.random() * 0.55 + 0.75, ph: Math.random() * Math.PI * 2 }
    })

    let W = 0
    let H = 0
    let t = 0
    let frameId = 0

    const size = () => {
      const b = cv.getBoundingClientRect()
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      W = b.width
      H = b.height
      cv.width = W * dpr
      cv.height = H * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }

    const draw = () => {
      ctx.clearRect(0, 0, W, H)
      const cx = W / 2
      const cy = H / 2
      const R = Math.min(W, H) * 0.42
      const breathe = 1 + Math.sin(t * 0.9) * 0.026

      const g = ctx.createRadialGradient(cx, cy, R * 0.15, cx, cy, R * 1.25)
      g.addColorStop(0, `rgba(${cr},${cg},${cb},.20)`)
      g.addColorStop(1, `rgba(${cr},${cg},${cb},0)`)
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.arc(cx, cy, R * 1.25, 0, 7)
      ctx.fill()

      const cos = Math.cos(t * 0.22)
      const sin = Math.sin(t * 0.22)
      const projected = points.map((p) => {
        const x = p.x * cos - p.z * sin
        const z = p.x * sin + p.z * cos
        const rr = R * breathe * (1 + Math.sin(t * 1.5 + p.ph) * 0.012)
        const per = 0.62 + (0.38 * (z + 1)) / 2
        return { X: cx + x * rr * per, Y: cy + p.y * rr * per, z, r: p.r * per }
      })
      projected.sort((a, b) => a.z - b.z)

      for (const p of projected) {
        const a = 0.1 + 0.72 * ((p.z + 1) / 2) ** 2.1
        ctx.beginPath()
        ctx.arc(p.X, p.Y, p.r, 0, 7)
        ctx.fillStyle = p.z > 0.55 ? `rgba(${highlight},${a})` : `rgba(${cr},${cg},${cb},${a})`
        ctx.fill()
      }
    }

    const frame = () => {
      draw()
      t += 0.016
      frameId = requestAnimationFrame(frame)
    }
    const onResize = () => {
      size()
      if (reduce) draw()
    }

    size()
    if (reduce) draw()
    else frame()
    window.addEventListener('resize', onResize)
    return () => {
      cancelAnimationFrame(frameId)
      window.removeEventListener('resize', onResize)
    }
  }, [cr, cg, cb])

  return (
    <div className="relative mx-auto aspect-square w-[min(340px,74vw)]">
      <canvas ref={canvasRef} className="absolute inset-0 block h-full w-full" aria-hidden />
      <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
        <div>
          <div className="text-6xl font-extrabold leading-none tabular-nums text-[#f1f5f9] [text-shadow:0_2px_24px_rgba(0,0,0,.7)]">{value}</div>
          <div className="mt-2 text-[10px] tracking-[0.22em] text-[#9aa7bd]">{caption}</div>
        </div>
      </div>
    </div>
  )
}
