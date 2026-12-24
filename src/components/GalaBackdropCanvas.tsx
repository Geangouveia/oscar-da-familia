import { useEffect, useRef } from 'react'

interface GalaBackdropCanvasProps {
  intensity?: 'subtle' | 'stage'
}

interface Particle {
  x: number
  y: number
  r: number
  vy: number
  vx: number
  alpha: number
  phase: number
  speed: number
  isWarm: boolean
}

export function GalaBackdropCanvas({ intensity = 'subtle' }: GalaBackdropCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let animId = 0
    let width = window.innerWidth
    let height = window.innerHeight

    const count = intensity === 'stage' ? 68 : 38
    const particles: Particle[] = []

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      width = window.innerWidth
      height = window.innerHeight
      canvas.width = Math.floor(width * dpr)
      canvas.height = Math.floor(height * dpr)
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }

    resize()

    for (let i = 0; i < count; i++) {
      particles.push({
        x: Math.random() * width,
        y: Math.random() * height,
        r: Math.random() * (intensity === 'stage' ? 2.6 : 2.0) + 0.6,
        vy: -(Math.random() * 0.35 + 0.12),
        vx: (Math.random() - 0.5) * 0.22,
        alpha: Math.random() * 0.55 + 0.2,
        phase: Math.random() * Math.PI * 2,
        speed: Math.random() * 0.025 + 0.01,
        isWarm: Math.random() > 0.2,
      })
    }

    const draw = () => {
      ctx.clearRect(0, 0, width, height)

      for (const p of particles) {
        p.y += p.vy
        p.x += p.vx + Math.sin(p.phase) * 0.14
        p.phase += p.speed

        if (p.y < -12) {
          p.y = height + 12
          p.x = Math.random() * width
        }
        if (p.x < -12) p.x = width + 12
        if (p.x > width + 12) p.x = -12

        const twinkle = 0.55 + 0.45 * Math.sin(p.phase * 1.8)
        const opacity = p.alpha * twinkle

        const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 3.6)
        if (p.isWarm) {
          grad.addColorStop(0, `rgba(255, 244, 200, ${opacity})`)
          grad.addColorStop(0.45, `rgba(212, 175, 55, ${opacity * 0.55})`)
          grad.addColorStop(1, 'rgba(212, 175, 55, 0)')
        } else {
          grad.addColorStop(0, `rgba(255, 220, 225, ${opacity * 0.85})`)
          grad.addColorStop(0.5, `rgba(185, 28, 54, ${opacity * 0.35})`)
          grad.addColorStop(1, 'rgba(139, 26, 43, 0)')
        }

        ctx.beginPath()
        ctx.fillStyle = grad
        ctx.arc(p.x, p.y, p.r * 3.6, 0, Math.PI * 2)
        ctx.fill()
      }

      animId = window.requestAnimationFrame(draw)
    }

    animId = window.requestAnimationFrame(draw)
    window.addEventListener('resize', resize)
    return () => {
      window.cancelAnimationFrame(animId)
      window.removeEventListener('resize', resize)
    }
  }, [intensity])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 opacity-85"
    />
  )
}
